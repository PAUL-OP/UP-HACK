"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

// What somebody is writing, kept until the window is closed. So a reload, a new version or a lost
// connection does not delete it. Nothing is sent from here, and signing out deletes all of it.

const START = "kalasetu-draft:";

/** Like useState. null (or the empty value) means: nothing to keep. Only for screens that start in the browser. */
export function useDraft<T>(name: string, empty: T): [T, Dispatch<SetStateAction<T>>] {
  const key = START + name;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw === null ? empty : (JSON.parse(raw) as T);
    } catch {
      return empty;
    }
  });
  const raw = value === null || value === empty || value === "" ? null : JSON.stringify(value);
  useEffect(() => {
    try {
      if (raw === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, raw);
    } catch {
      // No room, or storage is blocked: it is still on the screen.
    }
  }, [key, raw]);
  return [value, setValue];
}

export function forgetDrafts() {
  try {
    Object.keys(sessionStorage).filter((key) => key.startsWith(START)).forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Storage is blocked, so nothing was kept.
  }
}
