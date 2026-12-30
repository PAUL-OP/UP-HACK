// The whole voice step with the REAL Sarvam service. Started by: run.mjs --live
// Needs SARVAM_API_KEY in backend/.env, and ffmpeg. Costs a little credit.
//
// The speech is SYNTHETIC: Sarvam speaks a sentence, and Chrome "hears" it as
// its microphone. This is not a test with a person or with a real phone.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { chromium } from "playwright-core";

const offset = Number(process.env.PORT_OFFSET || 0); // the same as in run.mjs
const API = `http://localhost:${8123 + offset}`;
const REAL = `http://localhost:${3123 + offset}`;
const START = "बोलने के लिए दबाएँ";
const STOP = "बोल लिया? फिर दबाएँ";

const post = (url, body) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const PROFILE = { name: "जाँच कारीगर", place: "भदोही", experience_years: 15 };
const seconds = (from) => ((Date.now() - from) / 1000).toFixed(1);

/** Make a WAV file of the sentence, with a little silence before it. */
async function record(name, text) {
  const reply = await post(`${API}/api/voice/speak`, { text, language: "hi" });
  assert.equal(reply.status, 200, "Sarvam did not speak");
  const file = resolve(`${name}.wav`);
  const made = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "pipe:0", "-af", "adelay=400:all=1,apad=pad_dur=2", "-ar", "48000", "-ac", "1", file],
    { input: Buffer.from(await reply.arrayBuffer()) });
  assert.equal(made.status, 0, "ffmpeg is needed for this test");
  const size = Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).stdout);
  return { file, ms: size * 1000 };
}

/** A browser that hears this recording as its microphone. */
const hearing = (file) => chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }),
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${file}%noloop`],
});

/** Say each sentence on the quote screen, one browser per sentence. */
async function quote(id, sentences, check) {
  for (const [index, sentence] of sentences.entries()) {
    const speech = await record(`speech-${id}-${index}`, sentence.say);
    const browser = await hearing(speech.file);
    try {
      const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
      page.setDefaultTimeout(35_000);
      await page.addInitScript((p) => localStorage.setItem("kalasetu-artisan-profile", p), JSON.stringify(PROFILE));
      await page.goto(`${REAL}/artisan/${id}/quote`);
      const answer = page.waitForResponse((r) => r.url().endsWith("/api/voice/quote"));
      await page.getByRole("button", { name: START }).click();
      await page.getByRole("button", { name: STOP }).waitFor();
      await page.waitForTimeout(speech.ms - 1200);
      await page.getByRole("button", { name: STOP }).click();
      const stopped = Date.now();
      const heard = await (await answer).json();
      console.log(`      said:  ${sentence.say}\n      heard: ${heard.transcript}\n      found: ${heard.price_inr} / ${heard.days}, ${seconds(stopped)} s after stopping`);
      assert.deepEqual([heard.price_inr, heard.days], sentence.find);
      await check(page, sentence);
    } finally {
      await browser.close();
    }
  }
}

mkdirSync("screenshots", { recursive: true });
let failed = 0;
async function test(name, body) {
  try {
    await body();
    console.log("ok   ", name);
  } catch (error) {
    failed++;
    console.log("FAIL ", name, "\n     ", error.message.slice(0, 500));
  }
}
const newOrder = async () => (await (await post(`${API}/api/orders`, { chart_id: process.env.CHART_ID, budget_inr: 18000, deadline_days: 30 })).json()).id;
const saved = async (id) => (await fetch(`${API}/api/orders/${id}`)).json();

console.log("Kind of test: SYNTHETIC speech, real Sarvam, desktop Chrome\n");

/** Speak one answer on the profile screen. The other questions are typed. */
async function answer(field, say, find) {
  const speech = await record(`speech-${field}`, say);
  const browser = await hearing(speech.file);
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    page.setDefaultTimeout(35_000);
    await page.goto(`${REAL}/artisan/profile`);
    for (const [other, text] of [["name", "रामलाल"], ["place", "भदोही"]]) {
      if (other === field) break;
      await page.fill(`[name=${other}]`, text);
      await page.getByRole("button", { name: "आगे" }).click();
    }
    const reply = page.waitForResponse((r) => r.url().endsWith("/api/voice/answer"));
    await page.getByRole("button", { name: START }).click();
    await page.getByRole("button", { name: STOP }).waitFor();
    await page.waitForTimeout(speech.ms - 1200);
    await page.getByRole("button", { name: STOP }).click();
    const heard = await (await reply).json();
    console.log(`      said:  ${say}\n      heard: ${heard.transcript}\n      found: ${heard.text}`);
    assert.equal(heard.text, find);
    await page.waitForFunction(([name, text]) => document.querySelector(`[name=${name}]`)?.value === text, [field, find]);
  } finally {
    await browser.close();
  }
}

await test("spoken profile: name, place and years", () => Promise.all([
  answer("name", "मेरा नाम रामलाल यादव है", "रामलाल यादव"),
  answer("place", "मैं भदोही से हूँ", "भदोही"),
  answer("years", "पंद्रह साल", "15"),
]));

await test("voice quote reaches the order, both numbers are read aloud", async () => {
  const id = await newOrder();
  await quote(id, [{ say: "साढ़े पंद्रह हज़ार रुपये, पच्चीस दिन", find: [15500, 25] }], async (page) => {
    await page.getByText("₹15,500", { exact: true }).waitFor();
    const tapped = Date.now();
    await page.getByRole("button", { name: "सुनें" }).click();
    await page.getByRole("button", { name: "बंद करें" }).waitFor();
    console.log(`      reading aloud started after ${seconds(tapped)} s`);
    await page.screenshot({ path: "screenshots/live-confirm.png", fullPage: true });
    assert.equal((await saved(id)).status, "requested");
    await page.getByRole("button", { name: "हाँ" }).click();
    await page.getByText("दाम भेज दिया!").waitFor();
  });
  const { price_inr, days } = (await saved(id)).quote;
  assert.deepEqual({ price_inr, days }, { price_inr: 15500, days: 25 });
});

await test("extra charge: asks for the full price, sends nothing", async () => {
  const id = await newOrder();
  await quote(id, [{ say: "पंद्रह हज़ार रुपये, भाड़ा दो हज़ार रुपये अलग, बीस दिन", find: [null, 20] }], async (page) => {
    await page.getByText("सब खर्च मिलाकर").waitFor();
  });
  assert.equal((await saved(id)).quote, null);
});

process.exit(failed ? 1 : 0);
