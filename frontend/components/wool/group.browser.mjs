// One whole group buy in a real browser: three karigars, each on their own phone, and a laptop.
// Real: screens, backend, Postgres with our tables and rules. Stand-in: Supabase's login.
//
//   node components/voice/browser-tests/run.mjs --market --serve     (keeps running; needs the local database)
//   copy this file into that test copy of the app and run it there:  node group.browser.mjs

import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { chromium } from "playwright-core";

const offset = Number(process.env.PORT_OFFSET || 0);
const API = `http://localhost:${8123 + offset}/api`;
const APP = `http://localhost:${3123 + offset}`;
const AUTH = `http://127.0.0.1:${8500 + offset}/auth/v1`;
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const OUT = process.env.OUT || "screenshots/wool";
const PASSWORD = "only-for-this-test";
const run = Date.now().toString(36);
const words = { hi: JSON.parse(readFileSync("messages/hi.json", "utf8")), en: JSON.parse(readFileSync("messages/en.json", "utf8")) };
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" });
const problems = [];
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const same = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

async function call(token, method, path, body) {
  const reply = await fetch(API + path, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  const data = reply.status === 204 ? null : await reply.json();
  assert.ok(reply.ok, `${method} ${path}: ${reply.status} ${JSON.stringify(data)}`);
  return data;
}
async function account(who, role, name, city) {
  const email = `${who}-${run}@example.com`;
  const { access_token } = await (await fetch(`${AUTH}/signup`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: PASSWORD }) })).json();
  await call(access_token, "POST", "/market/me", { role, name, city });
  return { email, token: access_token, api: (method, path, body) => call(access_token, method, path, body) };
}

/** One person on their own phone. */
async function open(language, width = 390, height = 844) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 });
  await context.addInitScript((l) => localStorage.getItem("kalasetu-language") ?? localStorage.setItem("kalasetu-language", l), language);
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (error) => problems.push(`${page.url()}: ${error}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && problems.push(`${page.url()}: ${m.text()}`));
  const t = (key, values = {}) => words[language].wool[key].replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
  const button = (name) => page.getByRole("button", { name, exact: true }).first();
  const see = (text) => page.getByText(text).filter({ visible: true }).first().waitFor();
  const go = (path) => page.goto(APP + path);
  const reload = async () => { await page.reload(); await page.waitForLoadState("networkidle"); };
  const sure = async (label) => { await button(label).click(); await button(t("yes")).click(); };
  const shot = async (name) => { await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); };
  return { page, language, t, button, see, go, reload, sure, shot };
}
async function signIn(p, who, path) {
  await p.go(path);
  await p.page.fill("[name=email]", who.email);
  await p.page.fill("[name=password]", PASSWORD);
  await p.page.getByRole("button", { name: words[p.language].market.signIn, exact: true }).click();
}

/** Nothing sticks out at any width, and the automatic accessibility check finds nothing. */
async function looksRight(p, name) {
  const before = p.page.viewportSize();
  for (const width of [320, 360, 390, 768, 1024, 1366]) {
    await p.page.setViewportSize({ width, height: 800 });
    const over = await p.page.evaluate(() => {
      const wide = document.documentElement.scrollWidth - innerWidth;
      const cut = [...document.querySelectorAll("main *")].filter((e) => { const r = e.getBoundingClientRect(); return !e.closest(".sr-only, [aria-hidden=true]") && r.width > 1 && (r.right > innerWidth + 1 || r.left < -1); });
      const small = [...document.querySelectorAll("main button, main a, main input:not([type=checkbox]):not([type=radio])")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 44; });
      return [wide > 0 ? `${wide}px too wide` : "", ...cut.slice(0, 2).map((e) => `cut: ${e.textContent.slice(0, 40)}`), ...small.slice(0, 2).map((e) => `small: ${e.textContent.slice(0, 40)}`)].filter(Boolean);
    });
    same(over, [], `${name} at ${width}`);
  }
  await p.page.setViewportSize(before);
  await p.page.evaluate(AXE);
  const found = await p.page.evaluate(() => window.axe.run("main", { runOnly: ["wcag2a", "wcag2aa"] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 150)}`)));
  same(found, [], `${name}: accessibility`);
}
async function both(p, name) { // the same page in the other language
  await looksRight(p, `${name} ${p.language}`);
  const other = p.language === "hi" ? "en" : "hi";
  await p.page.evaluate((l) => localStorage.setItem("kalasetu-language", l), other);
  await p.reload();
  await looksRight(p, `${name} ${other}`);
  await p.page.evaluate((l) => localStorage.setItem("kalasetu-language", l), p.language);
  await p.reload();
}

let step = "start";
const people = {};
try {
  // ---------- People, and one real order with a chart for two carpets ----------
  const [ram, salma, irfan, asha] = await Promise.all([
    account("ram", "artisan", "रामलाल", "भदोही"), account("salma", "artisan", "Salma Bano", "Aurai"),
    account("irfan", "artisan", "इरफ़ान अंसारी", "मिर्ज़ापुर"), account("asha", "customer", "Asha Verma", "Lucknow")]);
  const form = new FormData();
  form.append("image", new Blob([readFileSync(process.env.PHOTO)]), "motif.png");
  const { design_id } = await (await fetch(`${API}/motif`, { method: "POST", body: form })).json();
  const chart = await call("", "POST", "/chart", { design_id, width_ft: 3, length_ft: 5, knots_per_inch: 8, max_colours: 4 });
  const { profile } = await ram.api("GET", "/market/me");
  await ram.api("PUT", "/market/shop", { name: "रामलाल", place: "भदोही", district: "भदोही", experience_years: 20, craft: "knotted", custom: true, published: true });
  const order = async (more) => {
    const o = await asha.api("POST", "/market/orders", { client_key: crypto.randomUUID(), artisan_id: profile.id, budget_inr: 20000, deadline_days: 40, ...more });
    await ram.api("POST", `/market/orders/${o.id}/quote`, { price_inr: 18000, days: 30, seen_version: 0 });
    return asha.api("POST", `/market/orders/${o.id}/accept`, { version: 1 });
  };
  await order({ chart_id: chart.chart_id, quantity: 2 });
  await order({ note: "A plain blue rug" });
  const demo = await call("", "POST", "/orders", { chart_id: chart.chart_id, budget_inr: 9000, deadline_days: 30 }); // for the sample page
  await call("", "POST", `/orders/${demo.id}/quote`, { price_inr: 9000, days: 30 });
  await call("", "POST", `/orders/${demo.id}/accept`);

  // ---------- The sample page for everybody else ----------
  step = "sample page";
  const guest = (people.guest = await open("en"));
  await guest.go("/artisan/wool");
  await guest.see("Sample prices, not a real supplier quote");
  await guest.see("Buy wool together");
  await signIn(guest, asha, "/account");
  await guest.page.waitForTimeout(1500);
  await guest.go("/artisan/wool");
  await guest.see("Buy wool together"); // a customer
  ok(!(await guest.page.getByText("My wool").count()), "a customer does not see My wool");

  // The database does not have the new tables yet, or the backend is older than the page.
  step = "before the migration";
  const early = (people.early = await open("en"));
  for (const [status, detail] of [[503, "wool_not_ready"], [404, "Not Found"]]) {
    await early.page.route(/\/api\/market\/(my\/wool|wool-groups)/, (route) => route.fulfill({ status, json: { detail }, headers: { "access-control-allow-origin": "*" } }));
    if (status === 503) { await signIn(early, irfan, "/account"); await early.page.waitForTimeout(1500); }
    for (const path of ["/artisan/wool", "/artisan/wool/groups/5f0d3d3e-0000-4000-8000-000000000000"]) {
      await early.go(path);
      await early.see("Buy wool together");
      await early.see("Sample prices, not a real supplier quote");
      await early.page.waitForURL(`${APP}/artisan/wool`);
    }
    await early.go("/artisan/wool/join?code=ABCDEFGH");
    await early.button(early.t("joinNow")).click();
    await early.page.waitForURL(`${APP}/artisan/wool`);
    await early.page.unroute(/\/api\/market\/(my\/wool|wool-groups)/);
    checks++;
  }

  // ---------- My wool ----------
  step = "my wool";
  const a = (people.a = await open("hi"));
  await signIn(a, ram, "/account");
  await a.page.waitForTimeout(1500);
  await a.go("/artisan/wool");
  await a.see(a.t("title"));
  await a.see(a.t("noChart", { count: 1 }));
  const shown = (material = "wool") => a.page.locator(`[data-total=${material}]`).innerText();
  const grams = chart.colours.map((c) => Math.round(c.wool_kg * 1000) * 2);
  const all = grams.reduce((x, y) => x + y, 0);
  const kg = (g) => (g / 1000).toLocaleString("en-IN", { maximumFractionDigits: 3 });
  same(await shown(), a.t("kg", { kg: kg(all) }), "order wool x 2 carpets");
  await a.shot("1-my-wool-phone");

  const add = async (p, colour, amount, { shade = "", cotton = false, typed } = {}) => {
    await p.button(p.t("add")).click();
    if (cotton) await p.page.getByText(p.t("cotton"), { exact: true }).last().click();
    await p.button(typed ? p.t("otherColour") : colour).click();
    if (typed) await p.page.fill("[name=colour]", typed);
    await p.page.fill("[name=kg]", amount);
    if (shade) await p.page.fill("[name=shade]", shade);
  };
  const save = async (p) => { await p.button(p.t("save")).click(); await p.button(p.t("add")).waitFor(); };
  await a.button(a.t("add")).click();
  await a.button(a.t("save")).click();
  await a.see(a.t("badColour"));
  same(await a.page.getAttribute("[name=kg]", "inputmode"), "decimal", "number keypad");
  await a.button(a.t("more")).click();
  await a.button(a.t("more")).click();
  await a.button(a.t("less")).click();
  same(await a.page.inputValue("[name=kg]"), "0.5", "the + and - buttons");
  await a.button("मैरून").click();
  await a.page.fill("[name=kg]", "२.५");
  await a.page.fill("[name=shade]", "नं. 12");
  await a.shot("2-add-wool-phone");
  await looksRight(a, "form hi");
  await save(a);
  await add(a, "", "1.001", { typed: "मैरून", cotton: true }); // typed in Hindi, the same colour name
  await save(a);
  same([await shown("wool"), await shown("cotton")], [a.t("kg", { kg: kg(all + 2500) }), a.t("kg", { kg: "1.001" })], "totals");
  const line = a.page.locator("li[data-line=Maroon]").filter({ hasText: words.hi.wool.cotton });
  await line.getByRole("button", { name: a.t("markBought"), exact: true }).click();
  await a.see(a.t("alreadyBought"));
  same(await a.page.locator("[data-total=cotton]").count(), 0, "bought wool leaves the total");
  await line.getByRole("button", { name: a.t("markToBuy"), exact: true }).click();
  await a.page.locator("[data-total=cotton]").waitFor();
  await line.getByRole("button", { name: a.t("edit") }).click();
  await a.page.fill("[name=kg]", "1.5");
  await a.button(a.t("save")).click();
  await a.button(a.t("add")).waitFor();
  same(await shown("cotton"), a.t("kg", { kg: "1.5" }), "edited");
  await both(a, "my wool");

  // ---------- A group with three ----------
  step = "group";
  await a.button(a.t("create")).click();
  await a.page.fill("[name=group]", "दिवाली ऊन");
  same(await a.page.inputValue("[name=place]"), "भदोही", "place from the shop");
  await a.page.fill("[name=last]", day(5));
  await a.button(a.t("create")).click();
  await a.page.waitForURL(/\/wool\/groups\//);
  const groupUrl = new URL(a.page.url()).pathname;
  const code = (await a.page.locator("[data-code]").innerText()).trim();
  const share = decodeURIComponent(await a.page.getByRole("link", { name: a.t("whatsapp") }).getAttribute("href"));
  ok(share.startsWith("https://wa.me/?text=") && share.includes(code) && share.includes("/artisan/wool/join?code="), "WhatsApp invitation");

  const b = (people.b = await open("en"));
  const c = (people.c = await open("hi", 360, 780));
  for (const [p, who, wrongFirst] of [[b, salma, true], [c, irfan, false]]) {
    await signIn(p, who, `/artisan/wool/join?code=${code}`);
    await p.button(p.t("joinNow")).waitFor();
    if (wrongFirst) {
      await p.page.fill("[name=code]", "WRONGCOD");
      await p.button(p.t("joinNow")).click();
      await p.see(p.t("errCode"));
      await looksRight(p, "join en");
      await p.page.fill("[name=code]", `${code.slice(0, 4)} ${code.slice(4).toLowerCase()}`);
    }
    await p.button(p.t("joinNow")).click();
    await p.page.waitForURL(APP + groupUrl);
    await p.see(p.t("noWoolYet"));
    ok(!(await p.page.locator("[data-code]").count()), "only the maker sees the code");
  }
  await b.go("/artisan/wool");
  await add(b, "Maroon", "4.25", { shade: "Dark wine" });
  await save(b);
  await c.go("/artisan/wool");
  await add(c, "मैरून", "3.333", { shade: "नं. 12" });
  await save(c);

  // Each picks and confirms.
  step = "confirm";
  const choose = async (p, pick) => {
    await p.go(groupUrl);
    const boxes = p.page.locator("[name=pick]");
    await boxes.first().waitFor();
    for (const label of pick) await p.page.locator("label", { hasText: label }).locator("[name=pick]").check();
    await p.button(p.t("putIn")).click();
    await p.page.getByRole("button", { name: new RegExp(p.t("confirm", { kg: "[\\d.,]+" })) }).waitFor();
  };
  await choose(a, [a.t("shadeIs", { shade: "नं. 12" }), a.t("cotton")]);
  await a.shot("3-group-collecting-phone");
  await both(a, "collecting, maker");
  await a.sure(a.t("confirm", { kg: "4" })); // 2.5 + 1.5
  await a.see(a.t("locked", { kg: "4" }));
  same(await a.page.locator("[name=pick]").count(), 0, "locked");
  await a.see(a.t("finishWait"));
  await choose(b, ["Dark wine"]);
  await b.sure(b.t("confirm", { kg: "4.25" }));
  await choose(c, [c.t("shadeIs", { shade: "नं. 12" })]);
  await c.sure(c.t("confirm", { kg: "3.333" }));
  await c.see(c.t("locked", { kg: "3.333" }));
  const text = await b.page.locator("main").innerText();
  ok(text.includes("रामलाल") && text.includes("भदोही") && !/Asha|Lucknow|example\.com/.test(text), "members see names and places, no customers or contacts");

  step = "shades";
  await a.reload();
  await a.sure(a.t("finish"));
  await a.see(a.t("shadesText"));
  await a.button(a.t("putInto", { name: "Salma Bano", part: "B" })).click();
  await a.page.locator("[name=shade-1]").waitFor();
  same([await a.page.inputValue("[name=shade-0] >> nth=0"), await a.page.inputValue("[name=shade-1]")], ["नं. 12", "Dark wine"], "what the members wrote is suggested");
  await a.button(a.t("confirmShades")).click();
  await a.see(a.t("badShade")); // the cotton has none yet
  await a.page.locator("[name=shade-0]").nth(1).fill("नं. 40");
  await a.shot("4-shades-phone");
  await both(a, "shades");
  await a.page.locator("[name=shade-0]").nth(1).fill("नं. 40");
  await a.button(a.t("confirmShades")).click();
  await a.see(a.t("noOffers"));
  const request = decodeURIComponent(await a.page.getByRole("link", { name: a.t("whatsapp") }).getAttribute("href"));
  for (const part of ["5.833", "4.25", "1.5", "11.583", "नं. 12", "Dark wine", "नं. 40", "मैरून A", "मैरून B"]) ok(request.includes(part), `request: ${part}`);
  ok(!/रामलाल|Salma|इरफ़ान/.test(request), "the supplier gets no names of members");
  await a.page.emulateMedia({ media: "print" });
  same(await a.page.evaluate(() => [getComputedStyle(document.querySelector("header")).visibility, getComputedStyle(document.querySelector(".print-this li")).visibility]), ["hidden", "visible"], "only the request is printed");
  await a.page.emulateMedia({ media: "screen" });

  // ---------- Offers ----------
  step = "offers";
  const offer = async (p, supplier, prices, delivery, note = "") => {
    await p.reload();
    await p.button(p.t("addOffer")).click();
    await p.page.fill("[name=supplier]", supplier);
    await p.button(p.t("save")).click();
    await p.see(p.t("badOffer"));
    for (const [n, price] of prices.entries()) await p.page.locator("form", { hasText: p.t("addOffer") }).locator("[name=price]").nth(n).fill(price);
    await p.page.fill("[name=delivery]", delivery);
    await p.page.fill("[name=until]", day(4));
    await p.page.fill("[name=note]", note);
    await p.button(p.t("save")).click();
    await p.page.locator(`[data-offer="${supplier}"]`).waitFor();
  };
  await offer(b, "Sample Yarn House", ["520.50", "515", "300"], "250", "Sample offer for a test");
  await offer(c, "नमूना ऊन भंडार", ["५००", "540", "310.25"], "0");
  await b.reload();
  const card = (p, supplier) => p.page.locator(`[data-offer="${supplier}"]`);
  // by hand: 5.833 x 520.50 = 3036.08 (3036.0765), 4.25 x 515 = 2188.75, 1.5 x 300 = 450, + 250
  await card(b, "Sample Yarn House").getByText("₹5,924.83").waitFor();
  // 5.833 x 500 = 2916.50, 4.25 x 540 = 2295, 1.5 x 310.25 = 465.375 -> 465.38
  await card(b, "नमूना ऊन भंडार").getByText("₹5,676.88").first().waitFor();
  ok(await card(b, "नमूना ऊन भंडार").getByText(b.t("lowest")).count(), "the lowest is marked");
  ok(await card(b, "Sample Yarn House").getByText("Supplier quote, entered by Salma Bano").count(), "who entered it");
  ok(!/verified/i.test(await b.page.locator("main").innerText()), "never called verified");
  await b.see("Pay the supplier directly. KALASetu does not take money.");
  ok(!(await b.page.getByText(b.t("saving", { amount: "" }).trim().slice(0, 14)).count()), "no saving without my own price");
  await b.page.locator("form", { hasText: b.t("ownTitle") }).locator("[name=price]").fill("600");
  await b.page.locator("form", { hasText: b.t("ownTitle") }).getByRole("button", { name: b.t("save") }).click();
  await card(b, "नमूना ऊन भंडार").getByText("You save about ₹255.00").waitFor(); // 4.25 x (600 - 540)

  step = "votes";
  await card(a, "Sample Yarn House").waitFor({ timeout: 20_000 }); // arrives by itself
  const vote = (p, supplier) => card(p, supplier).getByRole("button", { name: p.t("voteFor"), exact: true }).click();
  await vote(a, "Sample Yarn House");
  await card(a, "Sample Yarn House").getByText(a.t("voted")).waitFor();
  await vote(a, "नमूना ऊन भंडार");
  await card(a, "नमूना ऊन भंडार").getByText(a.t("voted")).waitFor();
  await vote(b, "नमूना ऊन भंडार");
  await c.reload();
  await vote(c, "Sample Yarn House");
  await card(c, "Sample Yarn House").getByText(c.t("voted")).waitFor();
  await a.reload();
  same(await a.page.locator("tbody td:last-child").allInnerTexts(), ["1", "2"], "one vote each, and it can change");
  ok(!(await c.button(c.t("pickThis")).count()), "only the maker picks");
  await a.shot("5-offers-phone");
  await both(a, "offers");
  await b.page.setViewportSize({ width: 1366, height: 860 });
  await b.reload();
  await b.shot("6-offers-laptop");

  step = "pick";
  await card(a, "नमूना ऊन भंडार").getByRole("button", { name: a.t("pickThis") }).click();
  await a.button(a.t("yes")).click();
  await a.page.locator("[data-share-total]").waitFor();
  const shares = await a.page.locator("[data-share]").evaluateAll((all) => all.map((e) => Number(e.dataset.share)));
  const total = Number(await a.page.locator("[data-share-total]").getAttribute("data-share-total"));
  same([shares.length, total, shares.reduce((x, y) => x + y, 0)], [3, 567688, 567688], "the shares add up to the paisa");
  await a.shot("7-shares-phone");
  await both(a, "picked");
  await b.reload();
  await b.see(b.t("shares"));
  ok(!(await b.button(b.t("leave")).count()), "nobody can leave now");
  await b.shot("8-shares-laptop");
  await a.sure(a.t("close"));
  await a.see(a.t("closedText"));
  await both(a, "closed");

  // ---------- An outsider with the link ----------
  step = "outsider";
  await early.go(groupUrl); // irfan is a member, so somebody else
  const outsider = await account("outsider", "artisan", "Outsider", "Agra");
  const d = (people.d = await open("en"));
  await signIn(d, outsider, groupUrl);
  await d.see(d.t("errMissing"));
  ok(!(await d.page.locator("main").innerText()).includes("दिवाली"), "not even the name");
  await d.go(`/artisan/wool/join?code=${code}`);
  await d.button(d.t("joinNow")).click();
  await d.see(d.t("errNotOpen"));

  await a.page.setViewportSize({ width: 1366, height: 860 });
  await a.go("/artisan/wool");
  await a.see(a.t("title"));
  await a.page.waitForLoadState("networkidle");
  await a.shot("9-my-wool-laptop");
  same(problems, [], "nothing wrong in the browser console");
  console.log(`PASSED: ${checks} checks`);
} catch (error) {
  console.log(`FAILED at "${step}" after ${checks} checks\n`, String(error.stack).slice(0, 1800), problems);
  for (const [who, p] of Object.entries(people)) await p.page.screenshot({ path: `${OUT}/FAIL-${who}.png`, fullPage: true }).catch(() => {});
  process.exitCode = 1;
}
await browser.close();
