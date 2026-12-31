"""Crop and clean the motif out of the photo using our own code (no AI here)."""

import cv2
import numpy as np

MARGIN = 0.05  # add 5% of the box size on every side for AI boxes
MIN_SIDE_PX = 32
MAX_CLEAN_SIDE = 512
CLEAN_COLOURS = 8

# Fallback box when AI fails: the middle 80% of the user's photo.
MIDDLE_BOX = [100, 100, 900, 900]

# GrabCut keeps the full rectangle if the foreground looks like an all-over pattern
# or if the mask collapsed to almost nothing.
GRABCUT_MIN_KEEP = 0.08
GRABCUT_MAX_KEEP = 0.93


class CropError(ValueError):
    pass


def parse_box_param(raw: str) -> list[int]:
    """Parse "ymin,xmin,ymax,xmax" as four whole integers in 0-1000.

    Raises CropError with a clear message if invalid.
    """
    parts = [p.strip() for p in raw.split(",")]
    if len(parts) != 4:
        raise CropError("box must be four whole numbers: ymin,xmin,ymax,xmax.")

    values: list[int] = []
    for part in parts:
        if not part.isdigit():
            raise CropError("box values must be whole numbers from 0 to 1000.")
        num = int(part)
        if num < 0 or num > 1000:
            raise CropError("box values must be between 0 and 1000.")
        values.append(num)

    ymin, xmin, ymax, xmax = values
    if ymin >= ymax or xmin >= xmax:
        raise CropError("box must have ymin < ymax and xmin < xmax.")
    return values


def box_to_pixels(box_2d: list[int], width: int, height: int,
                  margin: float = MARGIN) -> tuple[int, int, int, int]:
    """Turn [ymin, xmin, ymax, xmax] (0-1000) into pixel (x0, y0, x1, y1).

    Adds a margin (pass margin=0 for an exact crop) and stays inside the image.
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


def crop_motif(image: np.ndarray, box_2d: list[int],
               margin: float = MARGIN) -> np.ndarray:
    height, width = image.shape[:2]
    x0, y0, x1, y1 = box_to_pixels(box_2d, width, height, margin=margin)
    if x1 - x0 < MIN_SIDE_PX or y1 - y0 < MIN_SIDE_PX:
        raise CropError("The motif box is too small to use.")
    return image[y0:y1, x0:x1].copy()


def _resize_for_clean(crop: np.ndarray) -> np.ndarray:
    height, width = crop.shape[:2]
    scale = min(1.0, MAX_CLEAN_SIDE / max(height, width))
    if scale >= 1.0:
        return crop
    return cv2.resize(
        crop,
        (max(MIN_SIDE_PX, int(round(width * scale))),
         max(MIN_SIDE_PX, int(round(height * scale)))),
        interpolation=cv2.INTER_AREA,
    )


def _choose_background_colour(image: np.ndarray,
                              bg_pixels: np.ndarray | None = None) -> np.ndarray:
    """Pick a plain background colour that suits the motif.

    Uses the dominant colour from bg_pixels (GrabCut background or outer border).
    """
    if bg_pixels is None or len(bg_pixels) == 0:
        height, width = image.shape[:2]
        bg_pixels = np.concatenate([
            image[0, :, :],
            image[height - 1, :, :],
            image[:, 0, :],
            image[:, width - 1, :],
        ], axis=0)
    colours, counts = np.unique(bg_pixels, axis=0, return_counts=True)
    return colours[int(np.argmax(counts))].astype(np.uint8)


def _grabcut_mask(image: np.ndarray) -> np.ndarray | None:
    """Run OpenCV GrabCut inside the crop.

    Returns a boolean foreground mask if the foreground covers between 8% and
    93% of the image, otherwise None (keep the full rectangle).
    """
    height, width = image.shape[:2]
    if min(height, width) < MIN_SIDE_PX:
        return None

    inset_x = max(1, int(width * 0.05))
    inset_y = max(1, int(height * 0.05))
    rect_w = width - 2 * inset_x
    rect_h = height - 2 * inset_y
    if rect_w < 8 or rect_h < 8:
        return None

    mask = np.zeros((height, width), np.uint8)
    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    try:
        cv2.grabCut(
            image, mask, (inset_x, inset_y, rect_w, rect_h),
            bgd_model, fgd_model, 5, cv2.GC_INIT_WITH_RECT,
        )
    except cv2.error:
        return None

    fg_mask = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
    keep_ratio = float(fg_mask.mean())
    if keep_ratio < GRABCUT_MIN_KEEP or keep_ratio > GRABCUT_MAX_KEEP:
        return None
    return fg_mask


def flatten_motif(crop: np.ndarray, num_colours: int = CLEAN_COLOURS,
                  keep_full_rect: bool = False) -> np.ndarray:
    """Clean and flatten a cropped motif using only OpenCV (free, no AI call).

    When keep_full_rect is False (automatic AI crop), tries GrabCut to remove
    the background cleanly; if GrabCut keeps < 8% or > 93%, keeps the full
    rectangle as an all-over pattern. When keep_full_rect is True (user box),
    always keeps the full rectangle.
    """
    crop = _resize_for_clean(crop)
    fg_mask = None if keep_full_rect else _grabcut_mask(crop)

    # Smooth stone grain / fabric texture while preserving motif outlines.
    smoothed = cv2.bilateralFilter(crop, d=9, sigmaColor=60, sigmaSpace=60)

    # Quantize to a small palette of flat colours using k-means.
    pixels = np.float32(smoothed.reshape((-1, 3)))
    k = max(2, min(num_colours, len(pixels)))
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 15, 1.0)
    _, labels, centres = cv2.kmeans(
        pixels, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS
    )
    flat = np.uint8(np.clip(centres[labels.flatten()].reshape(smoothed.shape), 0, 255))

    if fg_mask is not None:
        bg_colour = _choose_background_colour(flat, flat[~fg_mask])
        out = flat.copy()
        out[~fg_mask] = bg_colour
        return out

    if keep_full_rect:
        return flat

    return unify_background(flat)


def unify_background(image: np.ndarray, tolerance: float = 48.0,
                     bg_colour: tuple[int, int, int] | None = None) -> np.ndarray:
    """Make border-connected background pixels one exact solid colour.

    No oval mask is used: only pixels close to the dominant border colour that
    touch the outer edges are unified into that exact BGR value.
    """
    result = image.copy()
    height, width = result.shape[:2]

    if bg_colour is None:
        bg = _choose_background_colour(result)
    else:
        bg = np.array(bg_colour, dtype=np.uint8)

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
