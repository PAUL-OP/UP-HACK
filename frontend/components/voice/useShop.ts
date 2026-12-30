"use client";

import { MAX_PHOTO_LETTERS, readProducts, readShop, type Product, type Shop } from "./shop";
import { storedValue } from "./stored";

// Kept in this browser only. Nobody else can see it.
const shop = storedValue<Shop>("kalasetu-artisan-shop", readShop);
const products = storedValue<Product[]>("kalasetu-artisan-products", readProducts);

/** undefined while the page starts, null when there is none. */
export const useShop = shop.use;
export const useProducts = products.use;

/** Both return false if the browser will forget it when the page closes. */
export const saveShop = (next: Shop | null) => shop.set(next, JSON.stringify(next));
export const saveProducts = (next: Product[]) => products.set(next, JSON.stringify(next));

/** Make a small JPEG. Drawing it again also removes the place and time hidden in a phone photo. */
export async function readPhoto(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  for (const [side, quality] of [[640, 0.75], [480, 0.6], [320, 0.5]]) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const pen = canvas.getContext("2d");
    if (!pen) break;
    pen.fillStyle = "white"; // a JPEG has no see-through parts
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", quality);
    if (photo.length <= MAX_PHOTO_LETTERS) return photo;
  }
  throw new Error("photo");
}
