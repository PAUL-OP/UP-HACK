// Small helpers for the quote. No React here, so they are easy to test.

export type Draft = { price: number | null; days: number | null };

// Keep these the same as in backend/app/voice/meaning.py
export const MIN_PRICE_INR = 100; // "15" is probably 15 thousand
export const MAX_PRICE_INR = 10_000_000;
export const MAX_DAYS = 730;

export const EMPTY_DRAFT: Draft = { price: null, days: null };

export type Ask = "both" | "price" | "days";

/** What do we still need from the artisan? */
export function whatToAsk(known: Draft): Ask {
  if (known.price !== null && known.days === null) return "days";
  if (known.days !== null && known.price === null) return "price";
  return "both";
}

/**
 * Add what was just heard to what we already know: "पंद्रह हज़ार", then "बीस दिन".
 * When we asked for one thing, only that one can change, so an answer can never
 * overwrite the wrong number. If nothing was learned, "known" comes back as it is.
 */
export function mergeDraft(known: Draft, heard: Draft): Draft {
  const ask = whatToAsk(known);
  if (ask !== "both") return heard[ask] === null ? known : { ...known, [ask]: heard[ask] };
  if (heard.price === null && heard.days === null) return known;
  return {
    price: heard.price ?? known.price,
    days: heard.days ?? known.days,
  };
}

type Reply = { id: string; status: string; quote: { price_inr: number; days: number } | null };

/** Does the server's reply show this quote on this order? Only then do we say "sent". */
export function isConfirmed(reply: Reply | null, id: string, price: number, days: number): boolean {
  return (
    reply?.id === id && reply.status === "quoted" && reply.quote?.price_inr === price && reply.quote.days === days
  );
}

/** Read a typed whole number. Accepts "15,000", "₹15000" and "१५०००". Else null. */
export function readTypedNumber(text: string, min: number, max: number): number | null {
  const digits = text
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[\s,₹]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return value >= min && value <= max ? value : null;
}

/** 150000 -> "1,50,000" */
export function formatNumber(value: number): string {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 1 });
}

/** Put values into a message: fill("{days} दिन", {days: 20}) -> "20 दिन" */
export function fill(message: string, values: Record<string, string | number> = {}): string {
  return message.replace(/\{(\w+)\}/g, (whole, name) =>
    name in values ? String(values[name]) : whole,
  );
}
