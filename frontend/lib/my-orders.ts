import { storedValue } from "@/components/voice/stored";

// The ids of the orders made in this browser, newest first. No login: another
// phone does not know them, and clearing the browser forgets them.

const MAX_ORDERS = 20;
const NONE: string[] = [];

function readIds(raw: string): string[] | null {
  const saved: unknown = JSON.parse(raw); // storedValue treats damaged text as nothing saved
  if (!Array.isArray(saved)) return null;
  return saved.filter((id): id is string => typeof id === "string" && id !== "").slice(0, MAX_ORDERS);
}

const saved = storedValue<string[]>("kalasetu-my-orders", readIds);

/** undefined while the page starts, then the ids (an empty list if there are none). */
export function useMyOrders(): string[] | undefined {
  const ids = saved.use();
  return ids === null ? NONE : ids;
}

export function rememberOrder(id: string) {
  let before: string[] = NONE;
  try {
    before = readIds(localStorage.getItem("kalasetu-my-orders") ?? "[]") ?? NONE;
  } catch {
    // Storage is blocked or damaged: start a new list.
  }
  const ids = [id, ...before.filter((other) => other !== id)].slice(0, MAX_ORDERS);
  saved.set(ids, JSON.stringify(ids));
}
