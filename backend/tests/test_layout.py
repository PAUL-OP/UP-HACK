"""Tests for the carpet layout. Run from backend/: python -m pytest tests/test_layout.py"""

from pathlib import Path

import cv2
import numpy as np
import pytest

from app.chart.layout import CREAM, make_layout

OUTPUT = Path(__file__).parent / "output"
RED = (40, 30, 160)
BLUE = (120, 60, 20)
GOLD = (50, 160, 215)


def draw_flower(background=None):
    """Sample motif drawn in code. It leans to one side, so flips are visible.

    With no background it is transparent (BGRA); otherwise it is plain BGR.
    """
    image = np.zeros((240, 200, 4), np.uint8)
    cv2.ellipse(image, (100, 170), (60, 60), 0, 180, 270, (*BLUE, 255), 10)
    cv2.line(image, (100, 110), (100, 225), (*BLUE, 255), 10)
    cv2.ellipse(image, (135, 185), (34, 13), -35, 0, 360, (*BLUE, 255), -1)
    for angle in range(0, 360, 60):
        x = int(100 + 42 * np.cos(np.radians(angle)))
        y = int(75 + 42 * np.sin(np.radians(angle)))
        cv2.ellipse(image, (x, y), (30, 17), angle, 0, 360, (*RED, 255), -1)
    cv2.circle(image, (100, 75), 20, (*GOLD, 255), -1)
    if background is None:
        return image
    plain = np.full((240, 200, 3), background, np.uint8)
    drawn = image[:, :, 3] == 255
    plain[drawn] = image[drawn][:, :3]
    return plain


def draw_solid_shape(width=100, height=120):
    """One solid L-shape on white: easy to count, and lopsided."""
    image = np.full((height, width, 3), 255, np.uint8)
    image[10:-10, 10 : width // 2] = RED
    image[-height // 3 : -10, 10:-10] = RED
    return image


def assert_symmetrical(carpet):
    assert np.array_equal(carpet, carpet[:, ::-1]), "left and right differ"
    assert np.array_equal(carpet, carpet[::-1]), "top and bottom differ"


@pytest.mark.parametrize(
    "width_ft, length_ft, knots, expected",
    [
        (5, 7, 8, (672, 480, 3)),
        (7, 5, 8, (480, 672, 3)),
        (2.75, 3.25, 9, (351, 297, 3)),  # both sides odd
        (2.75, 4, 9, (432, 297, 3)),  # only the width is odd
        (4, 2.75, 9, (297, 432, 3)),  # only the length is odd
        (1, 1, 4, (48, 48, 3)),  # smallest allowed
    ],
)
def test_size_and_symmetry(width_ft, length_ft, knots, expected):
    carpet = make_layout(draw_flower(), width_ft, length_ft, knots)
    assert carpet.shape == expected
    assert carpet.dtype == np.uint8
    assert_symmetrical(carpet)


@pytest.mark.parametrize("motif_size", [(100, 120), (240, 60), (60, 240)])
@pytest.mark.parametrize("carpet_size", [(5, 7, 8), (2.75, 3.25, 9), (3, 9, 6)])
def test_every_motif_is_whole(motif_size, carpet_size):
    """A cut or overlapping motif would have a different area from the others."""
    carpet = make_layout(draw_solid_shape(*motif_size), *carpet_size)
    drawn = np.any(carpet != 255, axis=2).astype(np.uint8)
    _, _, stats, _ = cv2.connectedComponentsWithStats(drawn, connectivity=8)
    stats = stats[1:]  # drop the background

    # The dividing lines form one piece that spans the whole carpet.
    is_line = stats[:, cv2.CC_STAT_WIDTH] == carpet.shape[1]
    assert is_line.sum() == 1
    motifs = stats[~is_line]

    border = round(min(carpet.shape[:2]) / 8)
    x, y = motifs[:, cv2.CC_STAT_LEFT], motifs[:, cv2.CC_STAT_TOP]
    right = x + motifs[:, cv2.CC_STAT_WIDTH]
    bottom = y + motifs[:, cv2.CC_STAT_HEIGHT]
    height, width = carpet.shape[:2]
    in_centre = (x >= border) & (y >= border) & (right <= width - border) & (bottom <= height - border)

    centre_areas = set(motifs[in_centre, cv2.CC_STAT_AREA])
    border_areas = set(motifs[~in_centre, cv2.CC_STAT_AREA])
    assert len(centre_areas) == 1, "centre motifs are not all whole"
    assert len(border_areas) == 1, "border motifs are not all whole"
    assert border_areas.pop() < centre_areas.pop(), "border motif should be smaller"

    # Exactly one whole motif inside each corner square.
    at_left, at_right = right <= border, x >= width - border
    at_top, at_bottom = bottom <= border, y >= height - border
    for side in (at_left, at_right):
        for end in (at_top, at_bottom):
            assert (side & end).sum() == 1


def test_neighbouring_centre_motifs_are_mirrored():
    carpet = make_layout(draw_solid_shape(), 5, 7, 8)
    # 5x7 ft: the border is 60 knots and the centre tiles are 90 wide and 92 high.
    first, second = carpet[60:150, 60:150], carpet[60:150, 150:240]
    drawn_first = np.any(first != 255, axis=2)
    drawn_second = np.any(second != 255, axis=2)
    assert drawn_first[:, :45].sum() > drawn_first[:, 45:].sum()
    assert drawn_second[:, :45].sum() < drawn_second[:, 45:].sum()


def test_transparent_motif_uses_cream():
    carpet = make_layout(draw_flower(), 5, 7, 8)
    assert tuple(carpet[0, 0]) == CREAM


@pytest.mark.parametrize("background", [(255, 255, 255), (90, 140, 60)])
def test_plain_motif_uses_its_own_background(background):
    carpet = make_layout(draw_flower(background), 5, 7, 8)
    assert tuple(carpet[0, 0]) == background
    assert not np.any(np.all(carpet == CREAM, axis=2))


def test_uneven_white_background_shows_no_boxes():
    """Slightly noisy white, like a photo, should become one flat colour."""
    motif = draw_flower((250, 250, 250)).astype(np.int16)
    noise = np.random.default_rng(1).integers(-4, 5, motif.shape)
    noisy = np.clip(motif + noise, 0, 255).astype(np.uint8)
    carpet = make_layout(noisy, 5, 7, 8)
    background = carpet[0, 0].astype(int)
    difference = np.abs(carpet.astype(int) - background).max(axis=2)
    assert not np.any((difference > 0) & (difference <= 2))


def test_opaque_alpha_and_grey_motifs_work():
    white = draw_flower((255, 255, 255))
    with_alpha = cv2.cvtColor(white, cv2.COLOR_BGR2BGRA)
    assert np.array_equal(make_layout(with_alpha, 5, 7, 8), make_layout(white, 5, 7, 8))
    grey = cv2.cvtColor(white, cv2.COLOR_BGR2GRAY)
    assert make_layout(grey, 5, 7, 8).shape == (672, 480, 3)


def test_input_motif_is_not_changed():
    motif = draw_flower((255, 255, 255))
    before = motif.copy()
    make_layout(motif, 5, 7, 8)
    assert np.array_equal(motif, before)


@pytest.mark.parametrize(
    "motif, message",
    [
        (None, "empty"),  # what cv2.imread returns for a missing file
        (np.zeros((0, 0, 3), np.uint8), "empty"),
        (np.zeros((50, 50, 4), np.uint8), "blank"),  # fully transparent
        (np.full((50, 50, 3), 255, np.uint8), "blank"),
        (np.zeros((50, 50, 3), np.float32), "8-bit"),
        (np.zeros((50, 50, 2), np.uint8), "BGR"),
    ],
)
def test_bad_motif_gives_clear_error(motif, message):
    with pytest.raises(ValueError, match=message):
        make_layout(motif, 5, 7, 8)


@pytest.mark.parametrize(
    "size, message",
    [
        ((0, 7, 8), "width_ft"),
        ((5, -7, 8), "length_ft"),
        ((5, 7, 0), "knots_per_inch"),
        ((float("nan"), 7, 8), "width_ft"),
        (("5", 7, 8), "width_ft must be a number"),
        ((0.5, 0.5, 2), "too small"),
        ((5000, 7, 8), "too large"),
    ],
)
def test_bad_size_gives_clear_error(size, message):
    with pytest.raises(ValueError, match=message):
        make_layout(draw_flower(), *size)


@pytest.mark.parametrize(
    "name, background, size",
    [
        ("transparent_5x7ft.png", None, (5, 7, 8)),
        ("odd_size_297x351.png", None, (2.75, 3.25, 9)),
        ("white_background_5x7ft.png", (255, 255, 255), (5, 7, 8)),
    ],
)
def test_save_examples(name, background, size):
    OUTPUT.mkdir(exist_ok=True)
    carpet = make_layout(draw_flower(background), *size)
    assert cv2.imwrite(str(OUTPUT / name), carpet)
    assert np.array_equal(cv2.imread(str(OUTPUT / name)), carpet)


@pytest.mark.parametrize("motif_background", [None, (255, 255, 255)])
def test_chosen_background_colour_is_used(motif_background):
    chosen = (60, 90, 30)
    carpet = make_layout(draw_flower(motif_background), 5, 7, 8, background_colour=chosen)
    assert tuple(carpet[0, 0]) == chosen
    assert not np.any(np.all(carpet == (motif_background or CREAM), axis=2))
    assert_symmetrical(carpet)


@pytest.mark.parametrize("colour", [(1, 2), (0, 0, 256), (-1, 0, 0), (0.5, 0, 0), "red"])
def test_bad_background_colour_gives_clear_error(colour):
    with pytest.raises(ValueError, match="background_colour"):
        make_layout(draw_flower(), 5, 7, 8, background_colour=colour)


@pytest.mark.parametrize("size", [(5, 7, 8), (2.75, 3.25, 9)])
def test_no_border_has_only_whole_centre_motifs(size):
    carpet = make_layout(draw_solid_shape(), *size, border=False)
    assert carpet.shape == make_layout(draw_solid_shape(), *size).shape
    assert_symmetrical(carpet)
    drawn = np.any(carpet != 255, axis=2).astype(np.uint8)
    _, _, stats, _ = cv2.connectedComponentsWithStats(drawn, connectivity=8)
    # All pieces are the same size: no lines, no small border motifs, none cut.
    assert len(set(stats[1:, cv2.CC_STAT_AREA])) == 1
    # Motifs now reach into the area where the border used to be.
    assert stats[1:, cv2.CC_STAT_LEFT].min() < round(min(carpet.shape[:2]) / 8)


def test_defaults_match_leaving_the_options_out():
    plain = make_layout(draw_flower(), 5, 7, 8)
    assert np.array_equal(
        plain, make_layout(draw_flower(), 5, 7, 8, background_colour=None, border=True)
    )
