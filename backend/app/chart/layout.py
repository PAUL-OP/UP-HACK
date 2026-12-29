"""Step 1 of the chart: turn one motif into a full carpet picture.

One pixel in the result is one knot. Only NumPy and OpenCV are used.

How it works: we draw only the top-left quarter of the carpet, using whole
motifs, then mirror it to the right and down. That makes it exactly symmetrical.
"""

import math

import cv2
import numpy as np

CREAM = (220, 240, 250)  # OpenCV colours are blue, green, red
MIN_SIDE = 48  # knots; below this a motif is too small to recognise
MAX_SIDE = 10_000  # knots; stops a typing mistake from using all the memory

BORDER_SHARE = 1 / 8  # border depth, compared with the shorter side
CENTRE_TILE_SHARE = 1 / 5  # rough centre tile size, compared with the shorter side
MOTIF_FILL = 0.88  # how much of its tile a motif fills; the rest is a gap
SAME_COLOUR = 12  # colours this close to the background count as background


def make_layout(
    motif, width_ft, length_ft, knots_per_inch, background_colour=None, border=True
):
    """Return the carpet as a BGR image, length x width, one pixel per knot.

    background_colour: (blue, green, red), each 0 to 255. None chooses it from
        the motif: its own background, or cream if the motif is transparent.
    border: False leaves out the border, so the centre fills the whole carpet.
    """
    width, length = _carpet_size(width_ft, length_ft, knots_per_inch)
    motif, background = _prepare_motif(motif, _check_colour(background_colour))

    # Whole motifs go in the half sizes. When a side is odd, the quarter is one
    # knot bigger, and that extra knot is the single middle row or column.
    half_w, half_h = width // 2, length // 2
    quarter = np.full((length - half_h, width - half_w, 3), background, np.uint8)

    shorter = min(width, length)
    depth = round(shorter * BORDER_SHARE) if border else 0
    _draw_centre(quarter, motif, depth, half_w, half_h, shorter * CENTRE_TILE_SHARE)
    if border:
        line = max(1, shorter // 240)
        _draw_border(quarter, motif, depth, line, half_w, half_h)
        _draw_lines(quarter, depth, line, _line_colour(motif, background))

    return _mirror(quarter, half_w, half_h)


def _carpet_size(width_ft, length_ft, knots_per_inch):
    """Check the three numbers and return (width, length) in knots."""
    values = {
        "width_ft": width_ft,
        "length_ft": length_ft,
        "knots_per_inch": knots_per_inch,
    }
    for name, value in values.items():
        is_number = isinstance(value, (int, float, np.integer, np.floating))
        if not is_number or isinstance(value, bool):
            raise ValueError(f"{name} must be a number, got {value!r}")
        if not math.isfinite(value) or value <= 0:
            raise ValueError(f"{name} must be greater than 0, got {value}")

    width = round(width_ft * 12 * knots_per_inch)
    length = round(length_ft * 12 * knots_per_inch)
    if min(width, length) < MIN_SIDE:
        raise ValueError(
            f"Carpet is too small: {width} x {length} knots. "
            f"Each side needs at least {MIN_SIDE} knots."
        )
    if max(width, length) > MAX_SIDE:
        raise ValueError(
            f"Carpet is too large: {width} x {length} knots. "
            f"Each side can have at most {MAX_SIDE} knots."
        )
    return width, length


def _check_colour(colour):
    """Return the chosen background as an OpenCV colour, or None if not given."""
    if colour is None:
        return None
    values = np.asarray(colour)
    is_whole = np.issubdtype(values.dtype, np.integer)
    if values.shape != (3,) or not is_whole or values.min() < 0 or values.max() > 255:
        raise ValueError(
            "background_colour must be three whole numbers from 0 to 255 "
            f"(blue, green, red), got {colour!r}"
        )
    return values.astype(np.uint8)


def _prepare_motif(motif, chosen_background):
    """Return the motif on one plain background colour, and that colour."""
    if not isinstance(motif, np.ndarray) or motif.size == 0:
        raise ValueError("Motif image is empty. Check that the file was read correctly.")
    if motif.dtype != np.uint8:
        raise ValueError(f"Motif must be an 8-bit image, got {motif.dtype}")

    if motif.ndim == 2 or (motif.ndim == 3 and motif.shape[2] == 1):
        motif = cv2.cvtColor(motif, cv2.COLOR_GRAY2BGR)
    if motif.ndim != 3 or motif.shape[2] not in (3, 4):
        raise ValueError(f"Motif must be a grey, BGR or BGRA image, got shape {motif.shape}")

    has_transparency = motif.shape[2] == 4 and motif[:, :, 3].min() < 255
    colours = motif[:, :, :3]

    if has_transparency:
        background = chosen_background
        if background is None:
            background = np.array(CREAM, np.uint8)
        alpha = motif[:, :, 3:].astype(np.float32) / 255
        blended = colours * alpha + background * (1 - alpha)
        clean = np.round(blended).astype(np.uint8)
    else:
        own_background = _corner_colour(colours)
        background = own_background if chosen_background is None else chosen_background
        clean = colours.copy()
        # Photos have slightly uneven backgrounds. Make near-background pixels
        # exactly the background colour, so tiles do not show as boxes.
        clean[_difference(colours, own_background) <= SAME_COLOUR] = background

    if not np.any(clean != background):
        raise ValueError("Motif image is blank: nothing stands out from the background.")
    return clean, background


def _corner_colour(image):
    """Typical colour of the four corners (the median ignores odd pixels)."""
    height, width = image.shape[:2]
    size = max(1, min(height, width) // 20)
    corners = [
        image[y, x].reshape(-1, 3)
        for y in (slice(0, size), slice(height - size, height))
        for x in (slice(0, size), slice(width - size, width))
    ]
    return np.median(np.concatenate(corners), axis=0).astype(np.uint8)


def _difference(image, colour):
    """Biggest difference from `colour` in any channel, for every pixel."""
    return np.abs(image.astype(np.int16) - colour.astype(np.int16)).max(axis=2)


def _line_colour(motif, background):
    """The motif pixel that stands out most, so lines match the design."""
    difference = _difference(motif, background)
    y, x = np.unravel_index(difference.argmax(), difference.shape)
    return motif[y, x]


def _fit(motif, box_w, box_h):
    """Resize the whole motif to fit in a box, keeping its shape and a gap."""
    height, width = motif.shape[:2]
    scale = min(box_w / width, box_h / height) * MOTIF_FILL
    size = (max(1, int(width * scale)), max(1, int(height * scale)))
    method = cv2.INTER_AREA if scale < 1 else cv2.INTER_LINEAR
    return cv2.resize(motif, size, interpolation=method)


def _place(canvas, motif, left, top, box_w, box_h):
    """Copy a motif into the middle of a box."""
    height, width = motif.shape[:2]
    x = left + (box_w - width) // 2
    y = top + (box_h - height) // 2
    canvas[y : y + height, x : x + width] = motif


def _split(start, end, count):
    """Split a length into `count` tiles; sizes differ by at most one knot."""
    edges = [start + (end - start) * i // count for i in range(count + 1)]
    return list(zip(edges[:-1], edges[1:]))


def _draw_centre(quarter, motif, border, half_w, half_h, tile_size):
    """Fill the centre with whole motifs, flipping every other one."""
    # Tiles follow the motif's shape: a tall motif gets tall tiles.
    shape = math.sqrt(motif.shape[1] / motif.shape[0])
    columns = max(1, round((half_w - border) / (tile_size * shape)))
    rows = max(1, round((half_h - border) / (tile_size / shape)))

    x_tiles = _split(border, half_w, columns)
    y_tiles = _split(border, half_h, rows)
    small = _fit(motif, (half_w - border) // columns, (half_h - border) // rows)

    for row, (top, bottom) in enumerate(y_tiles):
        for column, (left, right) in enumerate(x_tiles):
            tile = small
            if column % 2:
                tile = tile[:, ::-1]
            if row % 2:
                tile = tile[::-1]
            _place(quarter, tile, left, top, right - left, bottom - top)


def _draw_border(quarter, motif, border, line, half_w, half_h):
    """Put one motif in the corner, then a row along the top and left sides."""
    depth = border - line  # the line takes the inner edge of the border
    top_tiles = _split(border, half_w, max(1, round((half_w - border) / border)))
    left_tiles = _split(border, half_h, max(1, round((half_h - border) / border)))

    # One size for the whole border, small enough for its smallest tile.
    smallest = min(depth, *(end - start for start, end in top_tiles + left_tiles))
    small = _fit(motif, smallest, smallest)

    _place(quarter, small, 0, 0, depth, depth)
    for i, (left, right) in enumerate(top_tiles):
        tile = small if i % 2 else small[:, ::-1]
        _place(quarter, tile, left, 0, right - left, depth)
    for i, (top, bottom) in enumerate(left_tiles):
        tile = small if i % 2 else small[::-1]
        _place(quarter, tile, 0, top, depth, bottom - top)


def _draw_lines(quarter, border, line, colour):
    """Draw the line around the centre and the box around the corner motif."""
    inner = slice(border - line, border)
    quarter[inner, :] = colour  # runs to the outer edge, so it also boxes the corner
    quarter[:, inner] = colour


def _mirror(quarter, half_w, half_h):
    """Mirror right, then down. A middle row or column is used only once."""
    top = np.hstack([quarter, quarter[:, :half_w][:, ::-1]])
    return np.vstack([top, top[:half_h][::-1]])
