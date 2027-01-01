// Calls to /api/market. The sentences for every error code are in messages/*.json.
import type { Order as DemoOrder } from "../voice/artisanApi";
import type { Profile as QuoteProfile } from "../voice/quote";
import { signedOut, token } from "./account";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

export type Craft = "knotted" | "tufted" | "durrie" | "other";
export type Material = "wool" | "cotton" | "silk" | "mixed" | "other";
export type Profile = { id: string; role: "customer" | "artisan"; name: string; city: string };

export type Shop = {
  id: string; name: string; place: string; district: string; experience_years: number | null; craft: Craft;
  story: string; skills: string; photo_id: string | null;
  custom: boolean; workshop: boolean; apprentice: boolean; published: boolean;
};
export type ShopCard = Shop & { rating: number | null; reviews: number; preview_id: string | null; has_workshops: boolean };

export type ProductValues = {
  name: string; description: string; craft: Craft; material: Material; width_ft: number | null; length_ft: number | null;
  kind: "ready" | "made_to_order" | "past_work"; price_inr: number | null; completion_days: number | null; stock: number | null;
  custom: boolean; featured: boolean; status: "draft" | "published" | "archived";
};
export type Product = ProductValues & {
  id: string; artisan_id: string; artisan_name: string; place: string; district: string; image_ids: string[]; updated_at: string;
};

export type WorkshopValues = {
  kind: "visit" | "demo" | "course" | "apprenticeship"; title: string; description: string; craft: Craft; place: string;
  starts_on: string; ends_on: string; duration: string; capacity: number; fee_inr: number; requirements: string;
  status: "draft" | "published" | "closed";
};
export type Workshop = WorkshopValues & {
  id: string; artisan_id: string; artisan_name: string; district: string; places_left: number; updated_at: string;
};
export type Review = { id: string; customer_name: string; rating: number; body: string; created_at: string };
export type Booking = {
  id: string; workshop_id: string; customer: { name: string; city: string }; seats: number; note: string;
  status: "requested" | "accepted" | "declined" | "cancelled";
  workshop: Pick<Workshop, "title" | "kind" | "place" | "starts_on" | "ends_on" | "artisan_id"> | null;
};

export type Status = DemoOrder["status"];
export type OrderRow = Omit<DemoOrder, "quote"> & {
  quote: { price_inr: number; days: number; version: number; artisan?: QuoteProfile | null } | null;
  artisan_id: string; product_id: string | null; quantity: number; note: string; reorder_of: string | null; due_on: string | null;
  product: { name: string; kind: ProductValues["kind"]; price_inr: number; craft: Craft; material: Material; width_ft: number | null; length_ft: number | null; image_id: string | null } | null;
  shop: { name: string; place: string; district: string; published: boolean } | null;
};
export type MarketOrder = OrderRow & {
  quotes: { version: number; price_inr: number; days: number; reason: string; created_at: string }[];
  messages: { id: number; kind: "text" | "change"; body: string; price_inr: number | null; days: number | null; created_at: string; from_artisan: boolean }[];
  events: { id: number; status: Status; note: string; photo_id: string | null; created_at: string }[];
  review: { rating: number; body: string; can_change: boolean } | null;
};
export type Passport = Pick<OrderRow, "id" | "status" | "chart" | "product" | "quantity"> & {
  accepted_at: string; artisan: { name: string; place: string; district: string; experience_years: number };
};
export type Page<T> = { items: T[]; more: boolean };

export class MarketError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
export const codeOf = (error: unknown) => (error instanceof MarketError ? error.code : "unavailable");

async function send(path: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  if (!navigator.onLine) throw new MarketError("offline"); // so we can say for sure that nothing was sent
  const access = await token();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let reply: Response;
  try {
    reply = await fetch(`${API_URL}/api/market${path}`, {
      cache: "no-store",
      ...init,
      headers: { ...init.headers, ...(access && { Authorization: `Bearer ${access}` }) },
      signal: controller.signal,
    });
  } catch {
    throw new MarketError("unavailable");
  } finally {
    clearTimeout(timer);
  }
  if (reply.ok) return reply;
  const detail = await reply.json().then((body) => body.detail, () => null);
  const code = typeof detail === "string" ? detail : reply.status === 422 ? "invalid" : "unavailable";
  if (code === "signed_out" && access) signedOut(); // the login has ended somewhere else
  throw new MarketError(code);
}

export async function get<T>(path: string): Promise<T> {
  return (await send(path, {}, 20_000)).json();
}

export async function change<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  const reply = await send(path, {
    method, ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  }, 20_000);
  return reply.status === 204 ? (undefined as T) : reply.json();
}

/** photo is the small JPEG made by readPhoto(). */
export async function uploadPicture(photo: string, productId?: string): Promise<string> {
  const form = new FormData();
  form.append("image", await (await fetch(photo)).blob(), "photo.jpg");
  if (productId) form.append("product_id", productId);
  return (await (await send("/images", { method: "POST", body: form }, 60_000)).json()).id;
}

const pictureSize = (small: boolean) => (small ? "?size=card" : "");
export const pictureUrl = (id: string, small = false) => `${API_URL}/api/market/images/${id}${pictureSize(small)}`;
export const loadPicture = async (id: string, small = false) => (await send(`/images/${id}${pictureSize(small)}`, {}, 20_000)).blob();

/** "?a=1&b=2" without the empty ones. */
export function queryText(values: Record<string, string | number | boolean | null | undefined>): string {
  const used = Object.entries(values).filter(([, value]) => value !== "" && value !== null && value !== undefined && value !== false);
  return used.length ? "?" + new URLSearchParams(used.map(([key, value]) => [key, String(value)])) : "";
}

/** One key per form, so that a second tap or a lost reply cannot order twice. */
export function newKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(16)); // randomUUID is missing on plain http
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const hex = Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

const SHOP_FIELDS = ["name", "place", "district", "experience_years", "craft", "story", "skills", "photo_id", "custom", "workshop", "apprentice", "published"] as const;
export function saveShop(shop: Shop): Promise<Shop> {
  return change("PUT", "/shop", Object.fromEntries(SHOP_FIELDS.map((field) => [field, shop[field]])));
}
