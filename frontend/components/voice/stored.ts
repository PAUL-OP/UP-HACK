"use client";

import { useSyncExternalStore } from "react";

/**
 * One value kept in this browser and shared by every screen, without a provider.
 * "read" turns the saved text into a value, or null if it cannot be used.
 */
export function storedValue<T>(key: string, read: (raw: string) => T | null) {
  let value: T | null = null;
  let loaded = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  function load() {
    loaded = true;
    try {
      const raw = localStorage.getItem(key);
      value = raw === null ? null : read(raw);
    } catch {
      value = null; // storage is blocked, or the text is damaged
    }
  }

  function get(): T | null {
    if (!loaded) load();
    return value;
  }

  // Another tab changed it (key), or cleared everything (null).
  function onOtherTab(event: StorageEvent) {
    if (event.key !== key && event.key !== null) return;
    load();
    notify();
  }

  function subscribe(listener: () => void) {
    if (listeners.size === 0) window.addEventListener("storage", onOtherTab);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) window.removeEventListener("storage", onOtherTab);
    };
  }

  return {
    /** null clears it. Returns false if it will be forgotten when the page closes. */
    set(next: T | null, raw: string): boolean {
      value = next;
      loaded = true;
      let saved = true;
      try {
        if (next === null) localStorage.removeItem(key);
        else localStorage.setItem(key, raw);
      } catch {
        saved = false;
      }
      notify();
      return saved;
    },
    /** undefined on the server and while the page starts, so both draw the same. */
    use: (): T | null | undefined => useSyncExternalStore(subscribe, get, () => undefined),
  };
}
