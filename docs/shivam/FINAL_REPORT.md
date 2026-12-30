# Final report: Shivam's part, 31 Dec 2026

## Done
| Phase | State |
|---|---|
| 1. Hindi and English for the whole site | PASS on artisan pages. Customer pages: tested patch, waiting for Arihant |
| 2. Artisan profile by voice or typing | PASS |
| 3. Customer on the order, artisan on the quote | PASS on the artisan side and in the API. Customer pages: tested patch, waiting for Arihant |
| 4. Artisan home page and links | PASS. Both linked pages open |
| 5. Marketplace | Not built. AGENTS.md does not include it, and most parts need a login. See `marketplace-plan.md` |

## Tests, 31 Dec 2026
| Suite | Passed | Failed |
|---|---|---|
| Backend | 1462 | 0 |
| Frontend unit tests | 17 | 0 |
| Browser, with a stand-in for Sarvam | 34 | 0 |
| Browser, real Sarvam, synthetic speech | 3 | 0 |
| Whole flow with both patches, real Sarvam | 22 | 1: live motif, no Gemini key here |

One build in this night failed on Google Fonts and passed when repeated. `run.mjs` now
tries a second time. Screenshots are in `screenshots/`; the people in them are made up.

**Not tested:** phones, other speakers, Supabase, the deployed site.

## Start it
See "Test with your own voice" in `testing.md`.

---

# 30 December 2026 (history)

> Written in the morning. Pull request 2 has since been merged. For the evening
> integration test see `release-audit.md`.

- **Pull request:** https://github.com/PAUL-OP/UP-HACK/pull/2 (open, no conflicts,
  Arihant asked to review, not merged)
- **Branch:** https://github.com/PAUL-OP/UP-HACK/tree/shivam/voice
- **Abstract:** `docs/ABSTRACT.pdf` (3 pages), `docs/ABSTRACT.md`

## Is the assignment complete?

**Not yet.** An artisan can open an order, hear it in Hindi, speak a quote, check
it and send it without typing. This was shown in desktop Chrome with
computer-made speech and the real Sarvam. Later the same morning Shivam spoke
seven sentences with the real Sarvam, and all seven gave the expected result.
**It has not been tried on a phone, or with any other speaker.**

## After waking up

1. [x] Test your own voice: seven sentences, all as expected (30 Dec). Next, ask
       two or more other people. Table: `testing.md`, "Test with your own voice".
2. [ ] Test on an Android phone with a USB cable: `testing.md`, "Test on a phone".
3. [ ] Listen to the Hindi voice and choose the clearest one.
4. [ ] Send `issues-for-team.md` to Pranjal, Arihant and Lakshya.
5. [ ] Ask Arihant to review pull request 2.
6. [ ] Check on Unstop whether the abstract needs a template. I searched the web
       and found none.
7. [ ] Before submitting, update the table in section 5 of the abstract, and
       export the PDF again.

## Each responsibility

| Responsibility | Status |
|---|---|
| Request list, detail and quote screens | PASS |
| ListenButton: reads the request in Hindi | PASS. Nobody has judged how it sounds |
| MicButton: returns price and days | PASS with computer-made speech |
| Confirm with large numbers, हाँ / नहीं | PASS |
| Typed way for every voice step | PASS |
| Hindi and English text | PASS |
| Abstract, 2 to 3 pages | PASS |
| A person speaking: one speaker, seven sentences | PASS |
| Other speakers, accents, artisans, loom noise | NOT TESTED |
| Android, iPhone | NOT TESTED |
| Inside the team's app | BLOCKED: no Next.js app yet |
| Real chart and carpet size on screen | BLOCKED: not in orders |
| Customer to artisan, whole flow | BLOCKED: chart API, customer screens, QR page |

More detail: `release-audit.md`.

## Done overnight

- Checked that every live test used the key now in `backend/.env`, and ran them
  again.
- Fixed one more group of everyday mistakes: "डिलीवरी चार्ज लगेगा" and "भाड़ा बता
  दूंगा" were accepted as a full price.
- Checked that Ctrl+C stops the manual test servers.
- Ran the team's flow on a merged copy: one order kept its id from request to
  accept. The chart step answers 404.
- Added target users, method, checks, limits and future scope to the abstract.
- Committed, pushed and opened the pull request.

## Tests

| Suite | Passed | Failed |
|---|---|---|
| Backend | 1060 | 0 |
| Backend merged with `pranjal/motif` and `lakshya/chart` | 1143 | 0 |
| Frontend unit tests | 14 | 0 |
| Browser, phone and desktop size, with accessibility checks | 28 | 0 |
| Type check, two production builds | passed | |

Nothing was skipped. **Not performed:** other speakers, phones, Supabase,
deployment.

## Real Sarvam

| Check | Result |
|---|---|
| Your seven sentences, five audio formats each | 35 of 35 as expected |
| `check_live`, eight sentences | 24 of 24 as expected |
| Whole flow in Chrome, eight runs | 15 of 16. Once "बीस दिन" was heard as "20-3"; the app asked again |
| Making audio | 0.3 to 0.7 s, once 2 to 3 s |
| Listening | 0.2 to 0.4 s |
| Wrong key | 403, and the screen offers typing |

All of this is computer-made speech.

**Human speech:** Shivam spoke the same seven sentences by hand, 7 of 7 as
expected. One speaker and seven cases are far too few for an accuracy figure.

## Commits

| Commit | Message |
|---|---|
| `3381b54` | voice: read Hindi and English number words |
| `39db388` | voice: find the full price and the days, ask again when unclear |
| `95cf8dc` | voice: add Sarvam speech and the two voice endpoints |
| `799e835` | voice: add a check with the real Sarvam service |
| `d45a044` | artisan: add Hindi and English text |
| `6cf05c6` | artisan: add listen, microphone, typed form and confirm components |
| `bdc5632` | artisan: add request list, detail and quote screens |
| `dd96c56` | artisan: add browser tests |
| `46b2daf` | docs: add project abstract |
| `d0790c3` | docs: add voice test report, release audit, team issues and status |

Two small commits for this report come after them. `00735fb` changed only a
timestamp, by mistake. The next one adds the report. Later commits
record new test results. The work was done during this
night and committed at its end, so the commit times are close together.

## Start the artisan screens

In PowerShell:

    cd "D:\UP WALA HACK\UP-HACK\frontend\components\voice\browser-tests"
    $env:TEST_APP_DIR = "D:\UP WALA HACK\_browser-test-app"
    $env:BACKEND_DIR = "D:\UP WALA HACK\_test-integration\backend"
    $env:PYTHON = "D:\UP WALA HACK\UP-HACK\backend\.venv\Scripts\python.exe"
    node run.mjs --live --serve

Then open http://localhost:3123/artisan. Ctrl+C stops it.
