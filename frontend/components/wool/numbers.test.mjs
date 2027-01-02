// node --test components/wool/numbers.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { englishColour, partName, readAmount, showKg, showMoney, stepKg, toField } from "./numbers.ts";

const kg = (text) => readAmount(text, 3, 1, 1_000_000);

test("kilos become whole grams, in both kinds of digits", () => {
  for (const [text, grams] of [["2.5", 2500], ["२.५", 2500], [" 0.001 ", 1], [".5", 500], ["5.", 5000], ["1,000", 1_000_000], ["4.100", 4100], ["8.07", 8070], ["1.0050", 1005]]) assert.equal(kg(text), grams, text);
});
test("anything unclear is not guessed", () => {
  for (const text of ["", ".", "0", "2,5", "1,00", "2.5.1", "-1", "2e3", "0.0005", "1000.001", "two", "1 kg"]) assert.equal(kg(text), null, text);
});
test("rupees become whole paise", () => {
  const rupees = (text) => readAmount(text, 2, 0, 100_000_000);
  for (const [text, paise] of [["450", 45000], ["450.50", 45050], ["₹1,00,000", 10_000_000], ["0", 0], ["0.07", 7]]) assert.equal(rupees(text), paise, text);
  assert.equal(rupees("4.505"), null);
});
test("every gram survives going into the field and back", () => {
  for (let grams = 1; grams < 1_000_000; grams += 37) assert.equal(kg(toField(grams, 3)), grams);
});
test("the - and + buttons stay inside the limits", () => {
  assert.equal(stepKg("", 500), "0.5");
  assert.equal(stepKg("2.25", 500), "2.75");
  assert.equal(stepKg("0.3", -500), "0");
  assert.equal(stepKg("1000", 500), "1000");
});
test("shown amounts", () => {
  assert.equal(showKg(12450), "12.45");
  assert.equal(showMoney(15000050), "₹1,50,000.50");
});
test("split colours get a letter, others do not", () => {
  const maroon = (part) => ({ material: "wool", colour: "Maroon", part });
  assert.equal(partName(maroon(0), [maroon(0)]), "");
  assert.equal(partName(maroon(0), [maroon(0), maroon(1)]), " A");
  assert.equal(partName(maroon(1), [maroon(1)]), " B");
});
test("Hindi colour names match the charts", () => {
  const words = { dark: "गहरा", brown: "भूरा" };
  assert.equal(englishColour(" गहरा  भूरा ", words), "dark brown");
  assert.equal(englishColour("प्याज़ी", words), "प्याज़ी");
});
