"use client";

import { useSyncExternalStore } from "react";

import { storedValue } from "../voice/stored";

// Is the internet there, can the app be installed, and is a new version ready?
// One small store for the whole site, filled by startApp().

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type State = { online: boolean; installed: boolean; canAsk: boolean; iphone: boolean; update: boolean };

const START: State = { online: true, installed: true, canAsk: false, iphone: false, update: false }; // nothing to show yet
let state = START;
let offer: InstallEvent | null = null;
let waiting: ServiceWorker | null = null;
let started = false;
const listeners = new Set<() => void>();

function set(part: Partial<State>) {
  state = { ...state, ...part };
  listeners.forEach((listener) => listener());
}

export const useApp = () => useSyncExternalStore(
  (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  () => state,
  () => START,
);

const runsAsApp = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iPhones and iPads have no install button a page could open, so only they get written steps. */
const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function startApp() {
  if (started) return;
  started = true;
  set({ online: navigator.onLine, installed: runsAsApp(), iphone: isIphone() });
  window.addEventListener("online", () => set({ online: true }));
  window.addEventListener("offline", () => set({ online: false }));
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // no surprise: we show our own small button
    offer = event as InstallEvent;
    set({ canAsk: true });
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    set({ canAsk: false, installed: true });
  });
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  // The page comes first. Keeping pages for later waits until it has loaded.
  const begin = () => setTimeout(() => register().catch(() => {}), 1500); // the site works without it
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin, { once: true });
}

async function register() {
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const ready = (worker: ServiceWorker | null) => {
    if (!worker || !navigator.serviceWorker.controller) return; // the very first one is not an update
    waiting = worker;
    set({ update: true });
  };
  ready(registration.waiting);
  registration.addEventListener("updatefound", () => {
    const worker = registration.installing;
    worker?.addEventListener("statechange", () => worker.state === "installed" && ready(worker));
  });
  // An installed app can stay open for days.
  let asked = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - asked < 3_600_000) return;
    asked = Date.now();
    registration.update().catch(() => {});
  });
}

/** Only after a tap. Only this window loads again, and only once; other windows keep what is typed in them. */
export function takeNewVersion() {
  if (!waiting) return;
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
  waiting.postMessage("use-new-version");
  waiting = null;
}

let pages = 0;
export const notePage = () => void pages++;
/** Is there an earlier page of ours to go back to? Not after opening a link or a QR code. */
export const cameFromHere = () => pages > 1;

export const updateLater = () => set({ update: false });

export async function askInstall() {
  const event = offer;
  if (!event) return;
  offer = null; // a browser lets us use it once
  set({ canAsk: false });
  await event.prompt();
  if ((await event.userChoice).outcome === "dismissed") hideInstallCard();
}

const QUIET_MS = 90 * 24 * 3600 * 1000;
const hidden = storedValue<number>("kalasetu-install-hidden", (raw) => (Date.now() - Number(raw) < QUIET_MS ? Number(raw) : null));
export const useInstallHidden = hidden.use;
export function hideInstallCard() {
  const now = Date.now();
  hidden.set(now, String(now));
}
