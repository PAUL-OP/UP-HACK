"use client";

import { storedValue } from "../voice/stored";

/** The artisan somebody wants a carpet from, while they upload a photo and design it. */
export type Chosen = { id: string; name: string };
const chosen = storedValue<Chosen>("kalasetu-chosen-artisan", (raw) => {
  try {
    const { id, name } = JSON.parse(raw);
    return typeof id === "string" && typeof name === "string" ? { id, name } : null;
  } catch {
    return null;
  }
});
export const useChosenArtisan = chosen.use;
export const chooseArtisan = (next: Chosen | null) => chosen.set(next, JSON.stringify(next));
