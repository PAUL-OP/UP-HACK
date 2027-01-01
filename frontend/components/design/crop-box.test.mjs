// Run from the frontend folder: node --test components/design/crop-box.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { MIDDLE, MIN_SIDE, dragBox, startBox } from "./crop-box.ts";

const PARTS = ["all", "topLeft", "topRight", "bottomLeft", "bottomRight"];

test("the frame starts at the server's box, or in the middle", () => {
  assert.deepEqual(startBox([200, 300, 700, 800]), [200, 300, 700, 800]);
  for (const none of [undefined, null, [], [1, 2, 3], ["a", 0, 1, 2], [0, 0, NaN, 9], [500, 0, 400, 900], [5, 5, 5, 5]]) {
    assert.deepEqual(startBox(none), MIDDLE);
  }
  assert.deepEqual(startBox([-50, 10.4, 1200, 999.6]), [0, 10, 1000, 1000]);
});

test("a tiny box from the server grows to the smallest frame, inside the photo", () => {
  assert.deepEqual(startBox([500, 500, 520, 520]), [460, 460, 560, 560]);
  assert.deepEqual(startBox([0, 990, 10, 1000]), [0, 900, 100, 1000]);
});

test("moving keeps the size and stops at the edges", () => {
  assert.deepEqual(dragBox([100, 200, 400, 600], "all", 50, -30), [150, 170, 450, 570]);
  assert.deepEqual(dragBox([100, 200, 400, 600], "all", -999, 999), [0, 600, 300, 1000]);
});

test("a corner moves only its own two edges", () => {
  const box = [200, 200, 800, 800];
  assert.deepEqual(dragBox(box, "topLeft", 10, 20), [210, 220, 800, 800]);
  assert.deepEqual(dragBox(box, "topRight", 10, 20), [210, 200, 800, 820]);
  assert.deepEqual(dragBox(box, "bottomLeft", 10, 20), [200, 220, 810, 800]);
  assert.deepEqual(dragBox(box, "bottomRight", 10, 20), [200, 200, 810, 820]);
});

test("any drag gives whole numbers, a frame inside the photo, and at least 10% of each side", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let box = MIDDLE;
  for (let i = 0; i < 5000; i++) {
    box = dragBox(box, PARTS[i % 5], (random() - 0.5) * 1500, (random() - 0.5) * 1500);
    const [top, left, bottom, right] = box;
    assert.ok(box.every((v) => Number.isInteger(v) && v >= 0 && v <= 1000), String(box));
    assert.ok(bottom - top >= MIN_SIDE && right - left >= MIN_SIDE, String(box));
  }
});
