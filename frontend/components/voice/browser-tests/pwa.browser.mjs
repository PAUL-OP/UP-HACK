// The installable app in real Chrome: install, offline, privacy of what is kept, updates, menus,
// layouts, and the bugs fixed together with it. Started by "run.mjs --pwa" with the sample data of demo.mjs.
// Chrome on a computer with the size of a phone is NOT a real phone. That has to be tried by hand.

import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer, request as ask } from "node:http";

import { chromium } from "playwright-core";

const offset = Number(process.env.PORT_OFFSET || 0);
const API = `http://localhost:${8123 + offset}`;
const APP = `http://localhost:${3123 + offset}`;
const seeded = JSON.parse(process.env.SEED);
const only = process.env.ONLY;
mkdirSync("screenshots/pwa", { recursive: true });
const words = { hi: JSON.parse(readFileSync("messages/hi.json", "utf8")), en: JSON.parse(readFileSync("messages/en.json", "utf8")) };
const PHONE = { width: 390, height: 800 };
const LAPTOP = { width: 1280, height: 800 };

const args = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"];
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args });
const problems = [];

async function person(language = "en", { size = PHONE, as, ...more } = {}) {
  const context = await browser.newContext({ viewport: size, isMobile: size.width < 1024, hasTouch: size.width < 1024, ...more });
  await context.addInitScript((l) => localStorage.getItem("kalasetu-language") ?? localStorage.setItem("kalasetu-language", l), language);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (error) => problems.push(`${page.url()}: ${error}`));
  const t = (section, key) => words[language][section][key];
  const button = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
  const see = (text) => page.getByText(text).filter({ visible: true }).first().waitFor();
  const go = (path) => page.goto(APP + path);
  const p = { context, page, t, button, see, go };
  if (as) {
    await go("/account");
    await page.fill("[name=email]", as);
    await page.fill("[name=password]", seeded.password);
    await button(t("market", "signIn")).click();
    if (as === seeded.customer) await see(t("market", "signOut"));
    else await page.getByRole("button", { name: t("market", "signIn"), exact: true }).waitFor({ state: "detached" });
  }
  return p;
}
/** Waits until the service worker runs this page and has kept its pages. */
const ready = (p) => p.page.evaluate(async () => {
  await navigator.serviceWorker.ready;
  while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50));
});
/** Everything the worker has kept: addresses, and the text of the pages. */
const kept = (p) => p.page.evaluate(async () => {
  const all = [];
  for (const name of await caches.keys()) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      const url = new URL(request.url);
      const reply = await cache.match(request);
      const html = /html/.test(reply.headers.get("content-type") ?? "");
      all.push({ cache: name, url: request.url.replace(location.origin, ""), path: url.pathname, text: html ? await reply.text() : "" });
    }
  }
  return all;
});
const standalone = async (p) => {
  await p.context.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => (/display-mode: standalone/.test(query) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real(query));
  });
};

let passed = 0;
let failed = 0;
async function test(name, body) {
  if (only && !name.includes(only)) return;
  const start = Date.now();
  try {
    await body();
    passed++;
    console.log("ok   ", name, `(${Math.round((Date.now() - start) / 1000)} s)`);
  } catch (error) {
    failed++;
    console.log("FAIL ", name, "\n     ", String(error.stack).slice(0, 2500));
  }
}

const install = [
  () => test("manifest and icons: complete, and Chrome finds nothing against installing", async () => {
    const manifest = await fetch(`${APP}/manifest.webmanifest`).then((r) => r.json());
    for (const [key, value] of Object.entries({ id: "/", start_url: "/", scope: "/", display: "standalone", short_name: "KALASetu", theme_color: "#1C1F4A" })) assert.equal(manifest[key], value);
    assert.ok(manifest.name && manifest.description && manifest.background_color);
    for (const purpose of ["any", "maskable"]) for (const size of ["192x192", "512x512"]) assert.ok(manifest.icons.some((i) => i.purpose === purpose && i.sizes === size));
    for (const icon of manifest.icons) {
      const png = Buffer.from(await fetch(APP + icon.src).then((r) => r.arrayBuffer()));
      assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, icon.src);
    }
    for (const { url } of manifest.shortcuts) assert.equal((await fetch(APP + url)).status, 200, url);
    const worker = await fetch(`${APP}/sw.js`);
    assert.match(worker.headers.get("content-type"), /javascript/);
    assert.match(worker.headers.get("cache-control"), /no-cache/);
    assert.ok(!/__VERSION__|__SHELLS__/.test(await worker.text()));
    const p = await person();
    await p.go("/");
    await ready(p);
    const chrome = await p.context.newCDPSession(p.page);
    const { installabilityErrors } = await chrome.send("Page.getInstallabilityErrors");
    // A private window can never install. That is this test's window, not the site.
    assert.deepEqual(installabilityErrors.map((e) => e.errorId).filter((id) => id !== "in-incognito"), []);
    await p.context.close();
  }),
  () => test("install: a quiet card, remembered 'not now', hidden in the app, right steps on an iPhone", async () => {
    const offer = (p) => p.page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      event.prompt = async () => { window.asked = (window.asked ?? 0) + 1; };
      event.userChoice = Promise.resolve({ outcome: "accepted" });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
    const p = await person();
    await p.go("/artisan");
    await p.page.waitForLoadState("networkidle");
    const card = p.page.getByRole("region", { name: p.t("pwa", "install") });
    assert.equal(await card.count(), 0); // nothing to install: nothing to show
    assert.equal(await offer(p), true);
    await card.waitFor();
    await card.getByRole("button", { name: p.t("pwa", "notNow") }).click();
    assert.equal(await card.count(), 0);
    await p.page.reload();
    await p.page.waitForLoadState("networkidle");
    await offer(p);
    await p.button(p.t("pwa", "install")).click(); // still in the footer for who looks for it
    assert.equal(await p.page.evaluate(() => window.asked), 1);
    assert.equal(await card.count(), 0);
    await p.context.close();

    const iphone = await person("en", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" });
    await iphone.go("/artisan");
    await iphone.see(iphone.t("pwa", "iphone2"));
    await iphone.context.close();

    const app = await person();
    await standalone(app);
    await app.go("/artisan");
    await app.page.waitForLoadState("networkidle");
    await offer(app);
    assert.equal(await app.page.getByRole("button", { name: app.t("pwa", "install") }).count(), 0);
    await app.context.close();
  }),
  () => test("offline: kept pages open, others explain it and come back later", async () => {
    const p = await person();
    await p.go("/");
    await ready(p);
    await p.context.setOffline(true);
    await p.see(p.t("pwa", "offlineNote"));
    for (const [path, text] of [["/market", p.t("market", "marketTitle")], ["/create", ""], ["/artisan", p.t("artisan", "listTitle")], ["/orders", ""]]) {
      await p.go(path);
      assert.equal(new URL(p.page.url()).pathname, path);
      if (text) await p.see(text);
    }
    await p.go(`/market/products/${seeded.products[0]}`);
    await p.see(p.t("pwa", "offlineTitle"));
    await p.page.screenshot({ path: "screenshots/pwa/offline-en.png" });
    await p.context.setOffline(false);
    await p.see(p.t("pwa", "onlineTitle"));
    await p.button(p.t("pwa", "tryAgain")).click();
    await p.see("ताज जाली कालीन (नमूना)");
    for (const bad of ["https://example.com/", "//example.com", "/offline"]) { // never to another site
      await p.go(`/offline?back=${encodeURIComponent(bad)}`);
      await p.button(p.t("pwa", "tryAgain")).click();
      await p.page.waitForURL(`${APP}/`);
    }
    await p.context.close();
  }),
  () => test("nothing private is kept, and nothing is left after signing out", async () => {
    const p = await person("en", { as: seeded.customer });
    await ready(p);
    const order = `/account/orders/${seeded.orders.making}`;
    for (const path of [order, "/orders", `/market/artisans/${seeded.artisanId}`, `/market/passport/${seeded.orders.done}`, "/account/reset", "/account"]) {
      await p.go(path);
      await p.page.waitForLoadState("networkidle").catch(() => {});
    }
    const all = await kept(p);
    const pages = ["/", "/create", "/orders", "/artisan", "/artisan/orders", "/artisan/more", "/artisan/opportunities", "/market", "/account", "/offline"];
    assert.deepEqual(all.filter((e) => e.cache !== "kalasetu-files").map((e) => e.url).sort(), pages.sort());
    for (const e of all.filter((one) => one.cache === "kalasetu-files")) assert.match(e.url, /^\/(_next\/static|icons|samples)\/|^\/_next\/image\?url=%2F(?!%2F)/);
    const secret = new RegExp(["Asha", seeded.customer, "access_token", "19,?000", ...Object.values(seeded.orders)].join("|"));
    for (const e of all) assert.ok(!secret.test(e.text) && !secret.test(e.url), `private text kept in ${e.url}`);

    await p.go(order);
    await p.page.fill("[name=message]", "a secret draft");
    await p.go("/account");
    await p.button(p.t("market", "signOut")).click();
    await p.button(p.t("market", "newHere")).waitFor();
    const left = await p.page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }));
    assert.ok(!/secret draft|access_token|Asha/.test(left), left);
    await p.context.setOffline(true);
    await p.page.goBack();
    await p.page.waitForTimeout(800);
    assert.ok(!/Asha|19,000|little cheaper/.test(await p.page.innerText("body")));
    await p.context.close();
  }),
  () => test("offline: a message, an order and a price are not sent, not queued, and stay on screen", async () => {
    const p = await person("en", { as: seeded.customer });
    const sent = [];
    p.page.on("request", (r) => !/GET|OPTIONS/.test(r.method()) && r.url().startsWith(API) && sent.push(r.url()));
    await p.go(`/account/orders/${seeded.orders.fresh}`);
    await p.page.fill("[name=message]", "written in a tunnel");
    await p.context.setOffline(true);
    await p.button(p.t("market", "sendMessage")).click();
    await p.see(p.t("market", "errOffline"));
    assert.equal(await p.page.inputValue("[name=message]"), "written in a tunnel");
    await p.context.setOffline(false);
    await p.page.waitForTimeout(1500);
    assert.deepEqual(sent, []); // the person decides, not the app
    await p.page.reload();
    await p.page.waitForFunction(() => document.querySelector("[name=message]")?.value === "written in a tunnel");
    await p.button(p.t("market", "sendMessage")).click();
    await p.page.waitForFunction(() => document.querySelector("[name=message]")?.value === "");
    assert.equal(sent.length, 1);
    await p.context.close();

    const r = await person("hi", { as: seeded.artisan });
    await r.go(`/artisan/${seeded.orders.fresh}/quote`);
    await r.button(r.t("artisan", "micStart")).waitFor();
    await r.context.setOffline(true);
    await r.button(r.t("artisan", "micStart")).click();
    await r.see(r.t("artisan", "micOffline"));
    await r.button(r.t("artisan", "typeInstead")).click();
    await r.page.fill("[name=price]", "15000");
    await r.page.fill("[name=days]", "20");
    await r.button(r.t("artisan", "typeNext")).click();
    await r.button(r.t("artisan", "yes")).click();
    await r.see(r.t("artisan", "errorOffline"));
    assert.equal(await r.page.getByText(r.t("artisan", "sentTitle")).count(), 0);
    await r.context.close();
  }),
  () => test("update: asks first, keeps the draft, loads once; 'later' leaves the page alone", async () => {
    // The same site at another address, whose worker we can change.
    let version = "one";
    let loads = 0;
    const proxy = createServer((request, response) => {
      if (request.headers["sec-fetch-mode"] === "navigate") loads++;
      const onward = ask(APP + request.url, { method: request.method, headers: { ...request.headers, host: new URL(APP).host, "accept-encoding": "identity" } }, (reply) => {
        if (request.url !== "/sw.js") {
          response.writeHead(reply.statusCode, reply.headers);
          return reply.pipe(response);
        }
        const parts = [];
        reply.on("data", (part) => parts.push(part)).on("end", () => {
          response.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-cache" });
          response.end(Buffer.concat(parts).toString().replace(/kalasetu-pages-[\w-]+/, `kalasetu-pages-${version}`));
        });
      });
      request.pipe(onward.on("error", () => response.destroy()));
    });
    await new Promise((resolve) => proxy.listen(3125 + offset, resolve));
    const site = `http://localhost:${3125 + offset}`;
    const p = await person();
    await p.page.goto(`${site}/artisan/products`);
    await ready(p);
    const check = () => p.page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => {}));
    const note = p.page.getByRole("region", { name: p.t("pwa", "updateTitle") });
    await check();
    await p.page.waitForTimeout(500);
    assert.equal(await note.count(), 0); // the first worker is not an update
    version = "two";
    await check();
    await note.waitFor();
    const before = loads;
    await note.getByRole("button", { name: p.t("pwa", "updateLater") }).click();
    await p.page.waitForTimeout(800);
    assert.equal(await note.count(), 0);
    assert.equal(loads, before);
    await p.page.reload(); // offered again next time
    await note.waitFor();
    const second = loads;
    await p.page.evaluate(() => sessionStorage.setItem("kalasetu-draft:test", '"kept"'));
    await note.getByRole("button", { name: p.t("pwa", "updateNow") }).click();
    await p.page.waitForFunction(async () => (await caches.keys()).includes("kalasetu-pages-two") && !(await caches.keys()).includes("kalasetu-pages-one"));
    await p.page.waitForTimeout(2000);
    assert.equal(loads, second + 1);
    assert.equal(await note.count(), 0);
    assert.equal(await p.page.evaluate(() => sessionStorage.getItem("kalasetu-draft:test")), '"kept"');
    await p.context.close();
    proxy.closeAllConnections();
    proxy.close();
  }),
];

const menus = [
  () => test("menus: one at every width, the right tab is marked, back and links from outside work", async () => {
    const p = await person();
    for (const [path, name] of [["/", "home"], ["/market", "explore"], [`/market/products/${seeded.products[0]}`, "explore"], ["/create", "design"], ["/orders", "orders"], ["/account", "account"],
      ["/artisan", "home"], ["/artisan/orders", "orders"], ["/artisan/shop", "myShop"], ["/artisan/wool", "more"]]) {
      await p.go(path);
      const here = p.page.locator('nav:visible a[aria-current="page"]');
      await here.filter({ hasText: p.t("nav", name) }).waitFor(); // after the language is known
      assert.equal(await here.count(), 1, path);
    }
    // Opened from a link or a QR code: back leads to the market, not out of the app.
    const link = await p.context.newPage();
    await link.goto(`${APP}/market/products/${seeded.products[0]}`);
    await link.getByRole("button", { name: p.t("common", "back"), exact: true }).filter({ visible: true }).first().click();
    await link.waitForURL("**/market**");
    await link.close();
    await p.go("/market/nothing-here");
    await p.see(p.t("pwa", "missingTitle"));
    await p.context.close();
  }),
  () => test("market: search, filters and tab survive back, reload and sharing", async () => {
    const p = await person();
    await p.go("/market");
    await p.page.fill("[name=search]", "रामलाल");
    await p.button(p.t("market", "filters")).click();
    await p.page.fill("[name=max_price]", "20000");
    await p.page.waitForURL("**max_price=20000**");
    const card = p.page.locator('a[href^="/market/products/"]');
    await p.page.waitForFunction(() => document.querySelectorAll('a[href^="/market/products/"]').length === 1);
    await card.click();
    await p.page.waitForURL("**/market/products/*");
    await p.button(p.t("common", "back")).click();
    await p.page.waitForURL("**max_price=20000**");
    await p.page.waitForFunction(() => document.querySelectorAll('a[href^="/market/products/"]').length === 1);
    assert.equal(await p.page.inputValue("[name=search]"), "रामलाल");
    await p.page.reload();
    await p.page.waitForFunction(() => document.querySelectorAll('a[href^="/market/products/"]').length === 1);
    await p.go("/market?show=workshops");
    await p.see("गाँठ लगाना सीखें (नमूना)");
    await p.go("/market?show=nonsense&craft=nonsense");
    await card.first().waitFor();
    await p.context.close();
  }),
  () => test("artisan: a new message appears by itself, and all orders are counted, not only 100", async () => {
    const r = await person("hi", { as: seeded.artisan });
    const c = await person("en", { as: seeded.customer });
    await r.go(`/artisan/${seeded.orders.quoted}`);
    await r.see("Can it be a little cheaper?");
    await c.go(`/account/orders/${seeded.orders.quoted}`);
    await c.page.fill("[name=message]", "Are you still there?");
    await c.button(c.t("market", "sendMessage")).click();
    await r.page.getByText("Are you still there?").waitFor({ timeout: 16_000 });
    await c.context.close();
    const one = await r.page.evaluate(async (url) => {
      const key = Object.keys(localStorage).find((k) => k.startsWith("sb-"));
      return (await fetch(url, { headers: { authorization: `Bearer ${JSON.parse(localStorage[key]).access_token}` } }).then((x) => x.json())).items[0];
    }, `${API}/api/market/orders`);
    await r.page.route("**/api/market/orders?offset=*", (route) => {
      const start = Number(new URL(route.request().url()).searchParams.get("offset"));
      const items = Array.from({ length: start === 200 ? 30 : 100 }, (_, n) => ({ ...one, id: String(start + n).padStart(32, "0"), status: "requested" }));
      return route.fulfill({ json: { items, more: start < 200 }, headers: { "access-control-allow-origin": "*" } });
    });
    await r.go("/artisan/orders?show=requested");
    assert.equal(await r.page.locator('button[data-status=requested][aria-pressed=true]').innerText().then((t) => t.match(/\d+/)[0]), "230");
    await r.context.close();
  }),
  () => test("artisan: a quote screen left open does not learn about a newer price, so an old one is refused", async () => {
    const r = await person("hi", { as: seeded.artisan });
    const other = await r.context.newPage();
    for (const [page, price] of [[r.page, "31000"], [other, "32000"]]) {
      page.setDefaultTimeout(12_000);
      await page.goto(`${APP}/artisan/${seeded.orders.quoted}/quote`);
      await page.getByRole("button", { name: r.t("artisan", "typeInstead") }).click();
      await page.fill("[name=price]", price);
      await page.fill("[name=days]", "20");
      await page.getByRole("button", { name: r.t("artisan", "typeNext"), exact: true }).click();
    }
    await other.getByRole("button", { name: r.t("artisan", "yes"), exact: true }).click();
    await other.getByText(r.t("artisan", "sentTitle")).waitFor();
    await r.page.bringToFront();
    await r.page.waitForTimeout(11_000); // longer than the time between two questions for news
    await r.button(r.t("artisan", "yes")).click();
    await r.see(r.t("artisan", "errorStale"));
    await r.context.close();
  }),
  () => test("passport: says that an accepted carpet is not finished yet", async () => {
    const p = await person();
    await p.go(`/market/passport/${seeded.orders.making}`);
    await p.see(p.t("market", "beingMade"));
    await p.see(/not finished yet/);
    await p.go(`/market/passport/${seeded.orders.done}`);
    await p.see(p.t("market", "isFinished"));
    assert.equal(await p.page.getByText(/not finished yet/).count(), 0);
    assert.ok(!/certified/i.test(await p.page.innerText("main")));
    await p.context.close();
  }),
  () => test("'My orders' also shows the orders of the account", async () => {
    const p = await person("en", { as: seeded.customer });
    await p.go("/orders");
    await p.see(p.t("market", "accountOrders"));
    await p.page.locator(`a[href="/account/orders/${seeded.orders.done}"]`).waitFor();
    await p.context.close();
  }),
  () => test("keyboard: every menu link can be reached and its focus is visible", async () => {
    const p = await person("en", { size: LAPTOP });
    for (const path of ["/market", "/artisan"]) {
      await p.go(path);
      await p.page.waitForLoadState("networkidle").catch(() => {});
      const wanted = new Set(await p.page.locator("nav:visible a").evaluateAll((links) => links.map((a) => a.getAttribute("href"))));
      for (let i = 0; i < 70 && wanted.size; i++) {
        await p.page.keyboard.press("Tab");
        const at = await p.page.evaluate(() => {
          const e = document.activeElement;
          const style = getComputedStyle(e);
          return { href: e.closest("nav") && e.getAttribute("href"), seen: style.outlineStyle !== "none" || /rgb/.test(style.boxShadow) };
        });
        if (at.href) {
          assert.ok(at.seen, `no visible focus on ${at.href}`);
          wanted.delete(at.href);
        }
      }
      assert.deepEqual([...wanted], [], path);
    }
    await p.context.close();
  }),
];

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920];
const sizes = (who, language, paths) => () => test(`layouts: ${who}, ${language}, 320 to 1920 px`, async () => {
  const p = await person(language, { as: who === "visitor" ? undefined : seeded[who], size: LAPTOP });
  const wrong = [];
  for (const path of paths) {
    await p.go(path);
    await p.page.waitForLoadState("networkidle").catch(() => {});
    for (const width of WIDTHS) {
      await p.page.setViewportSize({ width, height: 800 });
      await p.page.waitForTimeout(60);
      const found = await p.page.evaluate((menus) => {
        const out = [];
        const seen = (e) => e.getClientRects().length > 0;
        if (document.documentElement.scrollWidth > innerWidth) out.push("sideways scrolling");
        const navs = [...document.querySelectorAll("nav[aria-label]")].filter((e) => seen(e) && menus.includes(e.getAttribute("aria-label"))); // the signboard of the home scene is a part of the page
        if (navs.length !== 1) out.push(`${navs.length} menus`);
        const main = document.querySelector("main").getBoundingClientRect();
        if (innerWidth >= 1280 && main.width < 900 && !/profile|quote|reset|offline|no-such-page/.test(location.pathname)) out.push(`narrow column ${Math.round(main.width)}`);
        for (const e of document.querySelectorAll("nav a, nav span, header a, header button, main p, main h1, main h2, main h3, main button, main li")) {
          if (!seen(e) || e.closest(".sr-only, [aria-hidden=true]")) continue;
          const box = e.getBoundingClientRect();
          if (box.width > 1 && (box.right > innerWidth + 1 || box.left < -1)) out.push(`cut: ${e.textContent.trim().slice(0, 30)}`);
          if (e.closest("nav") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === "hidden") out.push(`shortened: ${e.textContent}`);
        }
        // Hindi letters need more room. Not checked on "/": the team agreed not to change that page (issues-for-team.md).
        for (const e of location.pathname === "/" ? [] : document.querySelectorAll("main *, nav *, header *")) {
          const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join("");
          if (/[ऀ-ॿ]/.test(own) && seen(e) && !e.closest(".sr-only, [aria-hidden=true], svg") && parseFloat(getComputedStyle(e).fontSize) < 13) out.push(`small: ${own.slice(0, 30)}`);
        }
        // The end of the page must be above the bar at the bottom.
        scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
        const bar = [...document.querySelectorAll("nav")].find((e) => seen(e) && getComputedStyle(e).position === "fixed");
        const last = [...document.querySelectorAll("main a, main button, footer a, footer button, footer p")].filter(seen).at(-1);
        if (bar && last && last.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1) out.push("the bar covers the end");
        scrollTo({ top: 0, behavior: "instant" });
        return [...new Set(out)];
      }, [p.t("nav", "main"), p.t("artisan", "sideMenu")]);
      found.forEach((f) => wrong.push(`${path} ${width}: ${f}`));
    }
  }
  await p.context.close();
  assert.deepEqual(wrong, []);
});
const { products, workshops, artisanId, orders } = seeded;
const layouts = ["en", "hi"].flatMap((language) => [
  sizes("visitor", language, ["/", "/market", "/market?show=artisans", "/market?show=workshops", "/create", "/orders", "/account", "/offline", "/artisan", "/artisan/orders", "/artisan/more", "/artisan/wool", "/artisan/opportunities", "/no-such-page"]),
  sizes("customer", language, ["/account", `/market/products/${products[0]}`, `/market/artisans/${artisanId}`, `/market/workshops/${workshops[0]}`, `/account/orders/${orders.quoted}`, `/account/orders/${orders.making}`, `/market/passport/${orders.done}`, "/orders"]),
  sizes("artisan", language, ["/artisan", "/artisan/orders", `/artisan/${orders.fresh}`, `/artisan/${orders.making}`, "/artisan/shop", "/artisan/products", "/artisan/workshops", "/artisan/profile", "/artisan/more"]),
]);

/** Three at a time: different people in different windows do not disturb each other. */
const todo = [...install, ...menus, ...layouts];
await Promise.all([1, 2, 3].map(async () => { while (todo.length) await todo.shift()(); }));
await test("no errors in any page", async () => assert.deepEqual([...new Set(problems)], []));
console.log(`\n${passed} passed, ${failed} failed`);
await browser.close();
process.exit(failed || passed === 0 ? 1 : 0);
