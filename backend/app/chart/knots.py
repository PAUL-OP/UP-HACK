"""Step 2 of the chart: turn the carpet picture into a grid of numbered colours.

One cell in the grid is one knot. Only NumPy and OpenCV are used.

Colours are compared in Lab, where distance is close to how different two
colours look to a person. Every rule treats left/right and up/down the same way,
so a symmetrical carpet gives a symmetrical grid.
"""

import cv2
import numpy as np

SEED = 7  # fixed, so the same carpet always gives the same result
MOST_COLOURS = 32

# Distances in Lab (black to white is 100)
SHADE_SIZE = 4  # shades in the same box of this size are counted together
LOOKS_SAME = 10  # colours closer than this are merged
NOISE = 25  # a lone knot closer than this to its surroundings is noise
NEARLY = 1.5  # up to 1.5 times the distance counts as "fits nearly as well"

# Distances in BGR (black to white is about 441)
STEP = 30  # neighbouring knots must differ by this much to count as different
BLEND_SLACK = 1.05  # how far from a perfect mix of two colours still counts as a mix

LONG_LINE = 1 / 4  # a thin line this long, compared with the shorter side, is kept
DIRECTIONS = ((0, 1), (1, 0), (1, 1), (1, -1))

# Simple names with sample colours. A colour gets the name of the closest sample
# in Lab. Names that cover many shades have several samples.
COLOUR_NAMES = {
    "White": ["#FFFFFF"],
    "Off-white": ["#F5F0EB", "#EFE3DC"],
    "Cream": ["#FAF0DC", "#F5E6C0"],
    "Beige": ["#D9C4A0", "#C8B08A"],
    "Grey": ["#D3D3D3", "#A6A6A6", "#808080", "#555555"],
    "Black": ["#000000", "#1E1A1C"],
    "Brown": ["#8B5A2B", "#6B4423", "#4A2F1B", "#4E1F0E", "#A0784F"],
    "Maroon": ["#800000", "#5C0A14"],
    "Red": ["#A01E28", "#C8102E", "#E03030"],
    "Pink": ["#F4B6C2", "#E87A9B", "#D2B1AB", "#C71585", "#FF00FF"],
    "Mauve": ["#8E6A7E", "#B08FA3", "#5F4650"],
    "Purple": ["#6A2C91", "#3F1D5C", "#9B6FC4"],
    "Orange": ["#E07020", "#F39A3D"],
    "Yellow": ["#D7A032", "#F2C82E", "#F7E06E"],
    "Olive": ["#7A7434", "#55512A"],
    "Green": ["#2E7D32", "#1E5A3C", "#7DB46C"],
    "Teal": ["#0F7C7C", "#0B4F55", "#5FB5B0"],
    "Blue": ["#143C78", "#1F5FBF", "#0A1F44", "#7FAEDB", "#0000FF", "#000080"],
}


def make_knots(carpet, max_colours=8):
    """Return (grid, colours) for a BGR carpet picture.

    grid: same height and width as the carpet; each cell is a colour number.
    colours: a list, most used first, of
        {"number", "hex", "name", "knots", "percent"}.
        Knots always add up exactly. Percents are rounded to 2 decimals.
    """
    _check_input(carpet, max_colours)

    shades, shade_of, lab = _list_shades(carpet)
    edge, line, side = _find_edges_and_lines(carpet)
    edge &= ~_long_lines(edge, lab, shade_of)

    main = _choose_main_colours(shades, shade_of, lab, edge, max_colours)
    grid = _fill_grid(main, shade_of, lab, edge, line, side)
    grid = _remove_noise(grid, main, shade_of, lab)
    return _number_colours(grid, shades[main])


def _check_input(carpet, max_colours):
    if not isinstance(carpet, np.ndarray) or carpet.size == 0:
        raise ValueError("Carpet image is empty.")
    if carpet.dtype != np.uint8 or carpet.ndim != 3 or carpet.shape[2] != 3:
        raise ValueError(
            f"Carpet must be an 8-bit BGR image, got {carpet.dtype} {carpet.shape}"
        )
    is_whole = isinstance(max_colours, (int, np.integer))
    if not is_whole or isinstance(max_colours, bool) or not 1 <= max_colours <= MOST_COLOURS:
        raise ValueError(
            f"max_colours must be a whole number from 1 to {MOST_COLOURS}, got {max_colours!r}"
        )


def _to_lab(bgr_colours):
    """Turn a list of (blue, green, red) colours into Lab."""
    colours = np.array(bgr_colours, np.float32)[None] / 255
    return cv2.cvtColor(colours, cv2.COLOR_BGR2LAB)[0]


SAMPLE_NAMES = [name for name, samples in COLOUR_NAMES.items() for _ in samples]
SAMPLE_LAB = _to_lab(
    [
        [int(code[i : i + 2], 16) for i in (5, 3, 1)]
        for samples in COLOUR_NAMES.values()
        for code in samples
    ]
)


# --- Looking at the picture -------------------------------------------------


def _list_shades(carpet):
    """Return every different shade, which shade each knot has, and Lab values."""
    b, g, r = (carpet[:, :, i].astype(np.int32) for i in range(3))
    codes, shade_of = np.unique((b << 16) | (g << 8) | r, return_inverse=True)
    shades = np.stack([codes >> 16, (codes >> 8) & 255, codes & 255], axis=1).astype(np.uint8)
    lab = cv2.cvtColor(shades[None].astype(np.float32) / 255, cv2.COLOR_BGR2LAB)[0]
    return shades, shade_of.reshape(carpet.shape[:2]), lab


def _find_edges_and_lines(carpet):
    """Compare each knot with the two knots on opposite sides of it.

    edge: its colour is a mix of two different sides, so it is a smooth edge.
    line: both sides match each other but not the knot, so it is a thin line.
    side: for line knots, the position (flat index) of one side knot.
    """
    height, width = carpet.shape[:2]
    padded = cv2.copyMakeBorder(carpet, 1, 1, 1, 1, cv2.BORDER_REPLICATE).astype(np.float32)
    here = padded[1:-1, 1:-1]
    between = np.zeros((height, width), bool)
    line = np.zeros((height, width), bool)
    side = np.zeros((height, width, 3), np.float32)
    strongest = np.zeros((height, width), np.float32)

    for dy, dx in DIRECTIONS:
        first = padded[1 + dy : 1 + dy + height, 1 + dx : 1 + dx + width]
        second = padded[1 - dy : 1 - dy + height, 1 - dx : 1 - dx + width]
        to_first = np.linalg.norm(here - first, axis=2)
        to_second = np.linalg.norm(here - second, axis=2)
        across = np.linalg.norm(first - second, axis=2)
        differs = (to_first > STEP) & (to_second > STEP)

        between |= differs & (to_first + to_second <= across * BLEND_SLACK)
        thin = differs & (across < STEP)
        line |= thin
        # Remember the sides that contrast most with the line.
        contrast = np.where(thin, to_first + to_second, 0)
        better = contrast > strongest
        side[better] = ((first + second) / 2)[better]
        strongest = np.maximum(strongest, contrast)

    return between & ~line, line, side


def _long_lines(edge, lab, shade_of):
    """Find edge knots that are really a long line in one steady shade."""
    found = np.zeros(edge.shape, bool)
    needed = min(edge.shape) * LONG_LINE
    boxes = _shade_boxes(lab)
    box_of = boxes[shade_of]
    counts = np.bincount(box_of[edge], minlength=boxes.max() + 1)
    for box in np.flatnonzero(counts >= needed):
        same = (edge & (box_of == box)).astype(np.uint8)
        _, pieces, stats, _ = cv2.connectedComponentsWithStats(same, connectivity=8)
        long = stats[:, cv2.CC_STAT_AREA] >= needed
        long[0] = False  # piece 0 is everything else
        found |= long[pieces]
    return found


# --- Choosing the main colours ----------------------------------------------


def _shade_boxes(lab):
    """Give shades in the same small Lab box the same number."""
    boxes = np.floor(lab / SHADE_SIZE).astype(np.int64)
    _, numbers = np.unique(boxes, axis=0, return_inverse=True)
    return numbers.reshape(-1)


def _choose_main_colours(shades, shade_of, lab, edge, max_colours):
    """Return the shade numbers of the main colours."""
    # Edge knots do not vote, unless the picture has nothing else.
    votes = shade_of[~edge] if not edge.all() else shade_of.ravel()
    knots = np.bincount(votes, minlength=len(shades)).astype(np.float64)

    # Add up similar shades first, so many rare shades cannot win by number.
    boxes = _shade_boxes(lab)
    box_knots = np.bincount(boxes, knots)
    used = np.flatnonzero(box_knots)
    box_lab = np.stack(
        [np.bincount(boxes, knots * lab[:, i])[used] / box_knots[used] for i in range(3)],
        axis=1,
    )
    # The square root lets a small colour count next to a huge background.
    weight = np.sqrt(box_knots[used])
    group_of_box = _k_means(box_lab, weight, max_colours + 8)

    groups = [np.flatnonzero(group_of_box == g) for g in np.unique(group_of_box)]
    groups = _merge(groups, box_lab, weight, too_close=LOOKS_SAME)

    def main_shade(group):
        # The most common real shade in the group's most common box.
        box = used[group[np.argmax(box_knots[used][group])]]
        inside = np.flatnonzero(boxes == box)
        return inside[np.argmax(knots[inside])]

    groups = _drop_mixed_shades(groups, main_shade, shades, lab, shade_of, box_knots[used])
    groups = _merge(groups, box_lab, weight, limit=max_colours)
    return np.array([main_shade(group) for group in groups])


def _k_means(points, weight, count):
    """Group the points with K-means. Heavier points are repeated."""
    count = min(count, len(points))
    copies = np.maximum(1, np.round(weight)).astype(int)
    repeated = np.repeat(points, copies, axis=0).astype(np.float32)
    cv2.setRNGSeed(SEED)
    stop = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, 0.1)
    _, labels, _ = cv2.kmeans(repeated, count, None, stop, 5, cv2.KMEANS_PP_CENTERS)
    first_copy = np.cumsum(copies) - copies
    return labels.ravel()[first_copy]


def _merge(groups, lab, weight, too_close=None, limit=None):
    """Join groups that look the same, or the cheapest pairs until within limit."""
    groups = list(groups)
    while len(groups) > 1 and (limit is None or len(groups) > limit):
        total = np.array([weight[g].sum() for g in groups])
        centre = np.array([np.average(lab[g], axis=0, weights=weight[g]) for g in groups])
        distance = np.linalg.norm(centre[:, None] - centre[None], axis=2)
        # When forced to join, prefer pairs that are small and look similar.
        cost = distance
        if limit is not None:
            cost = distance**2 * total[:, None] * total[None] / (total[:, None] + total[None])
        cost = cost + np.where(np.eye(len(groups), dtype=bool), np.inf, 0)
        a, b = sorted(np.unravel_index(cost.argmin(), cost.shape))
        if limit is None and cost[a, b] >= too_close:
            break
        groups[a] = np.concatenate([groups[a], groups.pop(b)])
    return groups


def _drop_mixed_shades(groups, main_shade, shades, lab, shade_of, box_knots):
    """Drop colours that are a mix of two bigger ones and never form an area."""
    groups = sorted(groups, key=lambda g: -box_knots[g].sum())
    main = [main_shade(g) for g in groups]
    nearest = _distances(lab, lab[main]).argmin(axis=1)[shade_of]
    needed = min(shade_of.shape) * LONG_LINE

    kept = []
    for i, group in enumerate(groups):
        colour = shades[main[i]].astype(np.float32)
        bigger = [shades[main[j]].astype(np.float32) for j in kept]
        is_mix = any(
            np.linalg.norm(colour - a) + np.linalg.norm(colour - b)
            <= np.linalg.norm(a - b) * BLEND_SLACK
            for n, a in enumerate(bigger)
            for b in bigger[n + 1 :]
        )
        if is_mix:
            here = (nearest == i).astype(np.uint8)
            has_area = cv2.erode(here, np.ones((3, 3), np.uint8)).any()
            _, _, stats, _ = cv2.connectedComponentsWithStats(here, connectivity=8)
            has_line = (stats[1:, cv2.CC_STAT_AREA] >= needed).any()
            if not has_area and not has_line:
                continue
        kept.append(i)
    return [groups[i] for i in kept]


# --- Filling the grid -------------------------------------------------------


def _distances(lab, main_lab):
    """Lab distance from every shade to every main colour."""
    return np.linalg.norm(lab[:, None] - main_lab[None], axis=2)


def _fill_grid(main, shade_of, lab, edge, line, side):
    """Give every knot its nearest main colour, with care at edges and lines."""
    distance = _distances(lab, lab[main])
    grid = distance.argmin(axis=1)[shade_of]

    # An edge knot may only use a colour that touches it. Otherwise a pink edge
    # between red and cream could turn yellow.
    window = np.ones((3, 3), np.uint8)
    touching = np.stack(
        [cv2.dilate(((grid == i) & ~edge).astype(np.uint8), window)[edge] for i in range(len(main))],
        axis=1,
    ).astype(bool)
    touching[~touching.any(axis=1)] = True
    options = np.where(touching, distance[shade_of[edge]], np.inf)
    result = grid.copy()
    result[edge] = options.argmin(axis=1)

    # A thin line may look pale because it is narrower than one knot. Do not let
    # it vanish into the colour beside it if another colour fits nearly as well.
    side_lab = cv2.cvtColor(side[line][None] / 255, cv2.COLOR_BGR2LAB)[0] if line.any() else None
    if side_lab is not None and len(main) > 1:
        beside = _distances(side_lab, lab[main]).argmin(axis=1)
        options = distance[shade_of[line]].copy()
        rows = np.arange(len(options))
        beside_distance = options[rows, beside]
        options[rows, beside] = np.inf
        other = options.argmin(axis=1)
        fits = options[rows, other] < beside_distance * NEARLY
        result[line] = np.where(fits, other, result[line])
    return result


def _remove_noise(grid, main, shade_of, lab):
    """Recolour lone knots that are noise. A strong, clear dot is kept."""
    numbers = range(len(main))
    alike = np.stack([_count_around(grid == i) for i in numbers], axis=2)
    lone = np.take_along_axis(alike, grid[..., None], axis=2)[..., 0] == 1

    # A lone knot may join any colour that touches it, but not another lone knot.
    touching = np.stack([_count_around((grid == i) & ~lone)[lone] > 0 for i in numbers], axis=1)
    distance = _distances(lab, lab[main])[shade_of[lone]]
    own = distance[np.arange(len(distance)), grid[lone]]
    options = np.where(touching, distance, np.inf)
    best = options.min(axis=1)

    # Noise: it barely differs from a neighbour, or fits it nearly as well.
    is_noise = (best < NOISE) | (best < own * NEARLY)
    result = grid.copy()
    result[lone] = np.where(is_noise, options.argmin(axis=1), grid[lone])
    return result


def _count_around(mask):
    """How many knots in each 3 x 3 square, including the middle, are marked."""
    window = np.ones((3, 3), np.float32)
    count = cv2.filter2D(mask.astype(np.float32), -1, window, borderType=cv2.BORDER_CONSTANT)
    return np.round(count).astype(int)


# --- Describing the colours -------------------------------------------------


def _number_colours(grid, palette):
    """Number the colours from most used to least used, and describe them."""
    knots = np.bincount(grid.ravel(), minlength=len(palette))
    order = [int(i) for i in np.argsort(-knots, kind="stable") if knots[i] > 0]
    new_number = np.zeros(len(palette), np.uint8)
    new_number[order] = np.arange(len(order))

    names = _name_colours([palette[i] for i in order])
    colours = []
    for number, i in enumerate(order):
        blue, green, red = (int(v) for v in palette[i])
        colours.append(
            {
                "number": number,
                "hex": f"#{red:02X}{green:02X}{blue:02X}",
                "name": names[number],
                "knots": int(knots[i]),
                "percent": round(100 * int(knots[i]) / grid.size, 2),
            }
        )
    return new_number[grid], colours


def _simple_name(bgr):
    """The name in COLOUR_NAMES whose sample looks most like this colour."""
    return SAMPLE_NAMES[np.linalg.norm(SAMPLE_LAB - _to_lab([bgr])[0], axis=1).argmin()]


def _name_colours(palette):
    """Name each colour. A repeated name gets Light or Dark, then a number."""
    names, first_with_name = [], {}
    for bgr in palette:
        base = _simple_name(bgr)
        brightness = _to_lab([bgr])[0][0]
        name = base
        if base not in first_with_name:
            first_with_name[base] = brightness
        elif base not in ("White", "Off-white", "Black"):
            shade = "Light" if brightness > first_with_name[base] else "Dark"
            name = f"{shade} {base.lower()}"
        plain, count = name, 2
        while name in names:
            name = f"{plain} {count}"
            count += 1
        names.append(name)
    return names
