# Status: Shivam
Updated: 30 Dec 2026, 06:13 AM IST

Branch `shivam/voice`, pull request 2 is open for review. The "Done when" of AGENTS.md
(an artisan can send a quote without typing) works in desktop Chrome with
**synthetic** speech and the real Sarvam. One person (Shivam) also spoke seven
sentences with the real Sarvam, all as expected. It is **not yet shown** on a phone
or with other speakers.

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

Last run:
- `python -m pytest` in `backend/`: 1060 passed. Merged with `pranjal/motif` and
  `lakshya/chart` in a temporary clone: 1143 passed, no conflicts.
- `node --test components/voice/quote.test.mjs` in `frontend/`: 14 passed.
- `browser-tests/run.mjs`: type check, two production builds, 28 tests passed.
- Real Sarvam, synthetic speech: 24 of 24 and 35 of 35 clips as expected.
- Test commands and how to start the screens: `docs/shivam/testing.md`.
- Human speech, by hand: one speaker, seven sentences, 7 as expected. This is not
  an accuracy figure.
- **Not tested:** other speakers, any phone, Supabase, Arihant's app.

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
- The artisan is not told the carpet size, because orders do not have it.

## In progress
Nothing half finished.

## Next step
1. Arihant reviews the pull request. Fix what comes up.
2. Test on an Android phone and an iPhone, with several speakers.
3. Choose the reading voice (`SARVAM_TTS_SPEAKER`).
4. Bring the table in section 5 of the abstract up to date before submitting.

## Blocked or needed from others
Details in `docs/shivam/issues-for-team.md`.
- Arihant: the Next.js app, shared styling, an HTTPS address.
- Pranjal: a lock in `store.py`, the chart in orders, and the carpet size.
- Lakshya: `POST /api/chart`, and Sarvam in the README credits.
