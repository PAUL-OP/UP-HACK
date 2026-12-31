"""Tests for the knot grid. Run from backend/: python -m pytest tests/test_knots.py"""

import time
from pathlib import Path

import cv2
import numpy as np
import pytest

from app.chart.knots import COLOUR_NAMES, make_knots
from app.chart.layout import make_layout

OUTPUT = Path(__file__).parent / "output"
RED = (40, 30, 160)  # OpenCV colours are blue, green, red
BLUE = (120, 60, 20)
YELLOW = (50, 160, 215)
CREAM = (220, 240, 250)
MAIN_NAMES = {"Red", "Blue", "Yellow", "Cream"}


def draw_flower():
    """Sample transparent motif drawn in code: red petals, yellow centre, blue stem."""
    image = np.zeros((240, 200, 4), np.uint8)
    cv2.ellipse(image, (100, 170), (60, 60), 0, 180, 270, (*BLUE, 255), 10)
    cv2.line(image, (100, 110), (100, 225), (*BLUE, 255), 10)
    cv2.ellipse(image, (135, 185), (34, 13), -35, 0, 360, (*BLUE, 255), -1)
    for angle in range(0, 360, 60):
        x = int(100 + 42 * np.cos(np.radians(angle)))
        y = int(75 + 42 * np.sin(np.radians(angle)))
        cv2.ellipse(image, (x, y), (30, 17), angle, 0, 360, (*RED, 255), -1)
    cv2.circle(image, (100, 75), 20, (*YELLOW, 255), -1)
    return image


def draw_photo_like_flower(noise=12):
    """The same flower with uneven light, soft edges and random noise."""
    flower = draw_flower()
    image = np.full((240, 200, 3), (235, 240, 245), np.float32)
    drawn = flower[:, :, 3] == 255
    image[drawn] = flower[drawn][:, :3]
    y, x = np.mgrid[:240, :200]
    image *= (0.7 + 0.22 * (x / 200 + y / 240))[:, :, None]
    image = cv2.GaussianBlur(image, (0, 0), 1.5)
    image += np.random.default_rng(3).normal(0, noise, image.shape)
    return np.clip(image, 0, 255).astype(np.uint8)


def paint(grid, colours):
    """Turn the grid back into a picture, using only the hex codes."""
    palette = [[int(c["hex"][i : i + 2], 16) for i in (5, 3, 1)] for c in colours]
    return np.array(palette, np.uint8)[grid]


def count_lone_knots(grid):
    lone = 0
    for number in np.unique(grid):
        same = (grid == number).astype(np.uint8)
        _, _, stats, _ = cv2.connectedComponentsWithStats(same, connectivity=8)
        lone += int((stats[1:, cv2.CC_STAT_AREA] == 1).sum())
    return lone


def assert_valid(carpet, grid, colours, max_colours=8):
    """The promises that must hold for every carpet."""
    assert grid.shape == carpet.shape[:2]
    assert 1 <= len(colours) <= max_colours
    assert [c["number"] for c in colours] == list(range(len(colours)))
    assert set(np.unique(grid)) == set(range(len(colours)))
    assert [c["knots"] for c in colours] == [int((grid == n).sum()) for n in range(len(colours))]
    assert sum(c["knots"] for c in colours) == carpet.shape[0] * carpet.shape[1]
    assert sorted((c["knots"] for c in colours), reverse=True) == [c["knots"] for c in colours]
    assert sum(c["percent"] for c in colours) == pytest.approx(100, abs=0.1)
    for key in ("name", "hex"):
        assert len({c[key] for c in colours}) == len(colours), f"repeated {key}"


def assert_symmetrical(grid):
    assert np.array_equal(grid, grid[:, ::-1])
    assert np.array_equal(grid, grid[::-1])


@pytest.fixture(scope="module")
def flat_carpet():
    return make_layout(draw_flower(), 5, 7, 8)


@pytest.fixture(scope="module")
def photo_carpet():
    return make_layout(draw_photo_like_flower(), 5, 7, 8)


def test_example_keeps_exactly_the_four_real_colours(flat_carpet):
    grid, colours = make_knots(flat_carpet)
    assert_valid(flat_carpet, grid, colours)
    assert sum(c["knots"] for c in colours) == 322560
    assert_symmetrical(grid)
    # Four, not eight: the limit is not a target. Exact hex proves the BGR order.
    assert {c["name"]: c["hex"] for c in colours} == {
        "Cream": "#FAF0DC",
        "Red": "#A01E28",
        "Blue": "#143C78",
        "Yellow": "#D7A032",
    }
    assert count_lone_knots(grid) == 0


def test_clear_colours_are_never_changed(flat_carpet):
    """Knots that already have a main colour keep it; only edge shades change."""
    grid, colours = make_knots(flat_carpet)
    after = paint(grid, colours)
    for colour in (RED, BLUE, YELLOW, CREAM):
        exact = np.all(flat_carpet == colour, axis=2)
        assert np.all(after[exact] == colour)


def test_odd_size():
    carpet = make_layout(draw_flower(), 2.75, 3.25, 9)
    grid, colours = make_knots(carpet)
    assert_valid(carpet, grid, colours)
    assert_symmetrical(grid)
    assert {c["name"] for c in colours} == MAIN_NAMES


@pytest.mark.parametrize("noise", [5, 12, 30])
def test_photo_like_motif(noise):
    carpet = make_layout(draw_photo_like_flower(noise), 5, 7, 8)
    grid, colours = make_knots(carpet)
    assert_valid(carpet, grid, colours)
    assert_symmetrical(grid)
    names = " ".join(c["name"] for c in colours).lower()
    assert all(name in names for name in ("red", "blue", "yellow"))
    assert count_lone_knots(grid) < 0.0005 * grid.size


@pytest.mark.parametrize("kind", ["flat_carpet", "photo_carpet"])
def test_same_carpet_gives_same_result(kind, request):
    carpet = request.getfixturevalue(kind)
    before = carpet.copy()
    first_grid, first_colours = make_knots(carpet)
    cv2.setRNGSeed(999)  # other code using random numbers must not matter
    second_grid, second_colours = make_knots(carpet)
    assert np.array_equal(first_grid, second_grid)
    assert first_colours == second_colours
    assert np.array_equal(carpet, before), "the input was changed"


@pytest.mark.parametrize("limit", [1, 2, 3, 4, 5, 16])
@pytest.mark.parametrize("kind", ["flat_carpet", "photo_carpet"])
def test_max_colours_is_respected(kind, limit, request):
    carpet = request.getfixturevalue(kind)
    grid, colours = make_knots(carpet, max_colours=limit)
    assert_valid(carpet, grid, colours, limit)
    assert_symmetrical(grid)


def test_one_colour_carpet():
    carpet = np.full((60, 50, 3), RED, np.uint8)
    grid, colours = make_knots(carpet)
    assert not grid.any()
    assert colours == [
        {"number": 0, "hex": "#A01E28", "name": "Red", "knots": 3000, "percent": 100.0}
    ]


def test_many_rare_shades_do_not_beat_a_small_main_colour():
    """Half the picture is thousands of slightly different creams."""
    rng = np.random.default_rng(5)
    carpet = np.full((300, 300, 3), CREAM, np.uint8)
    carpet[:150] = np.clip(rng.normal(CREAM, 6, (150, 300, 3)), 0, 255)
    carpet[200:215, 100:115] = YELLOW  # 0.25% of the knots
    carpet[200:260, 200:260] = RED
    assert len(np.unique(carpet[:150].reshape(-1, 3), axis=0)) > 5000
    grid, colours = make_knots(carpet, max_colours=4)
    assert_valid(carpet, grid, colours, 4)
    assert "#D7A032" in {c["hex"] for c in colours}


def test_lone_noise_goes_but_lines_and_dots_stay():
    carpet = np.full((120, 120, 3), CREAM, np.uint8)
    light_brown = (170, 195, 212)
    carpet[90:110, 10:40] = light_brown  # a real area of a similar shade
    carpet[20, 20] = carpet[30, 77] = light_brown  # lone specks: noise
    carpet[50, 10:110] = BLUE  # a line one knot wide
    for i in range(30):
        carpet[60 + i // 2, 60 + i] = RED  # a thin sloping line
    carpet[10, 100] = RED  # one strong dot: a real detail
    grid, colours = make_knots(carpet)
    after = paint(grid, colours)
    assert np.array_equal(after[20, 20], CREAM) and np.array_equal(after[30, 77], CREAM)
    assert np.all(after[90:110, 10:40] == light_brown)
    assert np.all(after[50, 10:110] == BLUE)
    assert all(np.array_equal(after[60 + i // 2, 60 + i], RED) for i in range(30))
    assert np.array_equal(after[10, 100], RED)


def test_long_line_wins_over_the_edge_rule():
    """A pink line between red and cream looks like a smooth edge. Keep it."""
    pink = tuple(int((a + b) / 2) for a, b in zip(RED, CREAM))
    carpet = np.full((120, 120, 3), CREAM, np.uint8)
    carpet[:60] = RED
    carpet[60] = pink
    grid, colours = make_knots(carpet)
    assert np.all(paint(grid, colours)[60] == pink)


def test_edge_never_becomes_an_unrelated_colour():
    """Edges between red and cream must not turn yellow or blue."""
    carpet = np.full((200, 200, 3), CREAM, np.uint8)
    cv2.circle(carpet, (60, 100), 35, RED, -1, cv2.LINE_AA)
    carpet[80:120, 130:150] = YELLOW
    carpet[80:120, 160:180] = BLUE
    grid, colours = make_knots(carpet)
    around_circle = {tuple(c) for c in paint(grid, colours)[60:140, 20:100].reshape(-1, 3).tolist()}
    assert around_circle == {RED, CREAM}


def test_repeated_names_are_made_different():
    carpet = np.zeros((40, 120, 3), np.uint8)
    for i, red in enumerate((90, 130, 175, 230)):
        carpet[:, i * 30 : (i + 1) * 30] = (red // 8, red // 8, red)
    grid, colours = make_knots(carpet)
    assert_valid(carpet, grid, colours)
    assert len(colours) == 4
    assert sum("red" in c["name"].lower() for c in colours) >= 2


@pytest.mark.parametrize(
    "carpet, limit, message",
    [
        (None, 8, "empty"),
        (np.zeros((0, 5, 3), np.uint8), 8, "empty"),
        (np.zeros((5, 5), np.uint8), 8, "BGR"),
        (np.zeros((5, 5, 3), np.float32), 8, "8-bit"),
        (np.zeros((5, 5, 3), np.uint8), 0, "max_colours"),
        (np.zeros((5, 5, 3), np.uint8), 33, "max_colours"),
        (np.zeros((5, 5, 3), np.uint8), 2.5, "max_colours"),
        (np.zeros((5, 5, 3), np.uint8), True, "max_colours"),
    ],
)
def test_bad_input_gives_clear_error(carpet, limit, message):
    with pytest.raises(ValueError, match=message):
        make_knots(carpet, limit)


@pytest.mark.parametrize("draw", [draw_flower, draw_photo_like_flower])
def test_5x7_carpet_takes_under_5_seconds(draw):
    motif = draw()
    start = time.perf_counter()
    make_knots(make_layout(motif, 5, 7, 8))
    seconds = time.perf_counter() - start
    print(f"\nlayout + knots, {draw.__name__}: {seconds:.2f} s")
    assert seconds < 5


@pytest.mark.parametrize("kind", ["flat_carpet", "photo_carpet"])
def test_save_before_and_after(kind, request):
    carpet = request.getfixturevalue(kind)
    name = kind.split("_")[0]
    after = paint(*make_knots(carpet))
    OUTPUT.mkdir(exist_ok=True)
    assert cv2.imwrite(str(OUTPUT / f"knots_{name}_before.png"), carpet)
    assert cv2.imwrite(str(OUTPUT / f"knots_{name}_after.png"), after)


def name_of(hex_code):
    """The name given to a carpet of one colour."""
    bgr = [int(hex_code[i : i + 2], 16) for i in (5, 3, 1)]
    _, colours = make_knots(np.full((20, 20, 3), bgr, np.uint8))
    assert colours[0]["hex"] == hex_code
    return colours[0]["name"]


@pytest.mark.parametrize(
    "hex_code, name",
    [
        ("#F1E1DA", "Off-white"), ("#5E4449", "Mauve"), ("#8D070A", "Maroon"),
        ("#FAF0DC", "Cream"), ("#A01E28", "Red"), ("#143C78", "Blue"), ("#D7A032", "Yellow"),
        ("#FFFFFF", "White"), ("#000000", "Black"), ("#808080", "Grey"),
        ("#D2B48C", "Beige"), ("#795F36", "Brown"), ("#4E1B0A", "Brown"),
        ("#FF0000", "Red"), ("#0000FF", "Blue"), ("#000080", "Blue"),
        ("#FFA500", "Orange"), ("#FFC0CB", "Pink"), ("#008000", "Green"),
        ("#FF00FF", "Pink"), ("#800080", "Purple"), ("#40E0D0", "Teal"),
    ],
)
def test_simple_colour_names(hex_code, name):
    assert name_of(hex_code) == name


def test_every_sample_gets_its_own_name():
    for name, samples in COLOUR_NAMES.items():
        for sample in samples:
            assert name_of(sample) == name


SAVED = Path(__file__).parents[1] / "app" / "motif" / "saved"


@pytest.mark.parametrize(
    "file, expected",
    [
        ("sample_taj_pietra_dura.png", {"Grey", "Black", "Brown"}),
        ("sample_taj_jali.png", {"Black", "Beige", "Brown", "Cream"}),
        ("sample_taj_geometry.png", {"Red", "Brown", "Beige"}),
    ],
)
def test_names_on_saved_motifs(file, expected):
    carpet = make_layout(cv2.imread(str(SAVED / file)), 5, 7, 8)
    grid, colours = make_knots(carpet)
    assert_valid(carpet, grid, colours)  # also checks that no name repeats
    assert expected <= {c["name"] for c in colours}


def draw_rings(hex_codes):
    """A round pattern drawn in code: one ring per colour, soft edges, a little noise."""
    bgr = [[int(code[i : i + 2], 16) for i in (5, 3, 1)] for code in hex_codes]
    image = np.full((270, 240, 3), bgr[0], np.uint8)
    for number, colour in enumerate(bgr[1:]):
        cv2.circle(image, (120, 135), 105 - number * 95 // (len(bgr) - 1), colour, -1)
    image = cv2.GaussianBlur(image, (0, 0), 0.7).astype(np.float32)
    image += np.random.default_rng(3).normal(0, 3, image.shape)
    return np.clip(image, 0, 255).astype(np.uint8)


@pytest.mark.parametrize(
    "hex_codes, expected",
    [
        (["#E9DCC7", "#795F36", "#B65C57", "#973930", "#5C441E"], {"Cream", "Brown", "Red"}),
        (["#F6CB43", "#DA7F25", "#E1BF73", "#A67D4A", "#CE5622", "#4E1B0A"],
         {"Yellow", "Orange", "Brown"}),
        (["#8D070A", "#D2B1AB", "#F1E1DA", "#5E4449", "#24121D"],
         {"Maroon", "Pink", "Off-white", "Mauve", "Black"}),
        (["#1C0F12", "#A6999C", "#543C42", "#D4CCCE", "#642435"],
         {"Black", "Grey", "Mauve", "Maroon"}),
    ],
    ids=["cream", "yellow", "maroon", "black"],
)
def test_names_on_drawn_patterns(hex_codes, expected):
    carpet = make_layout(draw_rings(hex_codes), 5, 7, 8)
    grid, colours = make_knots(carpet)
    assert_valid(carpet, grid, colours)
    assert expected <= {c["name"] for c in colours}
