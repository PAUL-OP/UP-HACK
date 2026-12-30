"""Draw the knot grid as pictures: a small preview and a large knot chart.

Both use the grid and colours from make_knots. Only NumPy and OpenCV are used.
"""

import re

import cv2
import numpy as np

# Size of one knot in the chart, in pixels, including its thin grid line.
LARGEST_SQUARE = 16
SMALLEST_SQUARE = 3
CHART_SIDE = 6000  # pixels; squares shrink so the longer side stays within this
MOST_KNOTS = 3000  # knots per side; above this even the smallest squares are too many

THICK_EVERY = 10  # knots


def draw_preview(grid, colours):
    """Return the carpet in its final wool colours (BGR), one pixel per knot."""
    palette = _read_palette(colours)
    _check_grid(grid, len(palette))
    return palette[grid]


def draw_chart(grid, colours):
    """Return the knot chart (BGR): enlarged squares with grid lines.

    A thin line separates all knots, and a thicker one marks every 10 knots,
    counted from the top-left corner.
    """
    picture = draw_preview(grid, colours)
    height, width = grid.shape
    if max(height, width) > MOST_KNOTS:
        raise ValueError(
            f"Carpet is too large to draw as a chart: {width} x {height} knots. "
            f"Each side can have at most {MOST_KNOTS} knots."
        )

    square = square_size(width, height)
    thin, thick = _line_colours(picture)

    # One extra pixel leaves room for the last line on the right and bottom.
    size = (height * square + 1, width * square + 1, 3)
    chart = np.empty(size, np.uint8)
    chart[:-1, :-1] = picture.repeat(square, axis=0).repeat(square, axis=1)

    chart[::square] = thin
    chart[:, ::square] = thin
    # Thick lines go last, so thin lines never cut through them.
    for middle in range(0, size[0], square * THICK_EVERY):
        chart[max(0, middle - 1) : middle + 2] = thick
    for middle in range(0, size[1], square * THICK_EVERY):
        chart[:, max(0, middle - 1) : middle + 2] = thick
    return chart


def square_size(width, height):
    """Pixels per knot: as large as fits, but smaller for large carpets."""
    fits = CHART_SIDE // max(width, height)
    return min(LARGEST_SQUARE, max(SMALLEST_SQUARE, fits))


def _line_colours(picture):
    """Dark lines on a light carpet, light lines on a dark one."""
    brightness = cv2.cvtColor(picture, cv2.COLOR_BGR2GRAY).mean()
    return (90, 0) if brightness >= 128 else (165, 255)


def _read_palette(colours):
    """Turn the hex codes into a table of OpenCV (blue, green, red) colours."""
    if not isinstance(colours, (list, tuple)) or not colours:
        raise ValueError("colours must be a list with at least one colour")
    palette = []
    for position, colour in enumerate(colours):
        code = colour.get("hex") if isinstance(colour, dict) else None
        if not isinstance(code, str) or not re.fullmatch(r"#[0-9A-Fa-f]{6}", code):
            raise ValueError(f"colour {position} needs a hex code like #A01E28, got {code!r}")
        if colour.get("number", position) != position:
            raise ValueError(
                f"colours are out of order: number {colour['number']} is at position {position}"
            )
        red, green, blue = (int(code[i : i + 2], 16) for i in (1, 3, 5))
        palette.append((blue, green, red))
    return np.array(palette, np.uint8)


def _check_grid(grid, colour_count):
    if not isinstance(grid, np.ndarray) or grid.size == 0:
        raise ValueError("Grid is empty.")
    if grid.ndim != 2 or not np.issubdtype(grid.dtype, np.integer):
        raise ValueError(
            f"Grid must be a 2D table of whole numbers, got {grid.dtype} {grid.shape}"
        )
    if grid.min() < 0 or grid.max() >= colour_count:
        raise ValueError(
            f"Grid uses colour numbers {grid.min()} to {grid.max()}, "
            f"but only 0 to {colour_count - 1} exist"
        )
