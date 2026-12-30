# Status: Shivam
Updated: 30 Dec 2026, 07:53 PM IST

Pull request 2 is merged. A follow-up pull request from `shivam/voice` fits my screens
into Arihant's app. The "Done when" of AGENTS.md (an artisan can send a quote
without typing) works in the **real merged app** in desktop Chrome with synthetic
speech and the real Sarvam. One person (Shivam) also spoke seven sentences, all as
expected. It is **not yet shown** on a phone or with other speakers.

Morning summary: `docs/shivam/FINAL_REPORT.md`. Full checklist: `docs/shivam/release-audit.md`. Sarvam results and phone steps:
`docs/shivam/testing.md`. Problems for others: `docs/shivam/issues-for-team.md`.

## Done and tested
| Part | Files | Tested with |
|---|---|---|
| Request list, detail, quote, confirm | `frontend/app/artisan/`, `frontend/components/voice/` | 28 browser tests, 14 unit tests |
| Reading aloud and speech to text | `sarvam.py`, `router.py`, `validate.py` in `backend/app/voice/` | pytest, real Sarvam |
| Price and days from speech | `words.py`, `numbers.py`, `meaning.py` | pytest |
| Hindi and English text | `frontend/messages/` | Unit and browser tests |
| Abstract | `docs/ABSTRACT.md`, `docs/ABSTRACT.pdf` | Read as PDF |

Last run, on all four branches merged in a separate worktree:
- `python -m pytest` in `backend/`: 1317 passed. No merge conflicts.
- `node --test components/voice/quote.test.mjs` in `frontend/`: 14 passed.
- `browser-tests/run.mjs` on a copy of the real app: 28 passed. Build and type
  check passed.
- `browser-tests/team-flow.mjs`, customer to QR page: one order kept its id. 5
  checks failed, all in other parts: see `docs/shivam/release-audit.md`.
- Real Sarvam, synthetic speech: 24 of 24 and 35 of 35 clips as expected.
- Test commands and how to start the screens: `docs/shivam/testing.md`.
- Human speech, by hand: one speaker, seven sentences, 7 as expected. This is not
  an accuracy figure.
- **Not tested:** other speakers, any phone, Supabase, live Gemini in the
  full flow, deployment.

## Choices the team should know
- The artisan is asked for the **full** price. When the rules notice a cost on
  top, an instalment, a daily rate, a discount or two prices, they ask again.
- `POST /api/voice/quote` accepts an optional field `asked_for`. `schemas.py` is
  unchanged.
- If the reply to हाँ is lost, the screen says it is not sure the quote was sent.
- I added files outside my four folders: `docs/ABSTRACT.*`, `docs/shivam/` and
  `backend/tests/test_voice_*.py`. Nobody else's files were changed.

## Known limits
- The rules cannot know every sentence. The artisan always sees the numbers
  before anything is sent. Many sentences used for testing also shaped the
  rules, so the counts above are not an accuracy figure for real speech.
- Asked again without need, for example: "16000 रुपये पैकिंग अच्छी करेंगे" said
  without a pause, or a bare "भाड़ा नहीं".
- The artisan sees the carpet, its size, knots and wool only when the order has a
  chart. Today it never has (Pranjal, P1).

## In progress
Nothing half finished.

## Next step
1. Arihant reviews the follow-up pull request.
2. Run `team-flow.mjs` again when A1, A2 and P1 are fixed.
3. Test on an Android phone and an iPhone, with several speakers.
4. Bring the table in section 5 of the abstract up to date: the knot chart, wool,
   customer screens and QR page are now built.

## Blocked or needed from others
Details and a tested patch in `docs/shivam/`.
- Arihant: status page floods the server (A1), motif picture broken (A2), HTTPS
  address for phones.
- Pranjal: put the chart into orders (P1), test with a Gemini key (P3).
- Lakshya: the `KnotChart` and `WoolTable` components, README credits.
