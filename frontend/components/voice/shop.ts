// The artisan's storefront and products. No React here, so it is easy to test.
// They are kept only in this browser. There is no public marketplace behind them.

// @ts-expect-error -- Node needs the ending ".ts" to run the unit tests; Next.js accepts it too
import { MAX_LETTERS, MAX_PRICE_INR, MIN_PRICE_INR, readTypedNumber } from "./quote.ts";

export const CRAFTS = ["knotted", "tufted", "durrie", "other"] as const;
export const MATERIALS = ["wool", "cotton", "silk", "mixed", "other"] as const;
export type Craft = (typeof CRAFTS)[number];
export type Material = (typeof MATERIALS)[number];

export type Shop = {
  craft: Craft;
  story: string;
  photo: string | null;
  custom: boolean;
  workshop: boolean;
  apprentice: boolean;
};

export type Product = {
  id: string;
  name: string;
  text: string;
  craft: Craft;
  material: Material;
  width_ft: number | null;
  length_ft: number | null;
  price_inr: number | null;
  custom: boolean;
  past: boolean; // earlier work, not for sale
  photo: string | null;
};

export const MAX_TEXT = 300;
export const MAX_FEET = 50;
export const MAX_PRODUCTS = 12; // a browser keeps about 5 MB for the whole site
export const MAX_PHOTO_LETTERS = 250_000;

/** Text about the work. Null if too long, or if it has something like a phone number. */
export function readNote(text: string, max = MAX_TEXT): string | null {
  const tidy = text.trim().replace(/\s+/g, " ");
  if ([...tidy].length > max || /(?:\p{Nd}[\s-]?){10}/u.test(tidy)) return null;
  return tidy;
}

export function readProductName(text: string): string | null {
  return readNote(text, MAX_LETTERS) || null;
}

/** An empty field is fine (null). Undefined means the number is wrong. */
export function readOptional(text: string, min: number, max: number): number | null | undefined {
  return text.trim() === "" ? null : (readTypedNumber(text, min, max) ?? undefined);
}
export const readPrice = (text: string) => readOptional(text, MIN_PRICE_INR, MAX_PRICE_INR);

/** Width and length belong together: both, or none. Undefined means wrong. */
export function readSize(width: string, length: string): [number | null, number | null] | undefined {
  const size = [readOptional(width, 1, MAX_FEET), readOptional(length, 1, MAX_FEET)];
  const [w, l] = size;
  if (w === undefined || l === undefined || (w === null) !== (l === null)) return undefined;
  return [w, l];
}

const isPhoto = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith("data:image/jpeg;base64,") && value.length <= MAX_PHOTO_LETTERS;
const oneOf = <T extends string>(values: readonly T[], value: unknown): T =>
  values.includes(value as T) ? (value as T) : values[values.length - 1];
const asNote = (value: unknown) => (typeof value === "string" ? (readNote(value) ?? "") : "");

/** A saved storefront. Damaged text counts as none. */
export function readShop(raw: string): Shop | null {
  try {
    const saved = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null || Array.isArray(saved)) return null;
    return {
      craft: oneOf(CRAFTS, saved.craft),
      story: asNote(saved.story),
      photo: isPhoto(saved.photo) ? saved.photo : null,
      custom: saved.custom === true,
      workshop: saved.workshop === true,
      apprentice: saved.apprentice === true,
    };
  } catch {
    return null;
  }
}

/** Saved products. A damaged one is left out, the others stay. */
export function readProducts(raw: string): Product[] | null {
  try {
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) return null;
    return saved.slice(0, MAX_PRODUCTS).flatMap((item): Product[] => {
      const name = typeof item?.name === "string" ? readProductName(item.name) : null;
      if (typeof item?.id !== "string" || name === null) return [];
      const size = readSize(String(item.width_ft ?? ""), String(item.length_ft ?? "")) ?? [null, null];
      return [{
        id: item.id,
        name,
        text: asNote(item.text),
        craft: oneOf(CRAFTS, item.craft),
        material: oneOf(MATERIALS, item.material),
        width_ft: size[0],
        length_ft: size[1],
        price_inr: readPrice(String(item.price_inr ?? "")) ?? null,
        custom: item.custom === true,
        past: item.past === true,
        photo: isPhoto(item.photo) ? item.photo : null,
      }];
    });
  } catch {
    return null;
  }
}
