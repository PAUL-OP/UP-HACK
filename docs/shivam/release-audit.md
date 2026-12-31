# Release audit: Shivam's part, 30 Dec 2026

**PASS** ran and worked. **BLOCKED** needs someone else's part.
**NOT TESTED** nobody ran it. "Fake" means the stand-in for Sarvam.

## Integration test, 30 Dec 2026, evening

All four branches merged in a separate worktree, real app, real backend, real
Sarvam, synthetic speech, phone size, one order from start to end:

| Step | Result | Note |
|---|---|---|
| 1 Upload a photo | PASS | |
| 2 AI finds and cleans the motif | NOT TESTED live | No Gemini key here. The app returned its saved sample and said so |
| 3 Customer confirms the motif | FAIL | The picture does not load (Arihant, A2). The button works |
| 4 Carpet design | PASS on the server | The customer's link to it is broken (A2) |
| 5 Knots and wool | PASS | 322,560 knots, 13.0 kg, estimate |
| 6 Request | PASS | The status page then floods the server (A1) |
| 7 Artisan receives it | PASS, without the design | `chart` is null (Pranjal, P1) |
| 8 Read aloud in Hindi | PASS | |
| 9, 10 Speak and confirm | PASS | 15,000 and 20 days, nothing sent before हाँ |
| 11, 12 Customer sees and accepts | PASS | |
| 13 QR passport | PASS | Wool shows 0.0 kg because of P1 |
| Same order id all the way | PASS | |

With a small patch in a throwaway copy, everything passed except step 2. The fixes are
in the app now, and the patch file is deleted.

| Suite on the merged code | Passed | Failed |
|---|---|---|
| Backend | 1317 | 0 |
| Frontend unit tests | 14 | 0 |
| Browser, on a copy of the real app | 28 | 0 |
| Type check, production build | passed | One earlier build failed on Google Fonts (A3) |
| ESLint | | 3 errors in an old test script, since deleted (A7), none in Shivam's files |

The table below is from the morning, before the other branches were ready.

## Requirements

| Requirement | Result | Evidence or reason |
|---|---|---|
| Request list, detail, quote screens | PASS | Browser tests, phone and desktop size |
| The same screens inside the team's app | BLOCKED | No Next.js app in the repo (Arihant) |
| ListenButton reads the request in Hindi | PASS | Browser with fake; real Sarvam made the audio |
| ...clear to a Hindi speaker | NOT TESTED | Somebody has to listen |
| MicButton returns price and days | PASS | Chrome, real Sarvam, synthetic speech |
| ...with a person speaking | PASS, small test | One speaker (Shivam), seven sentences, real Sarvam, all as expected. By hand, reported by Shivam |
| ...with other speakers, accents, artisans, loom noise | NOT TESTED | |
| ...on Android, on iPhone | NOT TESTED | Steps in `testing.md` |
| Confirm screen, large numbers, हाँ / नहीं | PASS | Browser |
| Hear the numbers, record again, correct by typing | PASS | Browser |
| Nothing sent before हाँ, double tap sends once | PASS | Browser |
| Quote goes to the right order | PASS | Browser: moving between two orders; wrong reply refused |
| A failed send never shows success | PASS | Browser: error, lost reply, wrong reply |
| Typed way for every voice step | PASS | Browser |
| Missing or partial price is asked again | PASS | pytest and real Sarvam, for the costs the rules know. They cannot know every sentence |
| Contrast, labels, 44 px buttons | PASS | axe in the browser tests |
| Timeouts, messages, fallbacks | PASS | Browser and pytest |
| Orders sent at the same moment are kept | FAIL | `store.py` loses them (Pranjal, P1) |
| Artisan sees the real chart | BLOCKED | `chart` is always null (P2); chart API missing (L1) |
| Artisan sees the carpet size | BLOCKED | Not in the contract (P3) |
| Orders in Supabase | NOT TESTED | No Supabase project was used |
| Customer to artisan, whole flow | BLOCKED | Customer screens and chart are missing |
| Abstract, 2 to 3 pages | PASS | `docs/ABSTRACT.pdf` |
| **Done when: a quote without typing** | **PARTLY** | Whole flow PASS in desktop Chrome with synthetic speech. Price and days PASS with one human speaker. NOT TESTED on a phone |

## Independent review

One reviewer checked the code three times, each time with new sentences.

| Round | New sentences | Partial or wrong price accepted | Then |
|---|---|---|---|
| 1 | 187 | 36 | Rule reversed: a named cost blocks the price unless it is clearly included |
| 2 | 120 | 6 | "फ्री नहीं", costs left for later |
| 3 | 60, plus 14 aimed at a weak spot | 1, plus 10 | "डिलीवरी चार्ज", "भाड़ा बता दूंगा" |

All of these are fixed and have tests. But every round found something new, so
expect more in real use. The confirm screen is the real protection: the artisan
sees and can hear "पूरा दाम" before हाँ. Round 1 also found a misleading message
after a lost reply and weak spots in the browser tests, which are fixed too.

## Test totals

| Suite | Passed | Failed | Skipped |
|---|---|---|---|
| Backend, `shivam/voice` | 1060 | 0 | 0 |
| Backend merged with `pranjal/motif` and `lakshya/chart` | 1143 | 0 | 0 |
| Frontend unit tests | 14 | 0 | 0 |
| Type check, two production builds | passed | | |
| Browser, phone and desktop size, with axe | 28 | 0 | 0 |
| Browser with real Sarvam, last run | 2 | 0 | 0 |

**Blocked:** the screens inside the team's app, the chart, the customer flow, the
QR page. **Not performed:** other speakers, phones, Supabase,
deployment.

By hand: one speaker, seven sentences with the real Sarvam, 7 as expected.

The number of tests says nothing about how well real speech is understood.

## Commits and pull request

See `FINAL_REPORT.md` and https://github.com/PAUL-OP/UP-HACK/pull/2.

**Ready to review:** yes. **Ready to demo on a phone:** not until the phone test.
