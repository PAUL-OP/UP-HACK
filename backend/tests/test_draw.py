"""Tests for the chart drawings. Run from backend/: python -m pytest tests/test_draw.py"""

from pathlib import Path

import cv2
import numpy as np
import pytest

from app.chart.draw import draw_chart, draw_preview, square_size
from app.chart.knots import make_knots
from app.chart.layout import make_layout

OUTPUT = Path(__file__).parent / "output"
CREAM, RED, BLUE = (220, 240, 250), (40, 30, 160), (120, 60, 20)  # blue, green, red
COLOURS = [{"hex": "#FAF0DC"}, {"hex": "#A01E28"}, {"hex": "#143c78"}]
PALETTE = np.array([CREAM, RED, BLUE], np.uint8)
DARK = [{"hex": "#101010"}, {"hex": "#301010"}, {"hex": "#143C78"}]


def draw_flower():
    """Sample motif drawn in code: red petals, yellow centre, blue stem."""
    image = np.zeros((240, 200, 4), np.uint8)
    cv2.line(image, (100, 110), (100, 225), (*BLUE, 255), 10)
    cv2.ellipse(image, (135, 185), (34, 13), -35, 0, 360, (*BLUE, 255), -1)
    for angle in range(0, 360, 60):
        x = int(100 + 42 * np.cos(np.radians(angle)))
        y = int(75 + 42 * np.sin(np.radians(angle)))
        cv2.ellipse(image, (x, y), (30, 17), angle, 0, 360, (*RED, 255), -1)
    cv2.circle(image, (100, 75), 20, (50, 160, 215, 255), -1)
    return image


@pytest.fixture(scope="module")
def example():
    return make_knots(make_layout(draw_flower(), 5, 7, 8))


def random_grid(height, width):
    """Mostly colour 0, so a cream carpet counts as light."""
    numbers = np.random.default_rng(1).choice(3, (height, width), p=(0.8, 0.1, 0.1))
    return numbers.astype(np.uint8)


def line_masks(length, square):
    """Which pixels along one side belong to thin and to thick lines."""
    position = np.arange(length)
    step = square * 10
    thick = np.isin(position % step, (0, 1, step - 1))
    return (position % square == 0) & ~thick, thick


def test_preview_is_one_pixel_per_knot():
    grid = random_grid(35, 23)
    preview = draw_preview(grid, COLOURS)
    assert preview.shape == (35, 23, 3) and preview.dtype == np.uint8
    for number, colour in enumerate((CREAM, RED, BLUE)):
        assert np.all(preview[grid == number] == colour)


@pytest.mark.parametrize(
    "height, width, square",
    [(35, 23, 16), (40, 60, 16), (672, 480, 8), (1, 1, 16), (7, 1300, 4), (11, 3000, 3)],
)
def test_chart_size_squares_and_lines(height, width, square):
    """Checks every pixel: each one is a line or the right knot colour."""
    grid = random_grid(height, width)
    chart = draw_chart(grid, COLOURS)
    assert square_size(width, height) == square
    assert chart.shape == (height * square + 1, width * square + 1, 3)

    thin_rows, thick_rows = line_masks(chart.shape[0], square)
    thin_columns, thick_columns = line_masks(chart.shape[1], square)
    thick = thick_rows[:, None] | thick_columns[None]
    thin = (thin_rows[:, None] | thin_columns[None]) & ~thick
    knot = ~thick & ~thin
    assert np.all(chart[thick] == 0)
    assert np.all(chart[thin] == 90)

    rows, columns = np.nonzero(knot)
    assert np.array_equal(chart[knot], PALETTE[grid[rows // square, columns // square]])
    # Every knot is still visible, even in the smallest squares.
    seen = np.zeros(grid.shape, bool)
    seen[rows // square, columns // square] = True
    assert seen.all()


def test_dark_carpet_gets_light_lines():
    chart = draw_chart(random_grid(25, 25), DARK)
    assert np.all(chart[0] == 255)
    assert np.all(chart[16, 5] == 165)


def test_large_charts_stay_a_reasonable_size():
    for side in (10, 672, 1500, 2000):
        assert side * square_size(side, side) <= 6000
    assert 3000 * square_size(3000, 3000) == 9000


def test_input_is_not_changed():
    grid, colours = random_grid(20, 20), [dict(c) for c in COLOURS]
    before = grid.copy()
    draw_chart(grid, colours)
    assert np.array_equal(grid, before) and colours == COLOURS


GOOD = np.zeros((3, 3), np.uint8)


@pytest.mark.parametrize("draw", [draw_preview, draw_chart])
@pytest.mark.parametrize(
    "grid, colours, message",
    [
        (None, COLOURS, "Grid is empty"),
        (np.zeros((0, 4), np.uint8), COLOURS, "Grid is empty"),
        (np.zeros((3, 3, 3), np.uint8), COLOURS, "2D table"),
        (np.zeros((3, 3)), COLOURS, "whole numbers"),
        (np.full((3, 3), 3), COLOURS, "only 0 to 2 exist"),
        (np.full((3, 3), -1), COLOURS, "only 0 to 2 exist"),
        (GOOD, [], "at least one colour"),
        (GOOD, None, "at least one colour"),
        (GOOD, [{"name": "Red"}], "colour 0 needs a hex code"),
        (GOOD, [{"hex": "A01E28"}], "colour 0 needs a hex code"),
        (GOOD, [{"hex": "#FAF0DC"}, {"hex": "#GG0000"}], "colour 1 needs a hex code"),
        (GOOD, [{"hex": "#FAF0DC", "number": 1}], "out of order"),
    ],
)
def test_bad_input_gives_clear_error(draw, grid, colours, message):
    with pytest.raises(ValueError, match=message):
        draw(grid, colours)


def test_too_large_for_a_chart():
    grid = np.zeros((2, 3001), np.uint8)
    with pytest.raises(ValueError, match="too large to draw"):
        draw_chart(grid, COLOURS)
    assert draw_preview(grid, COLOURS).shape == (2, 3001, 3)


def test_save_example_images(example):
    grid, colours = example
    preview, chart = draw_preview(grid, colours), draw_chart(grid, colours)
    assert preview.shape == (672, 480, 3)
    assert chart.shape == (5377, 3841, 3)
    # Counting pixels in the preview gives the same knots as the colour list.
    for colour in colours:
        bgr = [int(colour["hex"][i : i + 2], 16) for i in (5, 3, 1)]
        assert np.all(preview == bgr, axis=2).sum() == colour["knots"]
    OUTPUT.mkdir(exist_ok=True)
    assert cv2.imwrite(str(OUTPUT / "chart_preview_5x7ft.png"), preview)
    # Level 6 makes this file about 40 times smaller than the default, with no loss.
    small_file = [cv2.IMWRITE_PNG_COMPRESSION, 6]
    assert cv2.imwrite(str(OUTPUT / "chart_grid_5x7ft.png"), chart, small_file)
    assert np.array_equal(cv2.imread(str(OUTPUT / "chart_grid_5x7ft.png")), chart)
