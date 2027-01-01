// The service worker. app/sw.js/route.ts fills in the two words in capitals when the site is built.
//
// What is kept on the phone: the empty pages in SHELLS, and files that are the same for everybody
// (scripts, styles, fonts, icons, sample photos). These pages hold no personal data: every order,
// name, message and private photo comes from the backend or Supabase. Those are other addresses,
// and this worker never touches them. So nothing private is stored, and signing out leaves nothing.
//
// It also never queues or repeats anything a person sends.

const PAGES = "kalasetu-pages-__VERSION__"; // new with every version of the site
const FILES = "kalasetu-files"; // their names change when they change, so they stay
const SHELLS = __SHELLS__;
const OFFLINE = "/offline";
const MAX_FILES = 300;
const SLOW_MS = 8000;

const sameForAll = (url) =>
  /^\/(_next\/static|icons|samples)\//.test(url.pathname) ||
  (url.pathname === "/_next/image" && /^\/(?!\/)/.test(url.searchParams.get("url") ?? ""));

async function keepPage(path) {
  const reply = await fetch(path, { cache: "reload", credentials: "omit" });
  if (!reply.ok || reply.redirected) throw new Error(path);
  const html = await reply.clone().text();
  await (await caches.open(PAGES)).put(path, reply);
  // The page needs its scripts and styles too. They were loaded before this worker existed.
  const names = [...new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? [])];
  const files = await caches.open(FILES);
  await Promise.allSettled(names.map(async (name) => (await files.match(name)) || files.add(name)));
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    await keepPage(OFFLINE);
    for (const path of SHELLS) await keepPage(path).catch(() => {}); // one after another: a phone has other things to load
  })());
  // No skipWaiting: a new version waits until the person agrees, or every window is closed.
});

self.addEventListener("message", (event) => {
  if (event.data === "use-new-version") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("kalasetu-") && name !== PAGES && name !== FILES).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return; // the browser does it alone
  if (event.request.mode === "navigate") event.respondWith(page(event, url));
  else if (sameForAll(url)) event.respondWith(file(event));
});

/** The newest page from the internet. Without it the kept page, else the page that explains it. */
async function page(event, url) {
  const pages = await caches.open(PAGES);
  const kept = SHELLS.includes(url.pathname) || url.pathname === OFFLINE ? await pages.match(url.pathname) : undefined;
  const fresh = fetch(event.request);
  if (kept) fresh.catch(() => {}); // it may lose the race below
  try {
    const slow = new Promise((_, reject) => setTimeout(reject, SLOW_MS));
    return await (kept ? Promise.race([fresh, slow]) : fresh);
  } catch {
    return kept ?? Response.redirect(`${OFFLINE}?back=${encodeURIComponent(url.pathname + url.search)}`);
  }
}

async function file(event) {
  const files = await caches.open(FILES);
  const kept = await files.match(event.request);
  if (kept) return kept;
  const reply = await fetch(event.request);
  if (reply.ok && reply.type === "basic") {
    const copy = reply.clone();
    event.waitUntil((async () => {
      await files.put(event.request, copy);
      const names = await files.keys(); // oldest first
      await Promise.all(names.slice(0, Math.max(0, names.length - MAX_FILES)).map((name) => files.delete(name)));
    })().catch(() => {})); // the phone may be full
  }
  return reply;
}
