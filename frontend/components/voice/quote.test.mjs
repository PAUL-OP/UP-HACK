// Run from the frontend folder, no packages needed (Node 22.18 or newer):
//   node --test components/voice/quote.test.mjs
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import * as quote from "./quote.ts";
import { MAX_PRODUCTS, readNote, readPrice, readProducts, readShop, readSize } from "./shop.ts";

const { MAX_DAYS, MAX_PRICE_INR, MIN_PRICE_INR, fill, formatNumber, isConfirmed, mergeDraft, readProfile, readText, readTypedNumber, readYears, whatToAsk } = quote;

const load = (name) =>
  JSON.parse(readFileSync(new URL(`../../messages/${name}.json`, import.meta.url), "utf8"));

test("we ask only for what is missing", () => {
  assert.equal(whatToAsk({ price: null, days: null }), "both");
  assert.equal(whatToAsk({ price: 15000, days: null }), "days");
  assert.equal(whatToAsk({ price: null, days: 20 }), "price");
});

test("price and days can be said one at a time", () => {
  const none = { price: null, days: null };
  const price = mergeDraft(none, { price: 15000, days: null });
  assert.deepEqual(price, { price: 15000, days: null });
  assert.deepEqual(mergeDraft(price, { price: null, days: 20 }), { price: 15000, days: 20 });
  const days = mergeDraft(none, { price: null, days: 20 });
  assert.deepEqual(mergeDraft(days, { price: 15000, days: null }), { price: 15000, days: 20 });
});

test("a follow-up fills only the field we asked for", () => {
  assert.deepEqual(mergeDraft({ price: 15000, days: null }, { price: 500, days: 20 }), { price: 15000, days: 20 });
  assert.deepEqual(mergeDraft({ price: null, days: 20 }, { price: 15000, days: 2 }), { price: 15000, days: 20 });
});

test("hearing nothing changes nothing, so a rejected quote cannot come back", () => {
  for (const known of [{ price: 15000, days: 20 }, { price: 15000, days: null }, { price: null, days: null }]) {
    assert.equal(mergeDraft(known, { price: null, days: null }), known); // the same object
  }
});

test("an answer to the wrong question changes nothing", () => {
  const price = { price: 15000, days: null };
  for (const heard of [120, 16000]) {
    assert.deepEqual(mergeDraft(price, { price: heard, days: null }), price);
  }
  const days = { price: null, days: 20 };
  assert.deepEqual(mergeDraft(days, { price: null, days: 5 }), days);
  assert.deepEqual(mergeDraft(days, { price: null, days: null }), days);
});

test("only the right order with the right numbers counts as sent", () => {
  const good = { id: "a", status: "quoted", quote: { price_inr: 15000, days: 20 } };
  assert.equal(isConfirmed(good, "a", 15000, 20), true);
  for (const reply of [
    null, {}, { ...good, id: "b" }, { ...good, status: "requested" }, { ...good, quote: null },
    { ...good, quote: { price_inr: 1500, days: 20 } }, { ...good, quote: { price_inr: 15000, days: 2 } },
  ]) {
    assert.equal(isConfirmed(reply, "a", 15000, 20), false);
  }
});

test("typed numbers", () => {
  for (const text of ["15000", "15,000", "₹15,000", " १५००० "]) {
    assert.equal(readTypedNumber(text, MIN_PRICE_INR, MAX_PRICE_INR), 15000);
  }
  for (const text of ["", "0", "-5", "1.5", "abc", "1e5", "10000001"]) {
    assert.equal(readTypedNumber(text, MIN_PRICE_INR, MAX_PRICE_INR), null, text);
  }
  assert.equal(readTypedNumber("730", 1, MAX_DAYS), 730);
  assert.equal(readTypedNumber("731", 1, MAX_DAYS), null);
});

test("a name or place has letters and no numbers", () => {
  assert.equal(readText("  रामलाल   यादव "), "रामलाल यादव");
  assert.equal(readText("Sant Kabir Nagar, U.P."), "Sant Kabir Nagar, U.P.");
  assert.equal(readText("अ".repeat(80)), "अ".repeat(80));
  for (const text of ["", "   ", "अ".repeat(81), "Ram 9876543210", "मकान १२"]) assert.equal(readText(text), null, text);
});

test("years of experience are whole and from 0 to 80", () => {
  for (const [text, years] of [["0", 0], ["15", 15], ["१५", 15], ["80", 80]]) assert.equal(readYears(text), years);
  for (const text of ["", "-1", "81", "2.5", "पंद्रह", "1e1"]) assert.equal(readYears(text), null, text);
});

test("a damaged saved profile counts as no profile", () => {
  const good = { name: "रामलाल", place: "भदोही", experience_years: 15 };
  assert.deepEqual(readProfile(JSON.stringify({ ...good, phone: "98765" })), good); // nothing else is kept
  for (const raw of ["", "{", "null", "[]", "5", JSON.stringify({ ...good, name: "" }), JSON.stringify({ ...good, place: 5 }),
    JSON.stringify({ ...good, experience_years: -1 }), JSON.stringify({ ...good, experience_years: "15" })]) {
    assert.equal(readProfile(raw), null, raw);
  }
});

test("texts for the storefront: no phone numbers, not too long", () => {
  assert.equal(readNote("  मेरे पिता   से सीखा "), "मेरे पिता से सीखा");
  assert.equal(readNote(""), "");
  assert.equal(readNote("5 रंग, 20 दिन, 2026"), "5 रंग, 20 दिन, 2026");
  for (const text of ["क".repeat(301), "98765 43210", "९८७६५४३२१०", "987-654-3210"]) assert.equal(readNote(text), null, text);
});

test("size and price of a product can be empty, but not wrong", () => {
  assert.deepEqual(readSize("", ""), [null, null]);
  assert.deepEqual(readSize("5", "७"), [5, 7]);
  for (const [w, l] of [["5", ""], ["", "7"], ["0", "7"], ["5", "51"], ["x", "7"]]) assert.equal(readSize(w, l), undefined);
  assert.equal(readPrice(""), null);
  assert.equal(readPrice("15000"), 15000);
  for (const text of ["5", "-1", "abc"]) assert.equal(readPrice(text), undefined);
});

test("a damaged storefront or product does not break the page", () => {
  assert.equal(readShop("{"), null);
  assert.equal(readShop("[]"), null);
  assert.deepEqual(readShop(JSON.stringify({ craft: "x", story: 5, photo: "javascript:alert(1)", custom: "yes", phone: "1" })),
    { craft: "other", story: "", photo: null, custom: false, workshop: false, apprentice: false });
  assert.equal(readProducts("null"), null);
  const good = { id: "a", name: "कालीन", text: "", craft: "knotted", material: "wool", width_ft: 5, length_ft: 7, price_inr: 15000, custom: true, past: false, photo: null };
  assert.deepEqual(readProducts(JSON.stringify([good, null, { id: "b" }, 7])), [good]);
  assert.equal(readProducts(JSON.stringify(Array(40).fill(good))).length, MAX_PRODUCTS);
});

test("numbers use Indian commas", () => {
  assert.equal(formatNumber(150000), "1,50,000");
  assert.equal(formatNumber(3.25), "3.3");
});

test("fill puts values in and leaves unknown names alone", () => {
  assert.equal(fill("{days} दिन", { days: 20 }), "20 दिन");
  assert.equal(fill("{x}"), "{x}");
});

test("Hindi and English have the same messages with the same values", () => {
  const hi = load("hi");
  const en = load("en");
  assert.deepEqual(Object.keys(hi).sort(), Object.keys(en).sort());
  const names = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const section of Object.keys(hi)) {
    assert.deepEqual(Object.keys(hi[section]).sort(), Object.keys(en[section]).sort(), section);
    for (const key of Object.keys(hi[section])) {
      const [a, b] = [hi[section][key], en[section][key]];
      assert.ok(a.trim() && b.trim(), `${section}.${key}`);
      assert.deepEqual(names(a), names(b), `${section}.${key}`);
    }
  }
});

// ---------- all visible text lives in messages/ (AGENTS.md rule 7) ----------

const sourceFiles = ["../../app/artisan/", "../../app/market/", "../../app/account/", "./", "../market/", "../pwa/", "../../app/offline/"].flatMap((folder) => {
  const base = new URL(folder, import.meta.url);
  return readdirSync(base, { recursive: true })
    .filter((name) => /\.tsx?$/.test(name) && !/browser-tests|^(wool|opportunities)/.test(name)) // teammates' pages
    .map((name) => ({ name, text: readFileSync(new URL(name.replaceAll("\\", "/"), base), "utf8") }));
});
// Comments may use Hindi examples; the screen never shows them.
const withoutComments = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** Words in the code that a person would see or hear. Plain patterns, so a review is still needed. */
function writtenText(source) {
  const code = withoutComments(source)
    .replace("/[०-९]/g", "") // typed Hindi digits
    .replace(/className=(\{`[^`]*`\}|"[^"]*")/g, "");
  const words = String.raw`[^<>{}()=;"\x60]*[A-Za-z]{2,}[^<>{}()=;"\x60]*`;
  const patterns = [
    /[\u0900-\u097f]+/g, // any Hindi
    /["'][A-Z][a-z]+(?:[ .,:!?…][^"']*)?["']/g, // "Yes", "Send quote"
    /\b(?:aria-label|title|alt|placeholder|label|message|text)=\{?["'][^"']+["']/g,
    new RegExp(`(?<![=\\s])>(?!\\s*:)(${words})<`, "g"), // <p>Send</p>
    new RegExp(`(?<![=\\s])>(${words})\\{`, "g"), // <p>Price: {x}
    new RegExp(`\\}(${words})</`, "g"), // {x} days</p>
  ];
  const found = patterns.flatMap((pattern) => [...code.matchAll(pattern)].map(([hit]) => hit));
  for (const [whole] of code.matchAll(/`[^`]*`/g)) {
    const text = whole.replace(/\$\{[^}]*\}/g, "§");
    if (/§ [A-Za-z]{2,}|[A-Za-z]{2,}:? §/.test(text)) found.push(whole); // `${n} days`
  }
  return found;
}

test("no visible text is written in the code", () => {
  assert.ok(sourceFiles.length >= 14, "the scan must find the screens");
  const found = sourceFiles.flatMap(({ name, text }) => writtenText(text).map((hit) => `${name}: ${hit}`));
  assert.deepEqual(found, []);
});

test("the scan finds text that is written in the code", () => {
  for (const bad of [
    "<p>Send quote</p>", "<p>Price: {x}</p>", "<p>{x} days</p>", '<p>{"Send quote"}</p>', "<p>Hello<br /></p>",
    '<p>{a ? "Yes" : "No"}</p>', "<p>{`${n} days`}</p>", '<img alt="carpet" />', "<img alt='carpet' />",
    '<img alt={"carpet"} />', '<Problem message="failed" />', "<p>नमूना</p>", 'return { transcript: "नमूना" };',
  ]) {
    assert.notDeepEqual(writtenText(bad), [], bad);
  }
  for (const good of ['<p className="text-xl font-bold">{t("yes")}</p>', "// नमूना", "const a = () => { go(); };"]) {
    assert.deepEqual(writtenText(good), [], good);
  }
});

test("every message is used", () => {
  const code = sourceFiles.map((file) => withoutComments(file.text).replace(/name="\w+"/g, "")).join("\n");
  const used = (key) => code.includes(`"${key}"`) || (key.startsWith("booking_") && code.includes("`booking_$"));
  const { artisan, market } = load("hi");
  assert.deepEqual([...Object.keys(artisan), ...Object.keys(market)].filter((key) => !used(key)), []);
});

test("each language uses its own script", () => {
  const en = load("en");
  const hi = load("hi");
  for (const section of Object.keys(en)) {
    for (const key of Object.keys(en[section])) {
      if (["englishShort", "english", "hindi", "appName"].includes(key)) continue; // names, the same in both
      assert.doesNotMatch(en[section][key], /[\u0900-\u097f]/, `${section}.${key}`);
      const text = hi[section][key].replace(/\{\w+\}|\b(QR|JPG|PNG|MB)\b/g, "");
      assert.doesNotMatch(text, /[A-Za-z]/, `${section}.${key}`);
    }
  }
});

test("every text of the menus and the app is used", () => {
  const code = [...sourceFiles.map((file) => file.text), ...["../ui/HeritageChrome.tsx", "../../app/manifest.ts", "../../app/error.tsx", "../../app/not-found.tsx"]
    .map((name) => readFileSync(new URL(name, import.meta.url), "utf8"))].join("\n");
  const unused = ["nav", "pwa"].flatMap((section) => Object.keys(load("en")[section]).filter((key) => !code.includes(`"${key}"`) && !code.includes(`${section}.${key}`)));
  assert.deepEqual(unused, []);
});
