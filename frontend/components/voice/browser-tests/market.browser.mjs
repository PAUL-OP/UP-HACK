// The marketplace in a real browser, with a separate login for every person.
// Started by "run.mjs --market". Real: screens, backend, Postgres with our tables
// and access rules. Stand-ins: Supabase's login and file server, and Sarvam.

import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { chromium } from "playwright-core";

const offset = Number(process.env.PORT_OFFSET || 0); // the same as in run.mjs
const API = `http://localhost:${8123 + offset}`;
const SARVAM = `http://127.0.0.1:${8124 + offset}`;
const APP = `http://localhost:${3123 + offset}`;
const STACK = `http://127.0.0.1:${8500 + offset}`;
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const PHOTO = process.env.PHOTO; // a carpet photo
assert.ok(PHOTO, "PHOTO is missing. Start this with run.mjs --market");
const only = process.env.ONLY;
const run = Date.now().toString(36); // other accounts each time, so it can run again on the same database
const PASSWORD = "only-for-this-test";
mkdirSync("screenshots/market", { recursive: true });

const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }),
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
const problems = [];
const hi = JSON.parse(readFileSync("messages/hi.json", "utf8"));
const en = JSON.parse(readFileSync("messages/en.json", "utf8"));

/** One person on their own phone. */
async function person(language = "en", { size = { width: 390, height: 800 } } = {}) {
  const context = await browser.newContext({ viewport: size, isMobile: size.width < 700, hasTouch: size.width < 700 });
  await context.addInitScript((l) => localStorage.getItem("kalasetu-language") ?? localStorage.setItem("kalasetu-language", l), language);
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (error) => problems.push(`${page.url()}: ${error}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && problems.push(`${page.url()}: ${m.text()}`));
  const words = language === "hi" ? hi : en;
  const m = (key, values = {}) => words.market[key].replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
  const a = (key) => words.artisan[key];
  const button = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
  const see = (text) => page.getByText(text).filter({ visible: true }).first().waitFor();
  const go = (path) => page.goto(APP + path);
  const shot = async (name) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `screenshots/market/${name}.png`, fullPage: true });
  };
  const say = async (transcript) => {
    await fetch(`${SARVAM}/control`, { method: "POST", body: JSON.stringify({ transcript, fail: false }) });
    await button(a("micStart")).click();
    await button(a("micStop")).waitFor();
    await page.waitForTimeout(500);
    await button(a("micStop")).click();
  };
  return { context, page, language, m, a, button, see, go, shot, say };
}

const email = (who) => `${who}-${run}@example.com`;
async function register(p, who, role, name, city, from = "/account") {
  await p.go(from);
  await p.button(p.m("newHere")).click();
  await p.page.fill("[name=email]", email(who));
  await p.page.fill("[name=password]", PASSWORD);
  await p.button(p.m("signUp")).click();
  await p.see(p.m("finishTitle"));
  if (from === "/account") await p.page.getByRole("radio", { name: p.m(role === "artisan" ? "roleArtisan" : "roleCustomer") }).check();
  await p.page.fill("[name=name]", name);
  await p.page.fill("[name=city]", city);
  await p.button(p.m("save")).click();
}
const fill = async (p, values) => {
  for (const [name, value] of Object.entries(values)) await p.page.locator(`[name=${name}]`).filter({ visible: true }).fill(value);
};
const yes = (p) => p.button(p.a("yes")).click();
const next = (p) => p.button(p.a("typeNext")).click();

let passed = 0;
let failed = 0;
const people = {};
async function test(name, body) {
  if (only && !name.includes(only) && !name.startsWith("start")) return;
  const start = Date.now();
  try {
    await body();
    passed++;
    console.log("ok   ", name, `(${Math.round((Date.now() - start) / 1000)} s)`);
  } catch (error) {
    failed++;
    console.log("FAIL ", name, "\n     ", String(error.stack).slice(0, 3000));
    for (const [who, p] of Object.entries(people)) await p.page.screenshot({ path: `screenshots/market/FAIL-${who}.png` }).catch(() => {});
    if (name.startsWith("start")) process.exit(1); // everything after it needs this
  }
}

const ARTISAN = `रामलाल ${run.replace(/\d/g, "x")}`;
const PRODUCT = `लाल कालीन ${run}`;

async function openShop(p, name) {
  await p.go("/artisan/shop");
  await p.button(p.m("editShop")).click();
  await fill(p, { name, place: "औराई", district: "भदोही", years: "15" });
  await p.page.locator("[name=custom]").check();
  await p.page.locator("[name=workshop]").check();
}

await test("start: an artisan registers, and the shop is spoken, checked, saved and published", async () => {
  const p = (people.artisan = await person("hi"));
  await register(p, "artisan", "artisan", ARTISAN, "औराई", "/artisan/shop");
  await p.see(p.m("shopIncomplete"));
  await openShop(p, ARTISAN);
  await p.page.setInputFiles("input[type=file]", PHOTO);
  await p.page.locator("form img").waitFor();
  await p.say("मैंने अपने पिता से हाथ से कालीन बुनना सीखा");
  await p.page.waitForFunction(() => document.querySelector("[name=story]")?.value.includes("पिता"));
  // Changes made while a recording is being read are kept, and a phone number is not taken over.
  let answer;
  const wait = new Promise((resolve) => (answer = resolve));
  await p.page.route("**/api/voice/answer", async (route) => { await wait; await route.continue(); }, { times: 1 });
  const asked = p.page.waitForRequest("**/api/voice/answer");
  await p.say("मेरा नंबर 9876543210 है");
  await asked;
  await fill(p, { skills: "गाँठ, रंगाई" });
  answer();
  await p.see(p.a("unclearStory"));
  assert.equal(await p.page.inputValue("[name=skills]"), "गाँठ, रंगाई");
  assert.match(await p.page.inputValue("[name=story]"), /पिता/);
  await p.page.setInputFiles("input[type=file]", { name: "x.png", mimeType: "image/png", buffer: Buffer.from("no picture") });
  await p.see(p.a("photoFailed"));
  await p.shot("artisan-shop-form-hi");
  await next(p);
  await p.see("औराई");
  await p.shot("artisan-shop-check-hi");
  await yes(p);
  await p.see(p.m("saved"));
  await p.see(p.m("shopHidden"));
  await p.button(p.m("publish")).click();
  await p.see(p.m("shopPublic"));
  await p.shot("artisan-shop-hi");
});

await test("start: a product with two photos, refused while wrong, then published", async () => {
  const p = people.artisan;
  await p.go("/artisan/products");
  await p.see(p.m("noProductsMine"));
  await p.button(p.m("addProduct")).click();
  await fill(p, { name: PRODUCT, price: "15000", days: "20", width: "4" });
  await next(p);
  await p.see(p.m("badSize"));
  await fill(p, { length: "6" });
  await p.page.setInputFiles("input[type=file]", [PHOTO, PHOTO.replace("red_medallion", "star_medallion")]);
  await p.page.waitForFunction(() => document.querySelectorAll("form img").length === 2);
  await p.page.locator("[name=custom]").check();
  await p.shot("artisan-product-form-hi");
  await next(p);
  await yes(p);
  await p.see(p.m("saved"));
  await p.see(p.m("stateShown"));
  await p.shot("artisan-products-hi");
});

await test("start: a customer on another device finds the shop and product without an account", async () => {
  const p = (people.customer = await person("en"));
  await p.go("/market");
  await p.page.fill("[name=search]", PRODUCT);
  await p.see(PRODUCT);
  await p.page.waitForFunction(() => [...document.querySelectorAll("main img")].length > 0 && [...document.querySelectorAll("main img")].every((i) => i.naturalWidth > 0));
  await p.shot("market-products-en");
  await p.page.fill("[name=search]", "nothing has this name");
  await p.see(p.m("nothingFound"));
  await p.page.fill("[name=search]", PRODUCT);
  await p.page.locator("summary").filter({ hasText: p.m("filters") }).click();
  await p.page.fill("[name=max_price]", "14999");
  await p.see(p.m("nothingFound"));
  await p.page.fill("[name=max_price]", "15000");
  await p.see(PRODUCT);
  await p.button(p.m("tabArtisans")).click();
  await p.page.fill("[name=search]", ARTISAN);
  await p.page.getByRole("link").filter({ hasText: ARTISAN }).click();
  await p.see(p.m("noReviews"));
  await p.see(p.m("selfDeclared"));
  await p.shot("storefront-en");
});

const artisanId = async () => (await fetch(`${API}/api/market/artisans?search=${encodeURIComponent(ARTISAN)}`).then((r) => r.json())).items[0].id;
const idIn = (p) => p.page.url().split("/").pop();
let first = "";
await test("flow 1: order, confirm, progress with a photo, completed, one real review", async () => {
  const { customer: c, artisan: r } = people;
  await c.page.getByRole("link").filter({ hasText: PRODUCT }).click();
  await c.see("₹15,000");
  await c.shot("product-en");
  await c.button(c.m("orderThis")).click();
  // Not signed in yet: register right here, and the order form follows.
  await c.button(c.m("newHere")).click();
  await fill(c, { email: email("customer"), password: PASSWORD });
  await c.button(c.m("signUp")).click();
  await fill(c, { name: "Asha Verma", city: "Lucknow" });
  await c.button(c.m("save")).click();
  await fill(c, { quantity: "2" });
  await c.see(c.m("total", { price: "₹30,000" }));
  await c.button(c.m("sendRequest")).dblclick(); // two taps make one order
  await c.page.waitForURL("**/account/orders/*");
  first = idIn(c);
  await c.see(c.m("waitingArtisan"));
  await c.go("/account");
  await c.see(PRODUCT);
  assert.equal(await c.page.locator('a[href^="/account/orders/"]').count(), 1);

  await r.go("/artisan");
  assert.equal(await r.page.locator("button[data-status=requested]").innerText().then((t) => t.match(/\d+/)[0]), "1");
  await r.shot("artisan-dashboard-hi");
  await r.page.locator(`li a[href="/artisan/${first}"]`).filter({ visible: true }).click();
  await r.see("Asha Verma, Lucknow");
  await r.button(r.m("confirmOrder", { price: "₹30,000" })).click();
  for (const step of ["stMaterials", "stWeaving", "stFinishing", "stReady", "stCompleted"]) {
    const move = r.button(r.m("nextStep", { step: r.m(step) }));
    await move.waitFor();
    if (step === "stWeaving") {
      await r.page.setInputFiles("input[type=file]", PHOTO);
      await fill(r, { progress_note: "आधा काम हो गया" });
      await r.shot("artisan-progress-hi");
    }
    await move.click();
  }
  await r.see(r.m("stCompleted"));
  await r.shot("artisan-completed-hi");

  await c.go(`/account/orders/${first}`);
  await c.see("आधा काम हो गया");
  await c.see(c.m("writeReview"));
  await c.page.getByRole("radio").nth(3).check({ force: true });
  await fill(c, { review: "Beautiful work, thank you." });
  await c.shot("customer-review-en");
  await c.button(c.m("save")).click();
  await c.see(c.m("yourReview"));
  const visitor = await person("en");
  await visitor.go(`/market/artisans/${await artisanId()}`);
  await visitor.see("Beautiful work, thank you.");
  await visitor.see(visitor.m("ratingOne", { rating: 4, count: 1 }));
  await visitor.context.close();
});

let second = "";
await test("flow 2: own photo to carpet, chosen artisan, spoken quote, change, new quote, accept, passport, reorder", async () => {
  const { customer: c, artisan: r } = people;
  await c.go(`/market/artisans/${await artisanId()}`);
  await c.button(c.m("commission")).click();
  await c.page.setInputFiles("#motif-upload", PHOTO);
  await c.page.getByRole("button", { name: "Find Motif" }).click();
  await c.page.waitForURL("**/design", { timeout: 60_000 });
  await c.page.getByRole("button", { name: "Yes, this is fine" }).click();
  await c.page.waitForURL("**/request", { timeout: 40_000 });
  assert.equal(await c.page.locator("[name=artisan] option:checked").innerText().then((t) => t.startsWith(ARTISAN)), true);
  assert.equal(await c.page.locator("#customer-name").isVisible(), false); // known from the account
  await c.page.fill("#budget", "18000");
  await c.page.fill("#deadline", "30");
  await c.shot("request-with-artisan-en");
  await c.page.getByRole("button", { name: "Request Quote" }).click();
  await c.page.waitForURL("**/account/orders/*");
  second = idIn(c);

  await r.go(`/artisan/${second}`);
  await r.see("₹18,000");
  await r.button(r.a("listen")).click();
  await r.button(r.a("listenStop")).waitFor();
  await r.page.getByRole("link", { name: r.a("giveQuote") }).click();
  await r.say("बीस हज़ार रुपये, पच्चीस दिन");
  await r.see("₹20,000");
  await yes(r);
  await r.see(r.a("sentTitle"));

  await c.see("₹20,000"); // the open page asks by itself
  await fill(c, { message: "Can it be a little cheaper?" });
  await c.page.locator("[name=change]").check();
  await fill(c, { wish_price: "19000", wish_days: "25" });
  await c.shot("customer-negotiation-en");
  await c.button(c.m("sendMessage")).click();
  await c.see(c.m("changeWish"));

  await r.go(`/artisan/${second}`);
  await r.see("Can it be a little cheaper?");
  await r.see("₹19,000");
  await r.shot("artisan-negotiation-hi");
  await r.page.getByRole("link", { name: r.a("changeQuote") }).click();
  await r.say("उन्नीस हज़ार रुपये, पच्चीस दिन");
  await r.see("₹19,000");
  await fill(r, { reason: "ऊन सस्ता मिल गया" });
  await yes(r);
  await r.see(r.a("sentTitle"));

  await c.see("ऊन सस्ता मिल गया");
  await c.see(c.m("quoteOld", { version: 1 }));
  await c.button(c.m("acceptQuote")).click();
  await c.see(c.m("agreed"));
  await c.shot("customer-accepted-en");
  await r.go(`/artisan/${second}`);
  for (const step of ["stMaterials", "stWeaving", "stFinishing", "stReady", "stCompleted"]) await r.button(r.m("nextStep", { step: r.m(step) })).click();
  await r.see(r.m("stCompleted"));

  const visitor = await person("hi");
  await visitor.go(`/market/passport/${second}`);
  await visitor.see(ARTISAN);
  await visitor.page.getByRole("img", { name: visitor.m("qrCode") }).waitFor();
  assert.ok(!/Asha|Lucknow|19,000|20,000/.test(await visitor.page.innerText("main")), "the passport shows the customer or a price");
  await visitor.shot("passport-hi");
  await visitor.context.close();

  await c.go(`/account/orders/${second}`);
  await c.button(c.m("reorder")).click();
  await fill(c, { budget: "21000" });
  await c.button(c.m("sendRequest")).last().click();
  await c.page.waitForURL((url) => url.pathname.startsWith("/account/orders/") && !url.pathname.endsWith(second));
  await c.see(c.m("waitingArtisan"));
  await c.see("₹21,000");
  await c.go(`/account/orders/${second}`);
  await c.see("₹19,000"); // the old order did not change
});

await test("flow 3: favourite, workshop, booking, accepted", async () => {
  const { customer: c, artisan: r } = people;
  await r.go("/artisan/workshops");
  await r.button(r.m("addWorkshop")).click();
  await next(r);
  await r.see(r.m("badTitle"));
  await fill(r, { title: `गाँठ लगाना ${run}`, place: "औराई", starts_on: "2027-03-01", duration: "2 घंटे", capacity: "3" });
  await r.shot("artisan-workshop-form-hi");
  await next(r);
  await yes(r);
  await r.see(r.m("saved"));

  await c.go(`/market/artisans/${await artisanId()}`);
  await c.button(c.m("addFavourite")).click();
  await c.button(c.m("isFavourite")).waitFor();
  await c.go("/market");
  await c.button(c.m("tabWorkshops")).click();
  await c.page.fill("[name=search]", run);
  await c.page.getByRole("link").filter({ hasText: `गाँठ लगाना ${run}` }).click();
  await c.button(c.m("askPlace")).click();
  await fill(c, { seats: "4" });
  await c.button(c.m("sendRequest")).click();
  await c.see(c.m("badSeats", { count: 3 }));
  await fill(c, { seats: "2" });
  await c.shot("workshop-booking-en");
  await c.button(c.m("sendRequest")).click();
  await c.see(c.m("bookingSent"));

  await r.go("/artisan/workshops");
  await r.see("Asha Verma, Lucknow");
  await r.shot("artisan-workshops-hi");
  await r.button(r.m("accept")).click();
  await r.see(r.m("booking_accepted"));
  await r.see(r.m("placesOf", { left: 1, all: 3 }));
  await c.go("/account");
  await c.see(c.m("booking_accepted"));
  await c.see(ARTISAN);
  await c.shot("customer-dashboard-en");
});

await test("a wish on a product needs a quote, and both sides can end a request", async () => {
  const { customer: c, artisan: r } = people;
  const { items } = await fetch(`${API}/api/market/products?search=${encodeURIComponent(PRODUCT)}`).then((x) => x.json());
  await c.go(`/market/products/${items[0].id}`);
  await c.button(c.m("orderThis")).click();
  await fill(c, { note: "In blue please" });
  await c.button(c.m("sendRequest")).click();
  await c.page.waitForURL("**/account/orders/*");
  const id = idIn(c);
  await r.go(`/artisan/${id}`);
  await r.see("In blue please");
  assert.equal(await r.button(r.m("confirmOrder", { price: "₹15,000" })).count(), 0);
  await r.button(r.m("decline")).click();
  await r.button(r.m("yes")).click();
  await r.see(r.m("stDeclined"));
  await c.see(c.m("stDeclined"));
});

await test("two open quote screens: the older one is refused with a clear message", async () => {
  const { customer: c, artisan: r } = people;
  await c.go(`/account/orders/${first}`);
  await c.button(c.m("reorder")).click();
  await c.button(c.m("sendRequest")).last().click();
  await c.page.waitForURL((url) => !url.pathname.endsWith(first));
  const id = idIn(c);
  const old = await r.context.newPage();
  for (const page of [old, r.page]) {
    await page.goto(`${APP}/artisan/${id}/quote`);
    await page.getByRole("button", { name: r.a("typeInstead") }).click();
    await page.fill("[name=price]", page === old ? "31000" : "32000");
    await page.fill("[name=days]", "20");
    await page.getByRole("button", { name: r.a("typeNext"), exact: true }).click();
    await page.getByRole("button", { name: r.a("yes"), exact: true }).waitFor();
  }
  await yes(r);
  await r.see(r.a("sentTitle"));
  await old.getByRole("button", { name: r.a("yes"), exact: true }).click();
  await old.getByText(r.a("errorStale")).waitFor();
  await old.close();
  await c.see("₹32,000");
});

const strangerTest = () => test("a stranger cannot open somebody else's order, on either side", async () => {
  const other = await person("en");
  await register(other, "other", "customer", "Other Person", "Kanpur");
  await other.see(other.m("noOrders"));
  await other.go(`/account/orders/${first}`);
  await other.see(other.m("errNotFound"));
  await other.go("/artisan/products");
  await other.see(other.m("needArtisan"));
  await other.context.close();
  const rival = await person("hi");
  await register(rival, "rival", "artisan", "दूसरा कारीगर", "मिर्ज़ापुर");
  await rival.go(`/artisan/${first}`);
  await rival.see(rival.a("errorNotFound"));
  await rival.go("/artisan");
  await rival.see(rival.a("emptyList"));
  await rival.context.close();
});

const loginTest = () => test("login: wrong password, reload, sign out, expired session, new password by link", async () => {
  const p = await person("en");
  await p.go("/account");
  await fill(p, { email: email("customer"), password: "wrong-password" });
  await p.button(p.m("signIn")).click();
  await p.see(p.m("authWrong"));
  await p.shot("sign-in-en");
  await fill(p, { password: PASSWORD });
  await p.button(p.m("signIn")).click();
  await p.see("Hello, Asha Verma");
  await p.page.reload();
  await p.see("Hello, Asha Verma");
  // The server no longer accepts the login.
  await p.page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("sb-"));
    const session = JSON.parse(localStorage[key]);
    session.access_token = session.access_token.slice(0, -6) + "AAAAAA";
    localStorage[key] = JSON.stringify(session);
  });
  await p.page.reload();
  await p.button(p.m("newHere")).waitFor();
  await p.button(p.m("forgot")).click();
  await fill(p, { email: email("customer") });
  await p.button(p.m("sendLink")).click();
  await p.see(p.m("authSent"));
  await p.page.goto(`${STACK}/test/recovery-link?email=${encodeURIComponent(email("customer"))}&to=${encodeURIComponent(`${APP}/account/reset`)}`);
  await fill(p, { password: "another-password" });
  await p.button(p.m("save")).click();
  await p.see(p.m("passwordSaved"));
  await p.go("/account");
  await p.button(p.m("signOut")).click();
  await fill(p, { email: email("customer"), password: PASSWORD });
  await p.button(p.m("signIn")).click();
  await p.see(p.m("authWrong"));
  await fill(p, { password: "another-password" });
  await p.button(p.m("signIn")).click();
  await p.see("Hello, Asha Verma");
  await p.context.close();
});

const fromTest = () => test("details from the earlier phone-only version move only after a yes", async () => {
  const p = await person("hi");
  const asked = [];
  await p.context.addInitScript(() => {
    if (localStorage.getItem("seeded")) return;
    localStorage.setItem("seeded", "1");
    localStorage.setItem("kalasetu-artisan-profile", JSON.stringify({ name: "पुराना नाम", place: "ज्ञानपुर", experience_years: 7 }));
    localStorage.setItem("kalasetu-artisan-shop", JSON.stringify({ craft: "durrie", story: "पुरानी कहानी", photo: null, custom: true, workshop: false, apprentice: false }));
    localStorage.setItem("kalasetu-artisan-products", JSON.stringify([{ id: "a", name: "पुरानी दरी", text: "", craft: "durrie", material: "cotton", width_ft: null, length_ft: null, price_inr: 900, custom: false, past: false, photo: null }]));
  });
  p.page.on("request", (r) => { if (r.method() !== "GET" && r.method() !== "OPTIONS" && r.url().startsWith(API)) asked.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  await register(p, "mover", "artisan", "नया नाम", "औराई", "/artisan/shop");
  await p.see(p.m("moveShop"));
  await p.shot("move-offer-hi");
  assert.deepEqual(asked, ["POST /api/market/me"]);
  await p.button(p.m("moveYes")).click();
  assert.equal(await p.page.inputValue("[name=name]"), "पुराना नाम");
  await fill(p, { district: "भदोही" });
  await next(p);
  await yes(p);
  await p.see(p.m("saved"));
  await p.see("पुरानी कहानी");
  assert.equal(await p.page.getByText(p.m("moveShop")).count(), 0);
  await p.go("/artisan/products");
  await p.button(p.m("moveYes")).click();
  await p.see(p.m("stateHidden"));
  await p.see("पुरानी दरी");
  assert.equal(await p.page.evaluate(() => localStorage.getItem("kalasetu-artisan-products")), "[]");
  const open = await fetch(`${API}/api/market/products?search=${encodeURIComponent("पुरानी दरी")}`).then((r) => r.json());
  assert.deepEqual(open.items, []); // still hidden
  await p.context.close();
});

const serverTest = () => test("the server is down: a clear message, and trying again works", async () => {
  const p = await person("en");
  await p.page.route("**/api/market/**", (route) => route.abort());
  await p.go("/market");
  await p.see(p.m("errUnavailable"));
  await p.page.unroute("**/api/market/**");
  await p.button(p.m("retry")).click();
  await p.page.locator('a[href^="/market/products/"]').first().waitFor();
  await p.context.close();
});

await Promise.all([strangerTest(), loginTest(), fromTest(), serverTest()]); // other people, other browsers

/** Text cut off by the screen or by its card. The page can hide it, so scrollWidth is not enough. */
const cutText = () => {
  const past = (r, edge) => r.width > 1 && (r.right > edge.right + 1 || r.left < edge.left - 1);
  if (document.documentElement.scrollWidth > innerWidth) return "sideways scrolling";
  for (const e of document.querySelectorAll("main *")) {
    if (e.closest(".sr-only, [aria-hidden=true], option") || !e.getClientRects().length) continue;
    const box = e.getBoundingClientRect();
    if (e.matches("button, a, input:not(.sr-only), textarea, select") && past(box, { left: 0, right: innerWidth })) return e.name || e.textContent.trim().slice(0, 40);
    for (const node of e.childNodes) {
      if (node.nodeType !== 3 || !node.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      let card = e;
      while (card !== document.body && getComputedStyle(card).borderRightWidth === "0px") card = card.parentElement;
      if (past(text, { left: 0, right: innerWidth }) || past(text, card.getBoundingClientRect())) return node.data.trim().slice(0, 40);
    }
  }
  return "";
};

await test("every page: 320 to 1280 px, both languages, contrast, labels, button sizes", async () => {
  const { customer: c, artisan: r } = people;
  const { items } = await fetch(`${API}/api/market/products?search=${encodeURIComponent(PRODUCT)}`).then((x) => x.json());
  const shops = await fetch(`${API}/api/market/workshops`).then((x) => x.json());
  const out = await person("en");
  const pages = [
    [out, ["/account", "/account/reset", "/artisan/shop", "/artisan"]],
    [c, ["/market", `/market/artisans/${await artisanId()}`, `/market/products/${items[0].id}`, `/market/workshops/${shops.items[0].id}`, "/account", `/account/orders/${first}`, `/account/orders/${second}`, `/market/passport/${second}`]],
    [r, ["/artisan", "/artisan/profile", "/artisan/shop", "/artisan/products", "/artisan/workshops", `/artisan/${second}`]],
  ];
  const wrong = [];
  await Promise.all(pages.map(async ([p, paths]) => {
    for (const path of paths) {
      await p.go(path);
      await p.page.waitForLoadState("networkidle").catch(() => {});
      for (const [name, lang] of [["English", "en"], ["हिन्दी", "hi"]]) {
        await p.page.getByRole("button", { name, exact: true }).filter({ visible: true }).first().click();
        await p.page.waitForFunction((l) => document.documentElement.lang === l, lang);
        for (const width of [320, 390, 768, 1280]) {
          await p.page.setViewportSize({ width, height: 800 });
          await p.page.waitForTimeout(80);
          const cut = await p.page.evaluate(cutText);
          if (cut) wrong.push(`${path} ${lang} ${width}: ${cut}`);
        }
        await p.page.setViewportSize({ width: 390, height: 800 });
        const text = (await p.page.innerText("main")).replace(/KALASetu|QR|Asha( Verma)?|Lucknow|Beautiful work.*|Can it be.*|In blue.*|\S*@\S*/g, "")
          .replaceAll(ARTISAN, "").replaceAll(run, "").replace(/#?\b[0-9A-F]{6}\b/g, "");
        if (lang === "hi" && /[A-Za-z]{3,}/.test(text)) wrong.push(`${path}: English in Hindi: ${text.match(/[A-Za-z]{3,}[^\n]*/)[0]}`);
        await p.page.evaluate(AXE);
        const found = await p.page.evaluate(() => window.axe.run({ exclude: [["header a[href='/']"]] }, { runOnly: ["wcag2a", "wcag2aa"] }).then((x) => x.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`)));
        found.forEach((f) => wrong.push(`${path} ${lang}: ${f}`));
        const small = await p.page.evaluate(() => [...document.querySelectorAll("main button, main select, main input:not(.sr-only)")]
          .filter((e) => e.getClientRects().length && !e.closest("label") && e.getBoundingClientRect().height < 43).map((e) => e.textContent || e.name));
        if (small.length) wrong.push(`${path}: small buttons: ${small}`);
      }
    }
  }));
  await out.context.close();
  assert.deepEqual([...new Set(wrong)], []);
});

await test("no errors in the browser console", async () => assert.deepEqual([...new Set(problems)], []));
console.log(`\n${passed} passed, ${failed} failed`);
await browser.close();
process.exit(failed || passed === 0 ? 1 : 0);
