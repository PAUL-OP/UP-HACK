// The sample shops in real Chrome: pictures, pages, search, filters, orders and dashboards.
// Started by "run.mjs --shops", which has added the shops twice, to show that nothing is doubled.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";

import { chromium } from "playwright-core";

const offset = Number(process.env.PORT_OFFSET || 0);
const API = `http://localhost:${8123 + offset}/api/market`;
const APP = `http://localhost:${3123 + offset}`;
const seeded = JSON.parse(process.env.SEED);
const words = { hi: JSON.parse(readFileSync("messages/hi.json", "utf8")), en: JSON.parse(readFileSync("messages/en.json", "utf8")) };
mkdirSync("screenshots/shops", { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" });
const problems = [];

async function person(language = "en", { width = 390, as } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  await context.addInitScript((l) => localStorage.setItem("kalasetu-language", l), language);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (error) => problems.push(`${page.url()}: ${error}`));
  page.on("response", (reply) => reply.status() >= 400 && reply.url().includes("/images/") && problems.push(`${reply.status()} ${reply.url()}`));
  const t = (key) => words[language].market[key];
  const button = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
  const go = (path) => page.goto(APP + path);
  const see = (text) => page.getByText(text).filter({ visible: true }).first().waitFor();
  if (as) {
    await go("/account");
    await page.fill("[name=email]", as);
    await page.fill("[name=password]", seeded.password);
    await button(t("signIn")).click();
    await page.getByRole("button", { name: t("signIn"), exact: true }).waitFor({ state: "detached" });
  }
  return { context, page, t, button, go, see };
}
/** Scrolls through the page, and counts pictures that are there, missing or not in their own shape. */
const pictures = (page) => page.evaluate(async () => {
  for (let y = 0; y < document.documentElement.scrollHeight; y += 400) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 40)); }
  const all = [...document.querySelectorAll("main img")];
  await Promise.race([Promise.all(all.map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 8000))]);
  return { loaded: all.filter((i) => i.naturalWidth > 0).length, broken: all.filter((i) => !i.naturalWidth).length + document.querySelectorAll("main [role=img]").length,
    sideways: document.documentElement.scrollWidth > innerWidth };
});
const load = (path) => fetch(API + path).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${path}`))));
async function list(path) {
  const all = [];
  for (let at = 0; ; at += 24) {
    const page = await load(`${path}${path.includes("?") ? "&" : "?"}offset=${at}`);
    all.push(...page.items);
    if (!page.more) return all;
  }
}

let passed = 0;
let failed = 0;
async function test(name, body) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  try {
    await body();
    passed++;
    console.log("ok   ", name);
  } catch (error) {
    failed++;
    console.log("FAIL ", name, "\n     ", String(error.stack).slice(0, 2000));
  }
}
const artisans = await list("/artisans");
const products = await list("/products");

const todo = [
  () => test("four complete shops, six carpets for sale, and adding them again adds nothing", async () => {
    assert.deepEqual(seeded.again, seeded.shops);
    assert.deepEqual([artisans.length, products.length], [4, 6]);
    for (const shop of artisans) {
      for (const field of ["place", "district", "skills", "story", "experience_years", "photo_id", "preview_id"]) assert.ok(shop[field], `${shop.name}: ${field}`);
      assert.ok(products.some((product) => product.artisan_id === shop.id), shop.name);
    }
    for (const product of products) assert.ok(product.price_inr && product.width_ft && product.length_ft && (product.stock || product.completion_days), product.name);
    for (const all of [artisans, products]) assert.equal(new Set(all.map((item) => item.name)).size, all.length);
    assert.ok(artisans.some((shop) => !shop.custom) && artisans.some((shop) => shop.has_workshops));
  }),
  () => test("everybody and everything says that it is a sample, and nobody has invented reviews", async () => {
    for (const shop of artisans) {
      assert.match(shop.name, /\((sample|नमूना)\)/);
      assert.match(shop.story, /sample|नमूना/);
      if (shop.id !== seeded.artisanId) assert.equal(shop.reviews, 0);
    }
    for (const product of products) assert.match(product.description, /AI/);
  }),
  () => test("every product has its own photograph, and none is a motif from the repo", async () => {
    const hash = (data) => createHash("sha256").update(data).digest("hex");
    const seen = new Set();
    const ids = [...artisans.map((shop) => shop.photo_id), ...products.flatMap((product) => product.image_ids)];
    assert.ok(products.every((product) => product.image_ids.length === 3)); // whole, centre, corner
    for (const id of ids) {
      const full = Buffer.from(await fetch(`${API}/images/${id}`).then((r) => r.arrayBuffer()));
      const card = await fetch(`${API}/images/${id}?size=card`);
      assert.equal(card.headers.get("content-type"), "image/webp");
      const small = (await card.arrayBuffer()).byteLength;
      assert.ok(small < 120_000 && small < full.length, `${id}: ${small} bytes`);
      seen.add(hash(full));
    }
    assert.equal(seen.size, ids.length);
  }),
  ...["en", "hi"].map((language) => () => test(`every shop and product page opens with its pictures, ${language}`, async () => {
    const p = await person(language, { width: language === "en" ? 1280 : 390 });
    for (const [path, name] of [...artisans.map((shop) => [`/market/artisans/${shop.id}`, shop.name]), ...products.map((product) => [`/market/products/${product.id}`, product.name])]) {
      await p.go(path);
      await p.page.getByRole("heading", { level: 1, name, exact: true }).waitFor();
      const found = await pictures(p.page);
      assert.ok(found.loaded > 0 && found.broken === 0 && !found.sideways, `${name}: ${JSON.stringify(found)}`);
    }
    await p.context.close();
  })),
  () => test("search and filters on the page", async () => {
    const p = await person("en", { width: 1280 });
    await p.go("/market");
    const cards = p.page.locator('main li a[href^="/market/products/"]');
    await p.page.waitForFunction((n) => document.querySelectorAll('main li a[href^="/market/products/"]').length === n, products.length);
    assert.equal((await pictures(p.page)).broken, 0);
    await p.page.fill("[name=search]", "garden");
    await p.page.waitForFunction(() => document.querySelectorAll('main li a[href^="/market/products/"]').length === 1);
    assert.match(await cards.first().innerText(), /Blue Garden Carpet/);
    for (const [query, right] of [["craft=durrie", (x) => x.craft === "durrie"], ["district=Varanasi", (x) => x.district === "Varanasi"], ["kind=ready", (x) => x.kind === "ready"],
      ["max_price=20000", (x) => x.price_inr <= 20000], ["min_price=40000", (x) => x.price_inr >= 40000], ["custom=true", (x) => x.custom]]) {
      await p.go(`/market?${query}`);
      const expected = products.filter(right).length;
      assert.ok(expected > 0 && expected < products.length, query); // or the filter would prove nothing
      await p.page.waitForFunction((n) => document.querySelectorAll('main li a[href^="/market/products/"]').length === n, expected, { timeout: 8000 })
        .catch(async () => assert.equal(await cards.count(), expected, query));
    }
    await p.go("/market?show=artisans");
    await p.page.waitForFunction(() => document.querySelectorAll('main li a[href^="/market/artisans/"]').length === 4);
    const found = await pictures(p.page);
    assert.deepEqual([found.loaded, found.broken], [8, 0]); // a face and a carpet each
    await p.context.close();
  }),
  () => test("each shop has its workshop at the top, and it is not for sale", async () => {
    const p = await person("en", { width: 1280 });
    for (const shop of artisans) {
      const work = (await load(`/artisans/${shop.id}`)).products.filter((product) => product.kind === "past_work");
      assert.equal(work.length, 1, shop.name);
      await p.go(`/market/artisans/${shop.id}`);
      assert.ok((await p.page.locator("main section img").first().getAttribute("src")).includes(work[0].image_ids[0]), shop.name);
      assert.ok(!products.some((product) => product.id === work[0].id));
      await p.go(`/market/products/${work[0].id}`);
      await p.page.getByRole("heading", { level: 1, name: work[0].name }).waitFor();
      assert.equal(await p.page.getByRole("button", { name: p.t("orderThis") }).count(), 0);
    }
    await p.context.close();
  }),
  () => test("a ready-made carpet: favourite, order, and it reaches the right artisan only", async () => {
    const imran = seeded.shops.imran;
    const p = await person("en", { as: seeded.customer });
    await p.go(`/market/artisans/${imran.id}`);
    await p.see(p.t("onlyReady"));
    assert.equal(await p.page.getByRole("button", { name: p.t("commission") }).count(), 0); // takes no special designs
    await p.button(p.t("addFavourite")).click();
    await p.button(p.t("isFavourite")).waitFor();
    await p.go(`/market/products/${imran.products["imran-rust"]}`);
    await p.button(p.t("orderThis")).click();
    await p.button(p.t("sendRequest")).click();
    await p.page.waitForURL(/\/account\/orders\//);
    const order = p.page.url().split("/").pop();
    await p.context.close();
    const right = await person("en", { as: imran.email });
    await right.go(`/artisan/${order}`);
    await right.see("Rust and Olive Medallion Carpet");
    await right.go("/artisan/products");
    for (const name of ["Rust and Olive Medallion Carpet", "Shahi Red Medallion Carpet"]) await right.see(name);
    assert.equal((await pictures(right.page)).broken, 0);
    await right.context.close();
    const other = await person("en", { as: seeded.shops.kavita.email });
    await other.go(`/artisan/${order}`);
    await other.page.waitForLoadState("networkidle");
    assert.equal(await other.page.getByText("Rust and Olive Medallion Carpet").count(), 0);
    await other.context.close();
  }),
  () => test("the page does not jump while pictures arrive", async () => {
    for (const [width, path] of [[390, "/market"], [1280, "/market"], [390, "/market?show=artisans"], [1280, `/market/artisans/${seeded.shops.kavita.id}`]]) {
      const p = await person("en", { width });
      await p.context.route("**/images/**", async (route) => { await new Promise((r) => setTimeout(r, 600)); await route.continue(); });
      await p.context.addInitScript(() => { window.jump = 0; new PerformanceObserver((all) => all.getEntries().forEach((e) => { window.jump += e.hadRecentInput ? 0 : e.value; })).observe({ type: "layout-shift", buffered: true }); });
      await p.go(path);
      await p.page.waitForTimeout(2500);
      const jump = await p.page.evaluate(() => window.jump);
      assert.ok(jump < 0.1, `${path} ${width}: ${jump}`);
      await p.context.close();
    }
  }),
];
await Promise.all([1, 2, 3].map(async () => { while (todo.length) await todo.shift()(); }));
await test("no errors and no missing pictures anywhere", async () => assert.deepEqual([...new Set(problems)], []));
console.log(`\n${passed} passed, ${failed} failed`);
await browser.close();
process.exit(failed || passed === 0 ? 1 : 0);
