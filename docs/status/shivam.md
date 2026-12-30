# Status: Shivam
Updated: 31 Dec 2026, 3:00 AM IST

Report: `docs/shivam/FINAL_REPORT.md`. How to test: `docs/shivam/testing.md`. For the
team: `docs/shivam/issues-for-team.md` and `language-guide.md`.

## Done and tested
| Part | Where |
|---|---|
| Hindi and English, one choice for the whole site, kept after a reload | `frontend/messages/`, `components/voice/language.tsx` |
| Artisan profile: name, place, years, by voice or typing, checked before saving | `app/artisan/profile/`, `backend/app/voice/answers.py` |
| Profile asked once before the first quote, and sent with every quote | `app/artisan/[id]/quote/` |
| Customer's name and city on the order. Older orders still work | `app/artisan/` |
| Home page: counts of new, quoted and confirmed orders, links to profile, wool, schemes, customer side | `app/artisan/page.tsx` |
| Request, listen, spoken quote, confirm (unchanged) | `components/voice/`, `backend/app/voice/` |

- Backend: 1462 passed. Frontend unit tests: 17 passed. Browser: 34 passed. Type
  check and two production builds passed.
- Real Sarvam, synthetic speech: 3 of 3 browser tests (profile answers, a quote, an
  extra charge).
- Whole flow in a copy with my two patches on Arihant's pages, real Sarvam: 22 of 23
  steps. The other one is the live motif: there is no Gemini key on this laptop.
- **Not tested:** phones, speakers other than Shivam, spoken profile answers by a
  person, Supabase, the deployed site.

## Known limits
- The profile is in one browser. It is not a login and nobody has checked it.
- The rules cannot know every sentence. The artisan always checks before sending.
- The customer pages are still English only, and do not yet ask for the customer's
  name or show the artisan. The patches for this are ready.

## In progress
Nothing half finished.

## Next step
1. Arihant reviews the pull request and applies the two patches.
2. Test on an Android phone and an iPhone, with several speakers.
3. After the patches are in: update the table in section 5 of the abstract.

## Blocked or needed from others
- Arihant: `customer-language.patch`, then `customer-order.patch`.
- Pranjal: one line for `POST /api/voice/answer` in AGENTS.md, and check that the
  Supabase `orders` table has the `customer` column.
- Team: a yes or no on the marketplace parts in `docs/shivam/marketplace-plan.md`.
