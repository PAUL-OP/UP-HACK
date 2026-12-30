"""Crop the motif out of the photo using our own code (no AI here)."""

import cv2
import numpy as np

MARGIN = 0.05  # add 5% of the box size on every side
MIN_SIDE_PX = 32
MAX_CLEAN_SIDE = 512
CLEAN_COLOURS = 8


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


def flatten_motif(crop: np.ndarray, num_colours: int = CLEAN_COLOURS) -> np.ndarray:
    """Clean and flatten a cropped motif using only OpenCV (free, no AI call).

    Resizes large crops, smooths surface texture while keeping edges sharp, and
    reduces to a few flat colours so it reads clearly on a carpet preview.
    """
    height, width = crop.shape[:2]
    scale = min(1.0, MAX_CLEAN_SIDE / max(height, width))
    if scale < 1.0:
        crop = cv2.resize(
            crop,
            (max(MIN_SIDE_PX, int(round(width * scale))),
             max(MIN_SIDE_PX, int(round(height * scale)))),
            interpolation=cv2.INTER_AREA,
        )

    # Smooth stone grain / fabric texture while preserving motif outlines.
    smoothed = cv2.bilateralFilter(crop, d=9, sigmaColor=60, sigmaSpace=60)

    # Quantize to a small palette of flat colours using k-means.
    pixels = np.float32(smoothed.reshape((-1, 3)))
    k = max(2, min(num_colours, len(pixels)))
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 15, 1.0)
    _, labels, centres = cv2.kmeans(
        pixels, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS
    )
    flat = centres[labels.flatten()].reshape(smoothed.shape)
    return unify_background(np.uint8(np.clip(flat, 0, 255)))


def unify_background(image: np.ndarray, tolerance: float = 48.0,
                     bg_colour: tuple[int, int, int] | None = None) -> np.ndarray:
    """Make the outer background one exact solid colour so no boxes show when tiled.

    1. Picks the dominant colour in the outer border (unless bg_colour is given).
    2. Masks away the rough corners outside a centred ellipse so cropped rug
       borders, floor edges and cut-off side florets never form box seams.
    3. Replaces every border-connected pixel close to bg_colour with that exact
       single BGR value so the motif sits cleanly on a plain background.
    """
    result = image.copy()
    height, width = result.shape[:2]

    if bg_colour is None:
        edge_pixels = np.concatenate([
            result[0, :, :],
            result[height - 1, :, :],
            result[:, 0, :],
            result[:, width - 1, :],
        ], axis=0)
        colours, counts = np.unique(edge_pixels, axis=0, return_counts=True)
        bg = colours[int(np.argmax(counts))]
    else:
        bg = np.array(bg_colour, dtype=np.uint8)

    # Clear the outer corners outside a centred ellipse (keeps 94% of each axis).
    keep_mask = np.zeros((height, width), dtype=np.uint8)
    cv2.ellipse(
        keep_mask,
        (width // 2, height // 2),
        (max(1, int(width * 0.47)), max(1, int(height * 0.47))),
        0, 0, 360, 255, -1,
    )
    result[keep_mask == 0] = bg

    # Merge border-connected pixels close to the background colour into exact bg.
    diff = result.astype(np.float32) - bg.astype(np.float32)
    close_mask = (np.linalg.norm(diff, axis=2) <= tolerance).astype(np.uint8)
    _, labels = cv2.connectedComponents(close_mask, connectivity=4)
    border_labels = np.unique(np.concatenate([
        labels[0, :],
        labels[height - 1, :],
        labels[:, 0],
        labels[:, width - 1],
    ]))
    border_labels = border_labels[border_labels != 0]
    if border_labels.size > 0:
        result[np.isin(labels, border_labels)] = bg

    return result
