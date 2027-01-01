/**
 * The crop frame as the API wants it: [ymin, xmin, ymax, xmax], whole numbers from 0 to
 * 1000, whatever the size of the photo. The frame on screen is drawn from these same
 * numbers, so what is sent is what the customer sees.
 */
export type CropBox = [ymin: number, xmin: number, ymax: number, xmax: number];

/** Which edges a drag moves. All four together move the whole frame. */
export type Part = "all" | "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

export const FULL = 1000;
export const MIN_SIDE = 100; // 10% of the photo
export const MIDDLE: CropBox = [100, 100, 900, 900]; // the middle 80%

const between = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, Math.round(value)));

/** The frame after moving one part by this much. It stays in the photo and is never too small. */
export function dragBox(box: CropBox, part: Part, down: number, right: number): CropBox {
  const [top, left, bottom, rightEdge] = box;
  if (part === "all") {
    const y = between(top + down, 0, FULL - (bottom - top));
    const x = between(left + right, 0, FULL - (rightEdge - left));
    return [y, x, y + bottom - top, x + rightEdge - left];
  }
  const isTop = part === "topLeft" || part === "topRight";
  const isLeft = part === "topLeft" || part === "bottomLeft";
  return [
    isTop ? between(top + down, 0, bottom - MIN_SIDE) : top,
    isLeft ? between(left + right, 0, rightEdge - MIN_SIDE) : left,
    isTop ? bottom : between(bottom + down, top + MIN_SIDE, FULL),
    isLeft ? rightEdge : between(rightEdge + right, left + MIN_SIDE, FULL),
  ];
}

/** Where the frame starts: the box from the server, or the middle when there is no usable one. */
export function startBox(found: unknown): CropBox {
  if (!Array.isArray(found) || found.length !== 4 || !found.every(Number.isFinite)) return MIDDLE;
  const [top, left, bottom, right] = found.map((value) => between(value, 0, FULL));
  if (top >= bottom || left >= right) return MIDDLE;
  // A very small box grows around its middle, up to the smallest frame.
  const grow = (low: number, high: number) => {
    if (high - low >= MIN_SIDE) return [low, high];
    const start = between((low + high - MIN_SIDE) / 2, 0, FULL - MIN_SIDE);
    return [start, start + MIN_SIDE];
  };
  const [y1, y2] = grow(top, bottom);
  const [x1, x2] = grow(left, right);
  return [y1, x1, y2, x2];
}
