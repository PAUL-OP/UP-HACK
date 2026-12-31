// Browser tests for the artisan screens. Started by run.mjs.
// A fake microphone and a stand-in for Sarvam are used, so these tests show
// that the screens work. They say nothing about how well Hindi is understood.

import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { chromium } from "playwright-core";

const offset = Number(process.env.PORT_OFFSET || 0); // the same as in run.mjs
const API = `http://localhost:${8123 + offset}`;
const SARVAM = `http://127.0.0.1:${8124 + offset}`;
const REAL = `http://localhost:${3123 + offset}`;
const SAMPLE = `http://localhost:${3124 + offset}`; // built with NEXT_PUBLIC_USE_MOCKS=true
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const PHONE = { width: 360, height: 740 };
const DESKTOP = { width: 1280, height: 800 };
const only = process.env.ONLY; // ONLY="double tap" runs matching tests

const post = (url, body) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
const saved = (id) => fetch(`${API}/api/orders/${id}`).then((r) => r.json());
const savedQuote = async (id) => {
  const { price_inr, days } = (await saved(id)).quote;
  return { price_inr, days };
};
const carpet = async () => Buffer.from(await (await fetch(`${API}/api/chart/${process.env.CHART_ID}/preview`)).arrayBuffer());
const browserOptions = (args) => ({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }),
  args: ["--use-fake-device-for-media-stream", "--autoplay-policy=user-gesture-required", ...args],
});
const allowed = await chromium.launch(browserOptions(["--use-fake-ui-for-media-stream"]));
const blocked = await chromium.launch(browserOptions([])); // the microphone is refused
mkdirSync("screenshots", { recursive: true });

const START = "बोलने के लिए दबाएँ";
const STOP = "बोल लिया? फिर दबाएँ";
const problems = [];
const windows = new AsyncLocalStorage(); // the windows of each test, closed when it ends to save memory

const PROFILE = { name: "जाँच कारीगर", place: "भदोही", experience_years: 15 };

/** profile: null starts as an artisan who has not given their details yet. */
async function open(url, { browser = allowed, size = PHONE, before, profile = PROFILE } = {}) {
  const context = await browser.newContext({ viewport: size, ...(size === PHONE ? { hasTouch: true, isMobile: true } : {}) });
  windows.getStore()?.push(context);
  if (profile) await context.addInitScript((p) => localStorage.setItem("kalasetu-artisan-profile", p), JSON.stringify(profile));
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" && !/Failed to load resource/.test(message.text())) problems.push(message.text());
  });
  await before?.(page);
  await page.goto(url);
  // Next.js keeps earlier screens hidden in the page, so look at visible things only.
  const see = (text, options) => page.getByText(text).filter({ visible: true }).first().waitFor(options);
  const count = (text) => page.getByText(text).filter({ visible: true }).count();
  const button = (name) => page.getByRole("button", { name });
  const shot = async (name) => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.ok(!wide, `sideways scrolling on ${page.url()}`);
    await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });
  };
  const say = async (transcript) => {
    await post(`${SARVAM}/control`, { transcript, fail: false });
    await button(START).click();
    await button(STOP).waitFor();
    await page.waitForTimeout(500);
    await button(STOP).click();
  };
  const type = async (price, days) => {
    await button("लिखकर बताएँ").click();
    await page.fill("[name=price]", price);
    await page.fill("[name=days]", days);
    await button("आगे").click();
  };
  return { page, see, count, button, shot, say, type };
}

const orders = [];
for (let i = 0; i < 40; i++) {
  orders.push(await post(`${API}/api/orders`, { chart_id: process.env.CHART_ID, budget_inr: 18000, deadline_days: 30 }));
}
const order = () => orders.pop();
const quotePage = (o) => `${REAL}/artisan/${o.id}/quote`;

let failed = 0;
let passed = 0;
async function test(name, body) {
  if (only && !name.includes(only)) return;
  const opened = [];
  try {
    await windows.run(opened, body);
    passed++;
    console.log("ok   ", name);
  } catch (error) {
    failed++;
    console.log("FAIL ", name, "\n     ", error.message.slice(0, 600));
  } finally {
    await Promise.all(opened.map((context) => context.close().catch(() => {})));
  }
}

// ---------- quoting by voice (one after another: they share the stand-in) ----------

async function voiceTests() {
  await test("full flow by voice, without typing", async () => {
    const o = order();
    const { page, see, button, shot, say } = await open(`${REAL}/artisan`);
    await page.locator("button[data-status=requested]").filter({ visible: true }).click();
    await page.locator(`li a[href="/artisan/${o.id}"]`).filter({ visible: true }).click();
    await see("₹18,000");
    await shot("detail-phone");
    await button("सुनें").click();
    await button("बंद करें").waitFor();
    await button("सुनें").waitFor(); // the audio ended by itself
    await page.getByRole("link", { name: "अपना दाम बताएँ" }).click();
    await say("पंद्रह हज़ार रुपये, बीस दिन");
    await see("क्या यह सही है?");
    await see("₹15,000");
    await see("20 दिन");
    await shot("confirm-phone");
    // Both numbers can be heard before saying yes.
    await button("सुनें").click();
    await button("बंद करें").waitFor();
    const spoken = (await fetch(`${SARVAM}/calls`).then((r) => r.json())).filter((c) => c.spoken).at(-1).spoken;
    assert.match(spoken, /15000 रुपये.*20 दिन/);
    assert.equal((await saved(o.id)).status, "requested"); // nothing is sent before हाँ
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    await shot("sent-phone");
    assert.deepEqual(await savedQuote(o.id), { price_inr: 15000, days: 20 });
    assert.deepEqual((await saved(o.id)).quote.artisan, PROFILE); // the customer can see who gave the price
  });

  await test("first quote: the profile is asked once, by voice, then the quote goes on", async () => {
    const o = order();
    const { page, see, button, shot, say } = await open(quotePage(o), { profile: null });
    await see("पहले अपने बारे में बताएँ।");
    await shot("profile-first-phone");
    await page.getByRole("link", { name: "अपना नाम बताएँ" }).click();
    await see("आपका नाम क्या है?");
    await say("मुझे पता नहीं");
    await see("नाम साफ़ समझ नहीं आया");
    assert.equal(await page.inputValue("[name=name]"), ""); // never guessed
    await say("मेरा नाम रामलाल यादव है");
    await see("आपने कहा: “मेरा नाम रामलाल यादव है”");
    assert.equal(await page.inputValue("[name=name]"), "रामलाल यादव");
    await shot("profile-name-phone");
    await button("आगे").click();
    await say("मैं भदोही से हूँ");
    await page.waitForFunction(() => document.querySelector("[name=place]")?.value === "भदोही");
    await button("आगे").click();
    await say("दस पंद्रह साल");
    await see("साल साफ़ समझ नहीं आए");
    await say("पंद्रह साल");
    await page.waitForFunction(() => document.querySelector("[name=years]")?.value === "15");
    await button("आगे").click();
    await see("क्या यह सही है?");
    await see("रामलाल यादव");
    await shot("profile-confirm-phone");
    assert.equal(await page.evaluate(() => localStorage.getItem("kalasetu-artisan-profile")), null); // not before हाँ
    await button("हाँ").click();
    await page.waitForURL(quotePage(o));
    await say("पंद्रह हज़ार रुपये, बीस दिन");
    await see("दाम बताने वाले: रामलाल यादव, भदोही");
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    assert.deepEqual((await saved(o.id)).quote.artisan, { name: "रामलाल यादव", place: "भदोही", experience_years: 15 });
    await page.goto(quotePage(order()));
    await button(START).waitFor(); // not asked again
  });

  await test("a spoken description fills the text, and can be corrected", async () => {
    const { page, see, button, say } = await open(`${REAL}/artisan/products`);
    await button("कालीन जोड़ें").click();
    await say("मेरा नंबर 9876543210 है");
    await see("छोटा करके फिर से बोलें"); // a phone number is not taken over
    assert.equal(await page.inputValue("[name=text]"), "");
    await say("लाल और नीले रंग का कालीन, बीस दिन में बना");
    await page.waitForFunction(() => document.querySelector("[name=text]")?.value === "लाल और नीले रंग का कालीन, बीस दिन में बना");
    await page.fill("[name=text]", "लाल कालीन");
    assert.equal(await page.inputValue("[name=text]"), "लाल कालीन");
  });

  await test("changes made while a recording is being read are kept", async () => {
    const { page, button, say } = await open(`${REAL}/artisan/products`);
    let answer;
    const wait = new Promise((resolve) => (answer = resolve));
    await page.route("**/api/voice/answer", async (route) => { await wait; await route.continue(); });
    await button("कालीन जोड़ें").click();
    const asked = page.waitForRequest("**/api/voice/answer");
    await say("हाथ से बना लाल कालीन");
    await asked;
    await page.fill("[name=name]", "नया कालीन");
    await page.locator("[name=custom]").check();
    answer();
    await page.waitForFunction(() => document.querySelector("[name=text]")?.value === "हाथ से बना लाल कालीन");
    assert.equal(await page.inputValue("[name=name]"), "नया कालीन");
    assert.ok(await page.locator("[name=custom]").isChecked());
  });

  await test("a quote can be changed later, and starts fresh", async () => {
    const o = order();
    const { page, see, button, say, type } = await open(quotePage(o));
    await type("9000", "9");
    await button("हाँ").click();
    await page.getByRole("link", { name: "सभी ऑर्डर देखें" }).click();
    await page.locator("button[data-status=quoted]").filter({ visible: true }).click();
    await page.locator(`li a[href="/artisan/${o.id}"]`).filter({ visible: true }).click();
    await page.getByRole("link", { name: "दाम बदलें" }).click();
    await say("सोलह हज़ार रुपये, तीन हफ़्ते");
    await see("₹16,000");
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    assert.deepEqual(await savedQuote(o.id), { price_inr: 16000, days: 21 });
  });

  await test("नहीं clears a spoken quote, and it can be recorded again", async () => {
    const o = order();
    const { see, button, say } = await open(quotePage(o));
    await say("पंद्रह हज़ार रुपये, बीस दिन");
    await button("नहीं").click();
    await see("दाम और दिन बोलिए");
    await say("सोलह हज़ार रुपये, तीस दिन");
    await see("₹16,000");
    await see("30 दिन");
    assert.equal((await saved(o.id)).status, "requested");
  });

  await test("wrong numbers can be corrected by typing", async () => {
    const o = order();
    const { page, see, button, say } = await open(quotePage(o));
    await say("पंद्रह हज़ार रुपये, बीस दिन");
    await button("लिखकर ठीक करें").click();
    assert.equal(await page.inputValue("[name=price]"), "15000");
    await page.fill("[name=days]", "25");
    await button("आगे").click();
    await see("25 दिन");
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    assert.deepEqual(await savedQuote(o.id), { price_inr: 15000, days: 25 });
  });

  await test("follow-up questions: only the asked value can change", async () => {
    const { see, button, say, shot } = await open(quotePage(order()));
    await say("बीस"); // first question: 20 what?
    await see("साफ़ समझ नहीं आए");
    await say("पंद्रह हज़ार रुपये");
    await see("कितने दिन लगेंगे?");
    await say("सोलह हज़ार रुपये");
    await see("दिन साफ़ समझ नहीं आए");
    await see("₹15,000 ✓");
    await shot("follow-up-phone");
    await say("बीस");
    await see("क्या यह सही है?");
    await see("₹15,000");
    await see("20 दिन");
    await button("नहीं").click();
    await say("बीस दिन");
    await see("कितने रुपये?");
    await say("पाँच दिन");
    await see("दाम साफ़ समझ नहीं आया");
    await see("20 दिन ✓");
  });

  await test("an extra charge asks for one full price", async () => {
    const o = order();
    const { see, button, say, shot, count } = await open(quotePage(o));
    await say("15000 रुपये प्लस 2000 रुपये भाड़ा, बीस दिन");
    await see("सब खर्च मिलाकर");
    await see("20 दिन ✓");
    assert.equal(await count("₹15,000"), 0); // the partial price is never shown as the price
    await shot("full-price-phone");
    await say("सत्रह हज़ार");
    await see("₹17,000");
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    assert.deepEqual(await savedQuote(o.id), { price_inr: 17000, days: 20 });
  });

  await test("a refused typed quote does not come back by voice", async () => {
    const { see, button, say, type, count } = await open(quotePage(order()));
    await type("15000", "20");
    await button("नहीं").click();
    await button("बोलकर बताएँ").click();
    await see("दाम और दिन बोलिए");
    assert.equal(await count("✓"), 0);
    await say("नमस्ते");
    await see("साफ़ समझ नहीं आए");
    assert.equal(await count("क्या यह सही है?"), 0);
  });

  await test("speech service down: message, then typing works", async () => {
    const o = order();
    const { page, see, button, type } = await open(quotePage(o));
    await post(`${SARVAM}/control`, { fail: true });
    await button(START).click();
    await page.waitForTimeout(700);
    await button(STOP).click();
    await see("आवाज़ समझने की सेवा");
    await post(`${SARVAM}/control`, { fail: false });
    await button("लिखकर बताएँ").click();
    await button("आगे").click();
    await see("दिन लिखें"); // empty fields are explained
    await button("बोलकर बताएँ").click();
    await type("१६,०००", "22");
    await see("₹16,000");
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    assert.deepEqual(await savedQuote(o.id), { price_inr: 16000, days: 22 });
  });
}

// ---------- everything else ----------

const phoneVoice = (language) => `
  window.said = [];
  Object.defineProperty(window, "speechSynthesis", { value: {
    getVoices: () => [{ lang: "${language}", name: "test" }], cancel() {}, addEventListener() {}, removeEventListener() {},
    speak(u) { said.push(u.text); if (u.text) { setTimeout(() => u.onstart?.(), 10); setTimeout(() => u.onend?.(), 900); } },
  } });
  Object.defineProperty(SpeechSynthesisUtterance.prototype, "voice", { set() {}, get() { return null; } });`;
const never = () => {}; // a server that does not answer

const otherTests = [
  ["double tap on हाँ sends one quote", async () => {
    const { page, see, button, type } = await open(quotePage(order()));
    let posts = 0;
    page.on("request", (r) => { if (r.url().endsWith("/quote") && r.method() === "POST") posts++; });
    await type("9000", "9");
    await button("हाँ").evaluate((b) => { b.click(); b.click(); });
    await see("दाम भेज दिया!");
    assert.equal(posts, 1);
  }],
  ["the quote goes to the order on screen, not to another one", async () => {
    const [a, b] = [order(), order()];
    const { page, see, button, type } = await open(`${REAL}/artisan/${a.id}/quote`);
    await type("9000", "9"); // for A, never confirmed
    await page.goto(quotePage(b));
    await type("7000", "7");
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    assert.equal((await saved(a.id)).quote, null);
    assert.deepEqual(await savedQuote(b.id), { price_inr: 7000, days: 7 });
  }],
  ["moving between orders inside the app keeps nothing from the first", async () => {
    const [a, b] = [order(), order()];
    const { page, see, button, type, count } = await open(`${REAL}/artisan`);
    const go = async (o) => {
      await page.locator("button[data-status=requested][aria-pressed=false]").filter({ visible: true }).click({ timeout: 2000 }).catch(() => {}); // or still open
      await page.locator(`li a[href="/artisan/${o.id}"]`).filter({ visible: true }).click();
      await page.getByRole("link", { name: "अपना दाम बताएँ" }).filter({ visible: true }).click();
      await see(`ऑर्डर ${o.id.slice(0, 6).toUpperCase()}`);
    };
    await go(a);
    await type("9000", "9");
    await see("₹9,000");
    await page.getByRole("link", { name: "वापस" }).filter({ visible: true }).click();
    await see("ग्राहक का बजट");
    await page.getByRole("link", { name: "वापस" }).filter({ visible: true }).click();
    await go(b);
    await see("दाम और दिन बोलिए");
    assert.equal(await count("₹9,000"), 0);
    await type("7000", "7");
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    assert.equal((await saved(a.id)).quote, null);
    assert.deepEqual(await savedQuote(b.id), { price_inr: 7000, days: 7 });
  }],
  ["a typed price that is too small is refused", async () => {
    const { see, type, count } = await open(quotePage(order()));
    await type("15", "20");
    await see("100 से 1,00,00,000");
    assert.equal(await count("क्या यह सही है?"), 0);
  }],
  ["a reply about another order is not shown as sent", async () => {
    const o = order();
    const { page, see, button, type, count } = await open(quotePage(o));
    await page.route(`**/api/orders/${o.id}/quote`, (r) =>
      r.fulfill({ json: { ...o, id: "someone-else", status: "quoted", quote: { price_inr: 9000, days: 9 } } }));
    await type("9000", "9");
    await button("हाँ").click();
    await see("दाम भेजा गया या नहीं");
    assert.equal(await count("दाम भेज दिया!"), 0);
  }],
  ["a reply with other numbers is not shown as sent", async () => {
    const o = order();
    const { page, see, button, type, count } = await open(quotePage(o));
    await page.route(`**/api/orders/${o.id}/quote`, (r) =>
      r.fulfill({ json: { ...o, status: "quoted", quote: { price_inr: 900, days: 9 } } }));
    await type("9000", "9");
    await button("हाँ").click();
    await see("दाम भेजा गया या नहीं");
    assert.equal(await count("दाम भेज दिया!"), 0);
  }],
  ["server error on send: no success, and हाँ works again", async () => {
    const o = order();
    const { page, see, button, type, count } = await open(quotePage(o));
    await page.route(`**/api/orders/${o.id}/quote`, (r) => r.fulfill({ status: 500, json: {} }), { times: 1 });
    await type("9000", "9");
    await button("हाँ").click();
    await see("दाम भेजा गया या नहीं");
    assert.equal(await count("दाम भेज दिया!"), 0);
    await button("हाँ").click();
    await see("दाम भेज दिया!");
  }],
  ["order accepted meanwhile: clear message, quote not changed", async () => {
    const o = order();
    const { page, see, button, type } = await open(quotePage(o));
    await type("9000", "9");
    await post(`${API}/api/orders/${o.id}/quote`, { price_inr: 5000, days: 5 });
    await post(`${API}/api/orders/${o.id}/accept`, {});
    await button("हाँ").click();
    await see("यह दाम नहीं भेजा जा सका");
    await page.reload();
    await see("यह ऑर्डर पक्का हो चुका है");
    assert.equal((await saved(o.id)).quote.price_inr, 5000);
  }],
  ["leaving while sending does not leave a sent screen", async () => {
    const o = order();
    const { page, see, button, type } = await open(`${REAL}/artisan/${o.id}`);
    await page.getByRole("link", { name: "अपना दाम बताएँ" }).click();
    await type("9000", "9");
    await page.route("**/quote", async (route) => {
      if (route.request().method() === "POST") await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    const sent = page.waitForResponse((r) => r.url().endsWith("/quote") && r.request().method() === "POST");
    await button("हाँ").click();
    await page.getByRole("link", { name: "वापस" }).click();
    await sent;
    await page.waitForTimeout(300);
    await page.locator(`a[href="/artisan/${o.id}/quote"]`).filter({ visible: true }).click();
    await see("दाम और दिन बोलिए");
  }],
  ["microphone blocked: message, typing offered", async () => {
    const { see, button } = await open(quotePage(order()), { browser: blocked });
    await button(START).click();
    await see("माइक बंद है");
    await button("लिखकर बताएँ").waitFor();
  }],
  ["recording can be cancelled: leaving turns the microphone off", async () => {
    for (const leave of [(p) => p.getByRole("link", { name: "वापस" }), (p) => p.getByRole("button", { name: "लिखकर बताएँ" })]) {
      const { page, button } = await open(quotePage(order()));
      let uploads = 0;
      page.on("request", (r) => { if (r.url().endsWith("/api/voice/quote")) uploads++; });
      await page.evaluate(() => {
        const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async (c) => (window.stream = await real(c));
      });
      await button(START).click();
      await button(STOP).waitFor();
      assert.ok(await button("सुनें").isDisabled()); // or it would record its own voice
      await leave(page).click();
      await page.waitForTimeout(500);
      assert.equal(await page.evaluate(() => window.stream.getTracks()[0].readyState), "ended");
      assert.equal(uploads, 0);
    }
  }],
  ["recording stops by itself after 20 seconds", async () => {
    const { button } = await open(quotePage(order()));
    await button(START).click();
    await button(STOP).waitFor();
    const started = Date.now();
    await button(STOP).waitFor({ state: "detached", timeout: 25_000 });
    const seconds = (Date.now() - started) / 1000;
    assert.ok(seconds > 18 && seconds < 23, `${seconds} s`);
  }],
  ["recording never answered: message", async () => {
    const { page, see, button } = await open(quotePage(order()));
    await page.route("**/api/voice/quote", never);
    await button(START).click();
    await page.waitForTimeout(700);
    await button(STOP).click();
    await see("आवाज़ समझने की सेवा", { timeout: 35_000 });
  }],
  ["listen: phone voice when Sarvam fails, written message without one", async () => {
    const o = order();
    const down = (p) => p.route("**/api/voice/speak", (r) => r.fulfill({ status: 503, json: {} }));
    const hindi = await open(`${REAL}/artisan/${o.id}`, { before: async (p) => { await p.addInitScript(phoneVoice("hi-IN")); await down(p); } });
    await hindi.button("सुनें").click();
    await hindi.button("बंद करें").waitFor();
    assert.match((await hindi.page.evaluate(() => window.said)).at(-1), /18000 रुपये/);
    const none = await open(`${REAL}/artisan/${o.id}`, { before: async (p) => { await p.addInitScript(phoneVoice("en-US")); await down(p); } });
    await none.button("सुनें").click();
    await none.see("आवाज़ अभी नहीं चल रही");
  }],
  ["typed profile: checked, corrected, kept after a reload, edited, deleted", async () => {
    const { page, see, count, button, shot } = await open(`${REAL}/artisan/profile`, { profile: null });
    const next = (field, text) => page.fill(`[name=${field}]`, text).then(() => button("आगे").click());
    await button("आगे").click();
    await see("अपना नाम लिखें। गिनती");
    await next("name", "Ram 9876543210");
    await see("अपना नाम लिखें। गिनती");
    await next("name", "रामलाल");
    await next("place", "मकान 12");
    await see("गाँव, कस्बे या ज़िले का नाम लिखें। गिनती");
    await next("place", "भदोही");
    for (const bad of ["-1", "81", "2.5"]) {
      await next("years", bad);
      await see("0 से 80 के बीच साल लिखें।");
    }
    await next("years", "1");
    await see("1 साल");
    await button("नहीं").click(); // the answers stay, to be corrected
    assert.equal(await page.inputValue("[name=name]"), "रामलाल");
    await next("name", "रामलाल यादव");
    await button("आगे").click();
    await next("years", "15");
    await button("हाँ").click();
    await see("15 साल का अनुभव");
    await see("इसकी जाँच नहीं हुई है");
    await shot("profile-phone");
    await page.reload();
    await see("रामलाल यादव");
    await button("बदलें").click();
    await button("आगे").click();
    await next("place", "मिर्ज़ापुर");
    await button("आगे").click();
    await button("हाँ").click();
    await see("मिर्ज़ापुर");
    await button("इस फ़ोन से मिटाएँ").click();
    await button("नहीं").click();
    await see("मिर्ज़ापुर");
    await button("इस फ़ोन से मिटाएँ").click();
    await button("हाँ").click();
    await see("आपका नाम क्या है?");
    assert.equal(await page.inputValue("[name=name]"), "");
    await page.reload();
    await see("आपका नाम क्या है?");
    assert.equal(await count("मिर्ज़ापुर"), 0);
  }],
  ["one language on customer and artisan pages, after a reload and in another tab", async () => {
    const { page, button } = await open(`${REAL}/artisan`);
    const lang = (p = page) => p.evaluate(() => document.documentElement.lang);
    const until = (l, p = page) => p.waitForFunction((x) => document.documentElement.lang === x, l);
    await until("hi");
    const other = await page.context().newPage();
    await other.goto(`${REAL}/artisan/opportunities`);
    await other.getByRole("heading", { name: "योजनाएँ और मेले" }).waitFor();
    await button("English").click();
    await until("en");
    await other.getByRole("heading", { name: "Schemes & Melas" }).waitFor(); // the other tab follows
    await page.reload();
    await page.getByRole("heading", { name: "Orders" }).waitFor();
    await page.getByRole("link", { name: "Customer side" }).click();
    await page.waitForURL(`${REAL}/`);
    await page.goto(`${REAL}/artisan/profile`);
    await until("en");
    await button("हिन्दी").click();
    await page.getByRole("heading", { name: "मेरी जानकारी" }).waitFor();
    assert.equal(await lang(), "hi");
  }],
  ["blocked storage: language and profile still work until the page closes", async () => {
    const { page, see, button } = await open(`${REAL}/artisan/profile`, {
      profile: null,
      before: (p) => p.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } })),
    });
    for (const [field, text] of [["name", "Sunita"], ["place", "Bhadohi"], ["years", "0"]]) {
      await page.fill(`[name=${field}]`, text);
      await button("आगे").click();
    }
    await button("हाँ").click();
    await see("काम में नए");
    await button("English").click();
    await see("New to this work");
  }],
  ["the customer's name and city, and older orders without them", async () => {
    const customer = { name: "Asha Verma", city: "Lucknow" };
    const o = await post(`${API}/api/orders`, { chart_id: process.env.CHART_ID, budget_inr: 19000, deadline_days: 40, customer });
    const { page, see, count, shot } = await open(`${REAL}/artisan`);
    await see("Asha Verma, Lucknow");
    await shot("list-real-phone");
    await page.goto(`${REAL}/artisan/${o.id}`);
    await see("Asha Verma, Lucknow");
    await see("5 × 7 फुट");
    await shot("customer-phone");
    await page.goto(`${REAL}/artisan/${order().id}`);
    await see("₹18,000");
    assert.equal(await count("ग्राहक:"), 0);
    // A quote from before profiles existed.
    const old = order();
    await post(`${API}/api/orders/${old.id}/quote`, { price_inr: 9000, days: 9 });
    await page.goto(`${REAL}/artisan/${old.id}`);
    await see("₹9,000");
    assert.equal(await count("दाम बताने वाले"), 0);
  }],
  ["home page: counts and working links", async () => {
    const { page, see, button } = await open(`${REAL}/artisan`);
    const card = (status) => page.locator(`button[data-status=${status}]`);
    await card("requested").waitFor();
    await see("नमस्ते, जाँच कारीगर");
    const requested = (await fetch(`${API}/api/orders`).then((r) => r.json())).filter((x) => x.status === "requested").length;
    const shown = Number(await card("requested").locator("span").first().textContent());
    assert.ok(Math.abs(shown - requested) <= 3, `${shown} shown, ${requested} saved`); // other tests are quoting meanwhile
    const quoted = order();
    await post(`${API}/api/orders/${quoted.id}/quote`, { price_inr: 9000, days: 9 });
    await button("नए ऑर्डर देखें").click();
    const cardOf = (o) => page.locator(`li a[href="/artisan/${o.id}"]`);
    await card("requested").click(); // only the new orders
    assert.equal(await cardOf(quoted).count(), 0);
    await card("quoted").click();
    await cardOf(quoted).waitFor();
    assert.equal(await page.locator("section[aria-labelledby=requested]").count(), 0);
    await button("सभी ऑर्डर दिखाएँ").click();
    await page.locator("section[aria-labelledby=requested]").waitFor();
    for (const [link, heading] of [["मेरी जानकारी", "मेरी जानकारी"], ["मेरी दुकान", "मेरी दुकान"], ["मेरे कालीन", "मेरे कालीन"], ["मिलकर ऊन खरीदें", "साथ मिलकर ऊन खरीदें"], ["योजनाएँ और मेले", "योजनाएँ और मेले"]]) {
      await page.goto(`${REAL}/artisan`);
      await page.getByRole("navigation").getByRole("link", { name: link }).click();
      await page.getByRole("heading", { name: heading, level: 1 }).waitFor();
    }
    await page.goto(`${REAL}/artisan`);
    await button("नए ऑर्डर देखें").click();
    await card("requested").waitFor();
    await page.getByRole("link", { name: "ग्राहक वाला हिस्सा" }).click();
    await page.waitForURL(`${REAL}/`);
  }],
  ["workshops need accounts, and say so when these are switched off", async () => {
    const { see, page } = await open(`${REAL}/artisan/workshops`); // this build has no Supabase; see market.browser.mjs
    await see("इस संस्करण में खाते अभी चालू नहीं हैं");
    await page.goto(`${REAL}/artisan`);
    assert.equal(await page.locator("a[href^='/market'], a[href^='/account'], a[href='/artisan/workshops']").count(), 0);
  }],
  ["storefront: needs a name, checked before saving, kept, changed, deleted", async () => {
    const first = await open(`${REAL}/artisan/shop`, { profile: null });
    await first.see("दुकान बनाने से पहले अपना नाम बताएँ।");
    const { page, see, count, button, shot } = await open(`${REAL}/artisan/shop`);
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("kalasetu-artisan-shop")));
    await see("ग्राहक इसे अभी नहीं देख सकते"); // never shown as a public shop
    await button("दुकान बनाएँ").click();
    await page.fill("[name=story]", "मुझे 98765 43210 पर फ़ोन करें");
    await see("फ़ोन नंबर न लिखें");
    await button("आगे").click();
    assert.equal(await count("क्या यह सही है?"), 0);
    await page.fill("[name=story]", "यह काम मैंने अपने पिता से सीखा।");
    await page.locator("[name=custom]").check();
    await page.locator("[name=workshop]").check();
    await page.locator("input[type=file]").setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("no picture") });
    await see("यह फ़ोटो नहीं खुली");
    await page.locator("input[type=file]").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: await carpet() });
    await page.getByRole("img", { name: "फ़ोटो" }).waitFor();
    await button("आगे").click();
    await see("क्या यह सही है?");
    assert.equal(await stored(), null); // not before हाँ
    await button("हाँ").click();
    await button("दुकान बदलें").waitFor();
    await page.reload();
    await see("यह काम मैंने अपने पिता से सीखा।");
    await see("यहाँ से बुकिंग नहीं होती");
    const saved = await stored();
    assert.ok(saved.photo.startsWith("data:image/jpeg") && saved.photo.length <= 250_000);
    await shot("shop-phone");
    await button("दुकान बदलें").click();
    await page.locator("[name=workshop]").uncheck();
    await button("आगे").click();
    await button("नहीं").click(); // back to the form, nothing lost
    assert.equal(await page.inputValue("[name=story]"), "यह काम मैंने अपने पिता से सीखा।");
    await button("आगे").click();
    await button("हाँ").click();
    await button("दुकान बदलें").waitFor();
    assert.equal((await stored()).workshop, false);
    await button("दुकान मिटाएँ").click();
    await button("हाँ").click();
    await button("दुकान बनाएँ").waitFor();
    assert.equal(await stored(), null);
  }],
  ["catalogue: add, refuse mistakes, change, past work, remove, nothing sent", async () => {
    const { page, see, count, button, shot } = await open(`${REAL}/artisan/products`);
    const sent = [];
    page.on("request", (r) => { if (r.url().startsWith(API)) sent.push(r.url()); });
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("kalasetu-artisan-products")) ?? []);
    await button("कालीन जोड़ें").click();
    await page.fill("[name=width]", "5");
    await page.fill("[name=price]", "7");
    await button("आगे").click();
    await see("नाम लिखें, 80 अक्षर तक");
    await see("चौड़ाई और लंबाई दोनों लिखें");
    await see("या खाली छोड़ें");
    await page.fill("[name=name]", "लाल फूल वाला कालीन");
    await page.fill("[name=length]", "७");
    await page.fill("[name=price]", "15000");
    await page.locator("[name=custom]").check();
    await page.locator("input[type=file]").setInputFiles({ name: "p.png", mimeType: "image/png", buffer: await carpet() });
    await page.getByRole("img", { name: "फ़ोटो" }).waitFor();
    await button("आगे").click();
    await see("लगभग ₹15,000");
    assert.deepEqual(await stored(), []); // not before हाँ
    await button("हाँ").click();
    await see("इस फ़ोन में सेव हो गया।");
    await page.reload();
    await see("5 × 7 फुट");
    await shot("products-phone");
    await button("लाल फूल वाला कालीन बदलें").click();
    await page.fill("[name=name]", "नीला कालीन");
    await page.locator("[name=past]").check();
    await button("आगे").click();
    await button("हाँ").click();
    await see("पहले किया हुआ काम");
    assert.equal(await count("लगभग ₹15,000"), 0); // past work has no price
    const [one, ...others] = await stored();
    assert.equal(others.length, 0);
    assert.deepEqual([one.name, one.width_ft, one.length_ft, one.past], ["नीला कालीन", 5, 7, true]);
    await button("नीला कालीन हटाएँ").click();
    await button("नहीं").click();
    await see("नीला कालीन");
    await button("नीला कालीन हटाएँ").click();
    await button("हाँ").click();
    await see("अभी कोई कालीन नहीं जोड़ा है।");
    assert.deepEqual(sent, []);
  }],
  ["catalogue: no room left on the phone is said clearly", async () => {
    const { page, see, count, button } = await open(`${REAL}/artisan/products`, {
      before: (p) => p.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; }),
    });
    await button("कालीन जोड़ें").click();
    await page.fill("[name=name]", "कालीन");
    await button("आगे").click();
    await button("हाँ").click();
    await see("फ़ोन में जगह कम है");
    assert.equal(await count("इस फ़ोन में सेव हो गया।"), 0);
  }],
  ["wool of accepted orders: real numbers, sample prices labelled", async () => {
    for (let i = 0; i < 2; i++) {
      const o = await post(`${API}/api/orders`, { chart_id: process.env.CHART_ID, budget_inr: 20000, deadline_days: 40 });
      await post(`${API}/api/orders/${o.id}/quote`, { price_inr: 15000, days: 20 });
      await post(`${API}/api/orders/${o.id}/accept`, {});
    }
    const { page, see, shot } = await open(`${REAL}/artisan/wool`);
    await see("नमूना दाम, किसी असली सप्लायर का भाव नहीं");
    const pool = await fetch(`${API}/api/wool-pool`).then((r) => r.json());
    await see(`${pool.total_wool_kg.toLocaleString("en-IN", { minimumFractionDigits: 3 })} किलो`);
    const sum = pool.orders.reduce((n, o) => n + o.wool_kg, 0);
    assert.ok(pool.orders.length >= 2 && Math.abs(sum - pool.total_wool_kg) < 0.001 && pool.is_sample_price);
    await shot("wool-phone");
    await page.getByRole("link", { name: "वापस" }).click();
    await page.waitForURL(`${REAL}/artisan`);
  }],
  ["no sideways scrolling, 320 px to desktop, in both languages", async () => {
    const o = await post(`${API}/api/orders`, { chart_id: process.env.CHART_ID, budget_inr: 250000, deadline_days: 120,
      customer: { name: "Venkatanarasimharajuvaripeta Subrahmanyam", city: "Thiruvananthapuram" } });
    const wide = [];
    for (const language of ["hi", "en"]) {
      const { page, button } = await open(`${REAL}/artisan`, {
        profile: { name: "मोहम्मद इरफ़ान अंसारी बुनकर", place: "संत रविदास नगर", experience_years: 32 },
        before: (p) => p.addInitScript((l) => {
          localStorage.setItem("kalasetu-language", l);
          localStorage.setItem("kalasetu-artisan-shop", JSON.stringify({ craft: "knotted", story: "अ".repeat(120), custom: true, workshop: true, apprentice: true }));
          localStorage.setItem("kalasetu-artisan-products", JSON.stringify([{ id: "a", name: "बड़ा कालीन", craft: "durrie", material: "mixed", price_inr: 150000 }]));
        }, language),
      });
      for (const path of ["", "/profile", "/shop", "/products", "/workshops", "/wool", "/opportunities", `/${o.id}`, `/${o.id}/quote`]) {
        await page.goto(`${REAL}/artisan${path}`);
        await page.waitForLoadState("networkidle");
        for (const width of [320, 360, 390, 768, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (over > 0) wide.push(`${language} ${path || "/"} at ${width}: ${over}px`);
          const cutText = await page.evaluate(() => (() => { // text past the screen or past its card: the page may cut it off, so scrollWidth does not show it
            const past = (r, edge) => r.width > 1 && (r.right > edge.right + 1 || r.left < edge.left - 1);
            for (const e of document.querySelectorAll("main *")) {
              if (e.closest(".sr-only, [aria-hidden=true]")) continue;
              const box = e.getBoundingClientRect();
              if (e.matches("button, a, input, textarea") && past(box, { left: 0, right: innerWidth })) return e.name || e.textContent.trim().slice(0, 40);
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
          })());
          if (cutText) wide.push(`${language} ${path || "/"} at ${width}: cut off "${cutText}"`);
          const covered = await page.evaluate(() => {
            const boxes = [...document.querySelectorAll("header a, header button")].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
            return boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1));
          });
          if (covered) wide.push(`${language} header at ${width}: buttons cover each other`);
          if (width === 390) await page.screenshot({ path: `screenshots/page${path.replace(o.id, "order").replaceAll("/", "-")}-${language}.png` });
          if (path === "" && language === "en") await page.screenshot({ path: `screenshots/home-${width}.png` });
        }
      }
      assert.ok(await button(language === "hi" ? "हिन्दी" : "English").getAttribute("aria-pressed") === "true");
    }
    assert.deepEqual(wide, []);
  }],
  ["loading, empty list, unknown order, no server", async () => {
    const waiting = await open(`${REAL}/artisan`, { before: (p) => p.route("**/api/orders", never) });
    await waiting.see("लोड हो रहा है");
    await waiting.see("सर्वर नहीं मिल रहा", { timeout: 20_000 });
    await waiting.shot("error-phone");
    await waiting.page.unroute("**/api/orders");
    await waiting.page.route("**/api/orders", (r) => r.fulfill({ json: [] }));
    await waiting.button("फिर कोशिश करें").click();
    await waiting.see("अभी कोई ऑर्डर नहीं");
    await waiting.shot("empty-phone");
    const unknown = await open(`${REAL}/artisan/nope`);
    await unknown.see("यह ऑर्डर नहीं मिला");
  }],
  ["English is remembered, and no Hindi is left", async () => {
    const o = order();
    // The artisan's own name is never translated, so this one is in English letters.
    const { page, button } = await open(`${REAL}/artisan`, { profile: { name: "Test Artisan", place: "Bhadohi", experience_years: 15 } });
    await button("English").click();
    for (const path of ["/artisan", "/artisan/profile", "/artisan/shop", "/artisan/products", "/artisan/workshops", "/artisan/wool", "/artisan/opportunities", `/artisan/${o.id}`, `/artisan/${o.id}/quote`]) {
      await page.goto(REAL + path);
      await button("हिन्दी").waitFor();
      await page.waitForTimeout(500);
      assert.doesNotMatch(await page.innerText("main"), /[\u0900-\u097f]/, path);
    }
    const noHindi = async () => assert.doesNotMatch(await page.innerText("main"), /[\u0900-\u097f]/);
    await button("Type instead").click();
    await button("Next").click();
    await noHindi(); // the messages for empty fields
    await page.fill("[name=price]", "9000");
    await page.fill("[name=days]", "1");
    await button("Next").click();
    await page.getByText("1 day", { exact: true }).waitFor();
    await noHindi();
    await page.route("**/quote", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()), { times: 1 });
    await button("Yes").click();
    await page.getByText("not sure the quote was sent").waitFor();
    await noHindi();
    await button("Yes").click();
    await page.getByText("Price sent!").waitFor();
    await noHindi();
  }],
  ["sample mode: labelled, full flow, no backend calls", async () => {
    const calls = [];
    const { page, see, button, shot } = await open(`${SAMPLE}/artisan`, {
      before: async (p) => p.on("request", (r) => { if (r.url().includes("/api/")) calls.push(r.url()); }),
    });
    await see("ये असली ऑर्डर नहीं हैं");
    await shot("list-phone");
    await page.locator('a[href="/artisan/sample-1"]').click();
    await see("13 किलो");
    await see("5 × 7 फुट");
    await see("अनुमान"); // the wool weight is an estimate
    await shot("chart-detail-phone");
    await page.getByRole("link", { name: "अपना दाम बताएँ" }).click();
    await button(START).click();
    await button(STOP).click();
    await button("हाँ").click();
    await see("दाम भेज दिया!");
    assert.deepEqual(calls, []);
  }],
  ["contrast, labels and button sizes, on a phone and on a desktop", async () => {
    for (const [name, size] of [["phone", PHONE], ["desktop", DESKTOP]]) {
      const s = await open(`${SAMPLE}/artisan`, { size });
      const check = async (screen) => {
        await s.page.waitForTimeout(400);
        await s.shot(`${screen}-${name}`);
        await s.page.evaluate(AXE);
        const found = await s.page.evaluate(() =>
          window.axe.run({ runOnly: ["wcag2a", "wcag2aa"] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)));
        assert.deepEqual(found, [], `${screen} ${name}`);
        const small = await s.page.locator("button, a, input").filter({ visible: true }).evaluateAll((all) =>
          all.map((e) => [e.textContent, (e.closest("label") ?? e).getBoundingClientRect().height]).filter(([, height]) => height < 44));
        assert.deepEqual(small, [], `${screen} ${name}: too small to tap`);
      };
      await check("sample-list");
      await s.page.locator('a[href="/artisan/sample-1"]').click();
      await s.see("13 किलो");
      await check("sample-detail");
      await s.page.getByRole("link", { name: "अपना दाम बताएँ" }).click();
      await s.button(START).waitFor();
      await check("sample-speak");
      await s.button("लिखकर बताएँ").click();
      await s.button("आगे").click();
      await check("sample-type");
      await s.page.fill("[name=price]", "15000");
      await s.page.fill("[name=days]", "20");
      await s.button("आगे").click();
      await check("sample-confirm");
      await s.button("हाँ").click();
      await s.see("दाम भेज दिया!");
      await check("sample-sent");
      await s.page.goto(`${SAMPLE}/artisan/profile`);
      await s.see("मेरी जानकारी");
      await check("sample-profile");
      await s.button("बदलें").click();
      await s.button(START).waitFor();
      await check("sample-profile-question");
      await s.page.goto(`${SAMPLE}/artisan/shop`);
      await s.button("दुकान बनाएँ").click();
      await check("sample-shop-form");
      await s.page.goto(`${SAMPLE}/artisan/products`);
      await s.button("कालीन जोड़ें").click();
      await s.button("आगे").click();
      await check("sample-product-form");
      await s.page.fill("[name=name]", "लाल फूल वाला कालीन");
      await s.button("आगे").click();
      await check("sample-product-confirm");
      await s.button("हाँ").click();
      await check("sample-products");
    }
  }],
];

// Three at a time, so a normal laptop can keep up.
const waiting = [...otherTests];
const worker = async () => {
  for (let next = waiting.shift(); next; next = waiting.shift()) await test(...next);
};
await Promise.all([voiceTests(), worker(), worker()]);
await test("every recording that arrived is WebM", async () => {
  const recordings = (await fetch(`${SARVAM}/calls`).then((r) => r.json())).filter((c) => c.recordingBytes);
  assert.ok(recordings.length > 0 && recordings.every((r) => r.webm));
});
await test("no errors in the browser console", async () => assert.deepEqual(problems, []));

console.log(`\n${passed} passed, ${failed} failed`);
await allowed.close();
await blocked.close();
process.exit(failed || passed === 0 ? 1 : 0); // a wrong ONLY= must not look like success
