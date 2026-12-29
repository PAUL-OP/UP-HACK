"""Crop the motif out of the photo using our own code (no AI here)."""

import numpy as np

MARGIN = 0.05  # add 5% of the box size on every side
MIN_SIDE_PX = 32


class CropError(ValueError):
    pass


def box_to_pixels(box_2d: list[int], width: int, height: int,
                  margin: float = MARGIN) -> tuple[int, int, int, int]:
    """Turn Gemini's [ymin, xmin, ymax, xmax] (0-1000) into pixel (x0, y0, x1, y1).

    Adds a margin and keeps the box inside the image.
    """
    ymin, xmin, ymax, xmax = (max(0, min(1000, v)) for v in box_2d)
    if ymax < ymin:
        ymin, ymax = ymax, ymin
    if xmax < xmin:
        xmin, xmax = xmax, xmin

    x0, x1 = xmin / 1000 * width, xmax / 1000 * width
    y0, y1 = ymin / 1000 * height, ymax / 1000 * height

    pad_x = (x1 - x0) * margin
    pad_y = (y1 - y0) * margin
    x0 = max(0, int(x0 - pad_x))
    y0 = max(0, int(y0 - pad_y))
    x1 = min(width, int(round(x1 + pad_x)))
    y1 = min(height, int(round(y1 + pad_y)))
    return x0, y0, x1, y1


def crop_motif(image: np.ndarray, box_2d: list[int]) -> np.ndarray:
    height, width = image.shape[:2]
    x0, y0, x1, y1 = box_to_pixels(box_2d, width, height)
    if x1 - x0 < MIN_SIDE_PX or y1 - y0 < MIN_SIDE_PX:
        raise CropError("The motif box is too small to use")
    return image[y0:y1, x0:x1].copy()
