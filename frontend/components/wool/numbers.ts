// Typed amounts and money for the wool pages. Whole grams and whole paise, never fractions.
// No React here, so it is easy to test.

/** Read "2.5", "२.५" or "1,250.75" as a whole number of the smallest unit: 3 places for
 * kilos (grams), 2 for rupees (paise). Anything unclear gives null, never a guess. */
export function readAmount(text: string, places: number, min: number, max: number): number | null {
  const clean = text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)).replace(/[\s₹]/g, "");
  const match = /^(\d{1,3}(?:,\d{2,3})*,\d{3}|\d*)(?:\.(\d*))?$/.exec(clean);
  if (!match || !/\d/.test(clean)) return null;
  const rest = (match[2] ?? "").replace(/0+$/, "");
  if (rest.length > places) return null;
  const value = Number(match[1].replace(/,/g, "") + rest.padEnd(places, "0"));
  return value >= min && value <= max ? value : null;
}

/** A whole number of the smallest unit as plain text for a field: 2500 grams -> "2.5" */
export const toField = (value: number, places: number) => String(value / 10 ** places);

export const showKg = (grams: number) => (grams / 1000).toLocaleString("en-IN", { maximumFractionDigits: 3 });
/** Always with paise, so that the rows visibly add up to the total. */
export const showMoney = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const MAX_GRAMS = 1_000_000;
/** The - and + buttons. Something unreadable counts as nothing. */
export function stepKg(text: string, grams: number): string {
  const now = readAmount(text, 3, 0, MAX_GRAMS) ?? 0;
  return toField(Math.min(MAX_GRAMS, Math.max(0, now + grams)), 3);
}

export const PARTS = ["A", "B", "C", "D", "E", "F"];
export type Item = { material: "wool" | "cotton"; colour: string; part: number };
export const keyOf = (item: Item) => `${item.material}|${item.colour}|${item.part}`;
/** "Maroon", and "Maroon B" when a colour was split into different shades. */
export function partName(item: Item, all: Item[]): string {
  const split = item.part > 0 || all.some((other) => other.material === item.material && other.colour === item.colour && other.part !== item.part);
  return split ? ` ${PARTS[item.part]}` : "";
}

/** "गहरा भूरा" -> "dark brown", so that it is the same colour as in the knot charts. */
export function englishColour(name: string, hindiWords: Record<string, string>): string {
  const english = new Map(Object.entries(hindiWords).map(([en, hi]) => [hi, en]));
  return name.trim().split(/\s+/).map((word) => english.get(word) ?? word).join(" ");
}
