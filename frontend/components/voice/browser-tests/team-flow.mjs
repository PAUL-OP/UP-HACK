// The whole KALASetu flow, on the running app: customer, artisan, customer.
// Real backend and real Sarvam, nothing replaced. The speech is SYNTHETIC.
//
// Start the backend and the frontend first (docs/shivam/testing.md), then:
//   APP_URL=http://localhost:3000 API_URL=http://localhost:8001 node team-flow.mjs photo.jpg

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright";

const APP = process.env.APP_URL || "http://localhost:3000";
const API = process.env.API_URL || "http://localhost:8001";
const photo = process.argv[2];
const folder = process.env.OUT_DIR || mkdtempSync(join(tmpdir(), "kalasetu-flow-"));
mkdirSync(folder, { recursive: true });
const PROFILE = { name: "जाँच कारीगर", place: "भदोही", experience_years: 15 };
const SAY = "पंद्रह हज़ार रुपये, बीस दिन";

let failed = 0;
const report = (good, step, detail = "") => {
  if (!good) failed++;
  console.log(`${good ? "PASS" : "FAIL"}  ${step}${detail ? `: ${detail}` : ""}`);
};
const order = (id) => fetch(`${API}/api/orders/${id}`).then((r) => r.json());

// What the artisan will "say": Sarvam speaks it, Chrome hears it as its microphone.
const spoken = await fetch(`${API}/api/voice/speak`, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: SAY, language: "hi" }),
});
assert.equal(spoken.status, 200, "Sarvam did not speak");
const wav = join(folder, "quote.wav");
spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "pipe:0", "-af", "adelay=400:all=1,apad=pad_dur=2", "-ar", "48000", "-ac", "1", wav],
  { input: Buffer.from(await spoken.arrayBuffer()) });

const launch = (args = []) => chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args,
});
const phone = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };
const customerBrowser = await launch();
const artisanBrowser = await launch(["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
  `--use-file-for-fake-audio-capture=${wav}%noloop`]);
const customer = await customerBrowser.newPage(phone);
const artisan = await artisanBrowser.newPage(phone);
const calls = [];
for (const page of [customer, artisan]) {
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (error) => report(false, "page error", String(error).slice(0, 200)));
  page.on("request", (r) => { if (r.url().startsWith(API)) calls.push(`${r.method()} ${new URL(r.url()).pathname}`); });
}
const shot = async (page, name) => {
  await page.screenshot({ path: join(folder, `${name}.png`), fullPage: true });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  if (wide) report(false, `${name}: scrolls sideways on a phone`);
};
/** Customer page in both languages at five widths (needs docs/shivam/customer-language.patch). */
const bilingual = async (page, name) => {
  const hindi = page.getByRole("button", { name: "हिन्दी" });
  if (!(await hindi.count())) return report(false, `${name}: Hindi and English`, "no language switch on this page yet");
  const wrong = [];
  for (const [button, lang] of [["हिन्दी", "hi"], ["English", "en"]]) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await page.waitForFunction((l) => document.documentElement.lang === l, lang);
    for (const width of [320, 360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 740 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const cut = await page.evaluate(() => { // outside the screen, or on top of each other
        const boxes = [...document.querySelectorAll("header a, header button")].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
        return boxes.some((a, i) => a.left < 0 || a.right > innerWidth + 1 || boxes.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1));
      });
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
      if (over > 0 || cut || cutText) wrong.push(`${lang} at ${width} ${cutText}`);
    }
    await page.setViewportSize(phone.viewport);
    const text = (await page.innerText("main")).replace(/KALASetu|QR|JPG|PNG|MB|Asha Verma|Lucknow|#?[0-9A-F]{6,8}\b/g, "");
    const left = text.match(lang === "hi" ? /[A-Za-z]{2,}[^\n]*/g : /[\u0900-\u097f]+/g) ?? [];
    const names = (word) => lang === "en" && [PROFILE.name, PROFILE.place].join(" ").includes(word);
    if (left.some((word) => !names(word))) wrong.push(`${lang}: ${left.slice(0, 4).join(" | ")}`);
    await page.screenshot({ path: join(folder, `${name}-${lang}.png`), fullPage: true });
  }
  report(wrong.length === 0, `${name}: Hindi and English, 320 to 1280 px`, wrong.join("; "));
};
/** Every picture on the page that did not load. */
const broken = (page) => page.evaluate(() =>
  [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute("src")));

try {
  await customer.goto(APP + "/create");
  await shot(customer, "01-upload");
  await bilingual(customer, "01-upload");
  await customer.setInputFiles("#motif-upload", photo);
  const motifReply = customer.waitForResponse((r) => r.url().endsWith("/api/motif"), { timeout: 100_000 });
  await customer.getByRole("button", { name: "Find Motif" }).click();
  const motif = await (await motifReply).json();
  report(Boolean(motif.design_id), "1 photo uploaded");
  report(motif.source === "live", "2 AI finds and cleans the motif", `source "${motif.source}", ${motif.motif_name}`);

  await customer.waitForURL("**/design");
  await customer.waitForTimeout(1500);
  await shot(customer, "03-design");
  await bilingual(customer, "03-design");
  const missing = await broken(customer);
  report(missing.length === 0, "3 the customer sees the motif", missing.length ? `picture does not load: ${missing}` : "");
  const chartReply = customer.waitForResponse((r) => r.url().endsWith("/api/chart"), { timeout: 40_000 });
  await customer.getByRole("button", { name: "Yes, this is fine" }).click();
  const chart = await (await chartReply).json();
  const pictures = await Promise.all([chart.preview_url, chart.chart_url].map((u) => fetch(API + u).then((r) => r.status)));
  report(pictures.every((s) => s === 200), "4 carpet and knot chart pictures exist on the server", pictures.join(", "));
  const sum = chart.colours.reduce((n, c) => n + c.knots, 0);
  const wool = chart.colours.reduce((n, c) => n + c.wool_kg, 0);
  report(sum === chart.total_knots && chart.total_knots === 322560 && chart.is_estimate, "5 knots and wool",
    `${chart.grid_width} x ${chart.grid_height} = ${sum} knots, ${wool.toFixed(1)} kg (estimate)`);

  await customer.waitForURL("**/request");
  await customer.waitForTimeout(800);
  const link = await customer.getByRole("link", { name: "Open full chart" }).getAttribute("href");
  const opened = await fetch(new URL(link, APP)).then((r) => r.status);
  report(opened === 200, "5b the customer can open the full chart", `link answers ${opened}`);
  await customer.fill("#budget", "18000");
  await customer.fill("#deadline", "30");
  const asksWho = (await customer.locator("#customer-name").count()) > 0; // docs/shivam/customer-order.patch
  report(asksWho, "5c the customer gives a name and city", asksWho ? "" : "no fields on the page yet");
  if (asksWho) {
    await customer.fill("#customer-name", "Asha Verma");
    await customer.fill("#customer-city", "Lucknow");
  }
  await shot(customer, "06-request");
  await bilingual(customer, "06-request");
  const orderReply = customer.waitForResponse((r) => r.url().endsWith("/api/orders"));
  await customer.getByRole("button", { name: "Request Quote" }).click();
  const { id } = await (await orderReply).json();
  await customer.waitForURL("**/status");
  report(/^[a-f0-9]{32}$/.test(id), "6 request placed", id);

  const before = calls.length;
  await customer.waitForTimeout(5000);
  const polls = calls.slice(before).filter((c) => c === `GET /api/orders/${id}`).length;
  report(polls <= 2, "6b status page asks about every 5 seconds", `${polls} requests in 5 seconds`);
  await shot(customer, "07-status");

  await artisan.goto(`${APP}/artisan`);
  await artisan.locator(`li a[href="/artisan/${id}"]`).click();
  await artisan.getByText("₹18,000").filter({ visible: true }).first().waitFor();
  report(true, "7 the artisan sees this request");
  const seen = await order(id);
  report(Boolean(seen.chart), "7b with carpet size, knots and wool", seen.chart ? "" : "chart is null in the order");
  if (asksWho) {
    assert.deepEqual(seen.customer, { name: "Asha Verma", city: "Lucknow" });
    await artisan.getByText("Asha Verma, Lucknow").filter({ visible: true }).first().waitFor();
    report(true, "7c the artisan sees the customer's name and city");
  }
  await artisan.getByRole("button", { name: "सुनें" }).click();
  await artisan.getByRole("button", { name: "बंद करें" }).waitFor();
  report(true, "8 the request is read aloud in Hindi");
  await shot(artisan, "08-artisan-request");
  await artisan.getByRole("link", { name: "अपना दाम बताएँ" }).click();
  await artisan.getByRole("link", { name: "अपना नाम बताएँ" }).click(); // the first quote asks for the profile
  for (const [field, text] of [["name", PROFILE.name], ["place", PROFILE.place], ["years", String(PROFILE.experience_years)]]) {
    await artisan.fill(`[name=${field}]`, text);
    await artisan.getByRole("button", { name: "आगे" }).click();
  }
  await artisan.getByRole("button", { name: "हाँ" }).click();
  await artisan.waitForURL("**/quote");
  report(true, "8b the profile is asked before the first quote");
  const heardReply = artisan.waitForResponse((r) => r.url().endsWith("/api/voice/quote"), { timeout: 40_000 });
  await artisan.getByRole("button", { name: "बोलने के लिए दबाएँ" }).click();
  await artisan.waitForTimeout(4500);
  await artisan.getByRole("button", { name: "बोल लिया? फिर दबाएँ" }).click();
  const heard = await (await heardReply).json();
  report(heard.price_inr === 15000 && heard.days === 20, "9 the artisan speaks a quote", `heard "${heard.transcript}"`);
  await artisan.getByText("₹15,000", { exact: true }).waitFor();
  report((await order(id)).status === "requested", "10a nothing is sent before हाँ");
  await shot(artisan, "10-confirm");
  await artisan.getByRole("button", { name: "हाँ" }).click();
  await artisan.getByText("दाम भेज दिया!").waitFor();
  const sent = (await order(id)).quote;
  assert.deepEqual([sent.price_inr, sent.days], [15000, 20]);
  assert.deepEqual(sent.artisan, PROFILE);
  report(true, "10 quote confirmed and saved on the same order");

  await customer.getByText("Quote Received").waitFor();
  await customer.getByText("₹15,000").first().waitFor();
  await shot(customer, "11-quote");
  await bilingual(customer, "11-quote");
  report(true, "11 the customer sees the quote");
  const showsWho = () => customer.getByText(PROFILE.name).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
  report(await showsWho(), "11b and who gave it");
  await customer.getByRole("button", { name: "Accept" }).click();
  await customer.waitForURL(`**/accept/${id}`);
  await customer.getByRole("button", { name: /हाँ \(Accept\)|Yes, I accept/ }).click();
  await shot(customer, "12-accept");
  await bilingual(customer, "12-accept");
  await customer.getByRole("button", { name: /हाँ, स्वीकार करें|Yes, accept/ }).click();
  await customer.waitForURL(`**/passport/${id}`);
  report((await order(id)).status === "accepted", "12 the customer accepts");
  await customer.getByAltText("Order verification QR code").waitFor();
  await customer.waitForTimeout(1000);
  await shot(customer, "13-passport");
  await bilingual(customer, "13-passport");
  report(await showsWho(), "13a the passport names the artisan");
  report((await broken(customer)).length === 0, "13 QR passport page", `/passport/${id}`);

  const again = customer.getByRole("button", { name: "Order this design again" }); // customer-reorder.patch
  if (await again.count()) {
    await again.click();
    await customer.waitForURL("**/request");
    await customer.fill("#budget", "21000");
    await customer.fill("#deadline", "45");
    await customer.fill("#customer-name", "Asha Verma");
    await customer.fill("#customer-city", "Lucknow");
    const nextReply = customer.waitForResponse((r) => r.url().endsWith("/api/orders"));
    await customer.getByRole("button", { name: "Request Quote" }).click();
    const next = await (await nextReply).json();
    const old = await order(id);
    report(next.id !== id && next.chart_id === old.chart_id && next.status === "requested" && old.status === "accepted" && old.budget_inr === 18000,
      "14 order again: a new order, the old one is unchanged", next.id);
  } else {
    report(false, "14 order again", "no button on the passport yet");
  }

  const visitor = await (await launch()).newPage(phone);
  await visitor.goto(`${APP}/passport/${id}`);
  await visitor.getByText("Confirmed").waitFor({ timeout: 15_000 });
  report(true, "13b the QR address works for a new visitor");
  await visitor.context().browser().close();
} catch (error) {
  report(false, "stopped", error.message.slice(0, 600));
} finally {
  await customerBrowser.close();
  await artisanBrowser.close();
}
console.log(`\n${failed} failed. Pictures: ${folder}`);
process.exit(failed ? 1 : 0);
