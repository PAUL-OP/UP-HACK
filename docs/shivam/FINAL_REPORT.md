> History, 31 December 2026. Since then the marketplace is online, and the app was added: see `pwa.md`, `testing.md` and `docs/status/shivam.md`.

# Final report: Shivam's part, 31 Dec 2026

## The marketplace, branch `shivam/marketplace` (not in pull request 8)

Artisans and customers have accounts. Artisans publish a shop, products and workshops.
Customers find them, order, bargain, follow the work, review and order again.
State of every requirement: `marketplace-plan.md`. Setup and demo: `marketplace-setup.md`.

**It works on this laptop. It is not on the internet.** There is no Supabase project for it yet.

| What was run, 31 Dec | Real | Stand-in | Result |
|---|---|---|---|
| Marketplace in Chrome, a separate login for each person: the three demo flows, refused access, login and new password, old phone data, no server, 320 to 1280 px in both languages, contrast | Screens, backend, Postgres, access rules | Supabase login and file server, Sarvam | 14 of 14 |
| Older artisan tests in Chrome | Screens, backend | Sarvam | 37 of 37 |
| Backend, with 23 marketplace tests: migration up and down twice, access rules attacked directly, two people at once | Postgres, access rules | Supabase login and file server, Sarvam | 1492 of 1492 |
| The original flow without accounts, in the version with accounts switched on | Everything, with real Sarvam and computer-made speech | - | 29 of 30. The other one is the live motif: no Gemini key here |
| Frontend unit tests, type check, production build | - | - | 20 of 20, passed |

There were 41 older artisan tests. Five tested the shop and products kept only on the phone. The
account version replaced these, so one new test and the marketplace tests took their place.

**NOT TESTED:** a real Supabase project (login, emails, photo storage), phones, Safari and
Firefox, a person speaking the shop text, the deployed site, many users at once.

**BLOCKED:** marketplace orders in group wool buying (Lakshya has not been asked). Going public
(Pranjal has to run the migration).

Pictures: `screenshots/marketplace/`. All people, shops and orders in them are made up.
Pictures that showed the four removed rug motifs are deleted.

---

# Pull request 8

> History. The three patches named below are now in the app, so the patch files are deleted.

- **Pull request:** https://github.com/PAUL-OP/UP-HACK/pull/8 (not merged by me)
- **Branch:** https://github.com/PAUL-OP/UP-HACK/tree/shivam/voice

IMPLEMENTED works in the app. PROTOTYPE works, but only in one browser. BLOCKED needs
something from another part. NOT TESTED nobody ran it.

## What is done
| Part | State |
|---|---|
| EN / हिन्दी on every artisan page, kept after a reload | IMPLEMENTED |
| EN / हिन्दी on the customer pages | Tested patch, waiting for Arihant |
| New artisan home page and the same look on all artisan screens | IMPLEMENTED |
| Profile by voice or typing, sent with each quote | IMPLEMENTED |
| Customer's name on the order, artisan on customer pages | Artisan side IMPLEMENTED. Customer side: tested patch, waiting for Arihant |
| Schemes and melas (Pranjal) | IMPLEMENTED by Pranjal, linked and checked. All five official links answered |
| Group wool buying (Lakshya) | IMPLEMENTED by Lakshya, linked and checked with real accepted orders. Sample prices |

I left out a second navigation bar at the bottom: the home page is one screen with
everything on it, and the header is on every page.

## Marketplace
| Module | State |
|---|---|
| A. Storefront, B. Product catalogue, H. Workshops and apprentices | PROTOTYPE |
| C. Customer marketplace | BLOCKED: no login, no shared storage |
| D. Negotiation | PARTLY: the artisan can change the price until it is accepted |
| E. Weaving progress | BLOCKED: no such status in the API |
| F. Favourite artisans | BLOCKED: no stable artisan id |
| G. Order again | Tested patch, waiting for Arihant |
| I. Reviews | BLOCKED: no customer login, no finished status |

Why, and what would unblock it: `marketplace-plan.md`.

## Tests, 31 Dec 2026
| Suite | Speech | Passed | Failed |
|---|---|---|---|
| Backend | - | 1469 | 0 |
| Frontend unit tests | - | 20 | 0 |
| Browser, five widths, two languages, accessibility | Stand-in for Sarvam | 41 | 0 |
| Browser | Real Sarvam, computer-made | 3 | 0 |
| Whole flow with the three patches | Real Sarvam, computer-made | 29 | 1: live motif, no Gemini key here |

Type check, lint of my files and two production builds passed.

**NOT TESTED:** phones, other speakers, the new profile and description steps with a human
voice, Supabase, the deployed site.

Found and fixed on the way: the language switch covered the logo on customer pages on a
phone; "am" stayed English in a Hindi time; the browser tests kept every window open and
ran out of memory; a long customer name ran off a 320 px screen; text typed while a
recording was being read was lost in the storefront and product forms.

## Commits of this round
- `7424561` feat: let artisans speak a short description of their work
- `d4a4389` feat: clear EN / हिन्दी switch and texts for the new artisan screens
- `b79ec51` feat: new artisan home page and one look for all artisan screens
- `4c02002` feat: storefront and product catalogue prototype, kept in this browser
- `1046e17` test: cover the new artisan screens, five widths and both languages
- and the commit with this report

## Screenshots, in `screenshots/`
People and orders in them are made up.

| Picture | |
|---|---|
| `customer-home-en.png`, `customer-home-hi.png` | Customer home page **with the patch** |
| `customer-sees-artisan-with-patch.png` | Quote on the customer's status page **with the patch** |
| `dashboard-hi.png`, `dashboard-en-desktop.png` | Artisan home page |
| `profile-hi.png`, `storefront-hi.png`, `catalogue-hi.png` | Profile, storefront, products |
| `wool-hi.png`, `schemes-hi.png` | Lakshya's and Pranjal's pages |

## Start it
See "Test with your own voice" in `testing.md`. Then:

| Page | Address |
|---|---|
| Customer | http://localhost:3000 |
| Artisan | http://localhost:3000/artisan |
| Storefront, products (prototype) | http://localhost:3000/artisan/shop, `/artisan/products` |
| Wool, schemes | http://localhost:3000/artisan/wool, `/artisan/opportunities` |

There is no customer marketplace address: that part is blocked.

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
