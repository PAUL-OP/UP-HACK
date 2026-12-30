// Small helpers for the quote and the profile. No React here, so they are easy to test.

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

// ---------- the artisan's own details ----------

/** The names match Artisan in AGENTS.md, so a profile can be sent as it is. */
export type Profile = { name: string; place: string; experience_years: number };

// Keep these the same as ArtisanInfo in backend/app/schemas.py
export const MAX_LETTERS = 80;
export const MAX_YEARS = 80;

/** A name or a place, tidied. Null if empty, too long, or with digits (no phone or house numbers). */
export function readText(text: string): string | null {
  const tidy = text.trim().replace(/\s+/g, " ");
  return tidy && [...tidy].length <= MAX_LETTERS && !/\p{Nd}/u.test(tidy) ? tidy : null;
}

/** Whole years from 0 to 80. Accepts "१५". */
export function readYears(text: string): number | null {
  return readTypedNumber(text, 0, MAX_YEARS);
}

/** A saved profile. Anything damaged counts as no profile. */
export function readProfile(raw: string): Profile | null {
  try {
    const saved = JSON.parse(raw);
    const name = readText(saved.name);
    const place = readText(saved.place);
    const years = saved.experience_years;
    if (name === null || place === null || !Number.isInteger(years) || years < 0 || years > MAX_YEARS) return null;
    return { name, place, experience_years: years };
  } catch {
    return null;
  }
}
