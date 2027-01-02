// Every backend call the artisan screens make. Shapes match AGENTS.md section 5.
// With NEXT_PUBLIC_USE_MOCKS=true nothing is sent and sample orders are used.

import { isConfirmed, type Ask, type Draft, type Profile } from "./quote";
import { messageIn, type Language } from "./language";
import { accountReady, isArtisan } from "../market/account";
import { change, codeOf, get, type MarketOrder, type Page } from "../market/api";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

const MAX_ORDERS = 2000;
const ORDER_TIMEOUT_MS = 15_000;
const SPEAK_TIMEOUT_MS = 16_000; // backend gives up at 15 s
const LISTEN_TIMEOUT_MS = 30_000; // backend gives up at 25 s

export type Chart = {
  chart_id: string;
  preview_url: string;
  chart_url: string;
  width_ft?: number; // not in older charts
  length_ft?: number;
  grid_width: number;
  grid_height: number;
  total_knots: number;
  colours: { hex: string; name: string; knots: number; percent: number; wool_kg: number }[];
  wool_kg_per_sqm: number;
  is_estimate: boolean;
};

export type Order = {
  id: string;
  chart_id: string;
  chart: Chart | null;
  budget_inr: number;
  deadline_days: number;
  customer?: { name: string; city: string } | null; // not in older orders
  // Orders of the open demo only have the first three.
  status: "requested" | "quoted" | "accepted" | "materials" | "weaving" | "finishing" | "ready" | "completed" | "cancelled" | "declined";
  quote: { price_inr: number; days: number; artisan?: Profile | null } | null;
  created_at: string;
};

export type ApiProblem = "network" | "notFound" | "rejected" | "stale";

export class ApiError extends Error {
  constructor(public problem: ApiProblem) {
    super(problem);
  }
}

/** Backend image paths look like /api/motif/<id>/image. */
export function imageUrl(path: string): string {
  return path.startsWith("/") ? API_URL + path : path;
}

/** Fetch and read the reply, giving up after the timeout. */
async function call<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number,
  read: (response: Response) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(API_URL + path, {
      cache: "no-store",
      ...init,
      signal: controller.signal,
    });
    if (response.status === 404) throw new ApiError("notFound");
    if (response.status >= 400 && response.status < 500) throw new ApiError("rejected");
    if (!response.ok) throw new ApiError("network");
    return await read(response);
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError("network");
  } finally {
    clearTimeout(timer);
  }
}

const asJson = (response: Response) => response.json();

function postJson(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

/** A signed-in artisan works with their own orders, everybody else with the open demo. */
async function own<T>(ask: () => Promise<T>): Promise<T | null> {
  const who = await accountReady();
  if (who.state === "problem") throw new ApiError("network"); // do not show demo orders as theirs
  if (!isArtisan(who)) return null;
  try {
    return await ask();
  } catch (error) {
    const code = codeOf(error);
    if (code === "stale_quote") throw new ApiError("stale");
    if (code.endsWith("not_found")) throw new ApiError("notFound");
    throw new ApiError(code === "wrong_status" || code === "invalid" ? "rejected" : "network");
  }
}

export const isMarketOrder = (order: Order): order is MarketOrder => "events" in order;

export async function listOrders(): Promise<Order[]> {
  if (USE_MOCKS) return sampleOrders.map((order) => ({ ...order }));
  const mine = await own(async () => {
    const all: MarketOrder[] = [];
    for (let offset = 0; offset < MAX_ORDERS; offset += 100) { // the server gives 100 at a time, and the counts need them all
      const page = await get<Page<MarketOrder>>(`/orders?offset=${offset}`);
      all.push(...page.items.filter((order) => !all.some((known) => known.id === order.id))); // a new order moves the others
      if (!page.more) break;
    }
    return all;
  });
  if (mine) return mine;
  return call<Order[]>("/api/orders", {}, ORDER_TIMEOUT_MS, asJson);
}

export async function getOrder(id: string): Promise<Order> {
  if (USE_MOCKS) return { ...findSample(id) };
  const mine = await own(() => get<MarketOrder>(`/orders/${encodeURIComponent(id)}`));
  if (mine) return mine;
  return call<Order>(`/api/orders/${encodeURIComponent(id)}`, {}, ORDER_TIMEOUT_MS, asJson);
}

/** Resolves only when the server confirms this quote on this order. */
export async function sendQuote(order: Order, price: number, days: number, artisan: Profile, reason = ""): Promise<Order> {
  const id = order.id;
  if (isMarketOrder(order)) {
    // The server refuses it if another quote was sent since this screen was opened.
    const body = { price_inr: price, days, reason, seen_version: order.quote?.version ?? 0 };
    const reply = await own(() => change<MarketOrder>("POST", `/orders/${encodeURIComponent(id)}/quote`, body));
    if (!isConfirmed(reply, id, price, days)) throw new ApiError("network");
    return reply as Order;
  }
  const quote = { price_inr: price, days, artisan };
  if (USE_MOCKS) {
    const sample = findSample(id);
    if (sample.status === "accepted") throw new ApiError("rejected");
    return { ...Object.assign(sample, { status: "quoted", quote }) };
  }
  const reply = await call<Order>(
    `/api/orders/${encodeURIComponent(id)}/quote`, postJson(quote), ORDER_TIMEOUT_MS, asJson,
  );
  if (!isConfirmed(reply, id, price, days)) throw new ApiError("network");
  return reply;
}

/** Hindi or English speech as an audio file. */
export function speakText(text: string, language: Language): Promise<Blob> {
  return call("/api/voice/speak", postJson({ text, language }), SPEAK_TIMEOUT_MS, (r) => r.blob());
}

/**
 * Send a recording, get back what was said and the numbers found in it.
 * "ask" tells the backend what the screen asked, so a plain "बीस" can mean days.
 */
export async function sendRecording(
  audio: Blob,
  ask: Ask,
  language: Language,
): Promise<Draft & { transcript: string }> {
  if (USE_MOCKS) return { transcript: messageIn(language, "sampleTranscript"), price: 15000, days: 20 };
  const form = new FormData();
  form.append("audio", audio, "quote");
  if (ask !== "both") form.append("asked_for", ask);
  const reply = await call<{ transcript: string; price_inr: number | null; days: number | null }>(
    "/api/voice/quote", { method: "POST", body: form }, LISTEN_TIMEOUT_MS, asJson,
  );
  return { transcript: reply.transcript, price: reply.price_inr, days: reply.days };
}

export type ProfileQuestion = "name" | "place" | "years";

/** One spoken answer for the profile, or a longer story. "text" is null when it was not clear. */
export async function sendAnswer(
  audio: Blob,
  ask: ProfileQuestion | "story",
  language: Language,
): Promise<{ transcript: string; text: string | null }> {
  if (USE_MOCKS) {
    const text = { name: messageIn(language, "sampleName"), place: messageIn(language, "samplePlace"), years: "15", story: messageIn(language, "sampleStory") }[ask];
    return { transcript: text, text };
  }
  const form = new FormData();
  form.append("audio", audio, "answer");
  form.append("asked_for", ask);
  form.append("language", language);
  return call("/api/voice/answer", { method: "POST", body: form }, LISTEN_TIMEOUT_MS, asJson);
}

// ---------- Sample data, only for NEXT_PUBLIC_USE_MOCKS=true ----------
// Every id starts with "sample" and the screens show a "नमूना" banner.

const sampleOrders: Order[] = [
  {
    id: "sample-1",
    chart_id: "sample-chart",
    chart: {
      chart_id: "sample-chart",
      preview_url: "",
      chart_url: "",
      width_ft: 5,
      length_ft: 7,
      grid_width: 480,
      grid_height: 672,
      total_knots: 322560,
      colours: [
        { hex: "#8b1e2d", name: "red", knots: 193536, percent: 60, wool_kg: 7.8 },
        { hex: "#f1e4c8", name: "cream", knots: 96768, percent: 30, wool_kg: 3.9 },
        { hex: "#1f3a5f", name: "blue", knots: 32256, percent: 10, wool_kg: 1.3 },
      ],
      wool_kg_per_sqm: 4,
      is_estimate: true,
    },
    budget_inr: 18000,
    deadline_days: 30,
    customer: { name: messageIn("hi", "sampleCustomer"), city: messageIn("hi", "sampleCity") },
    status: "requested",
    quote: null,
    created_at: "2026-12-30T04:30:00Z",
  },
  {
    id: "sample-2",
    chart_id: "sample-chart-2",
    chart: null,
    budget_inr: 25000,
    deadline_days: 45,
    status: "quoted",
    quote: { price_inr: 24000, days: 40 },
    created_at: "2026-12-29T09:00:00Z",
  },
  {
    id: "sample-3",
    chart_id: "sample-chart-3",
    chart: null,
    budget_inr: 12000,
    deadline_days: 25,
    status: "accepted",
    quote: { price_inr: 12000, days: 25 },
    created_at: "2026-12-28T09:00:00Z",
  },
];

function findSample(id: string): Order {
  const order = sampleOrders.find((o) => o.id === id);
  if (!order) throw new ApiError("notFound");
  return order;
}
