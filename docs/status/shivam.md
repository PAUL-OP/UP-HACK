# Status: Shivam
Updated: 31 Dec 2026, 4:00 AM IST

Report: `docs/shivam/FINAL_REPORT.md`. How to test: `docs/shivam/testing.md`. For the
team: `docs/shivam/issues-for-team.md`, `language-guide.md`, `marketplace-plan.md`.

## Marketplace, on its own branch `shivam/marketplace` (not in pull request 8)
Accounts, shops, products, orders, negotiation, progress, favourites, workshops and reviews.
Works on this laptop with a real Postgres. **Not tested on a real Supabase project.**
State of every part: `docs/shivam/marketplace-plan.md`. Numbers: `FINAL_REPORT.md`.

## Done and tested
| Part | Where |
|---|---|
| EN / हिन्दी switch, one choice for the whole site, kept after a reload | `frontend/messages/`, `components/voice/language.tsx` |
| New artisan home page: greeting, order counts that filter, order cards with the carpet, "My business" | `app/artisan/page.tsx` |
| Same look on all my artisan screens, line icons, clear microphone states | `components/voice/` |
| Artisan profile by voice or typing, sent with every quote | `app/artisan/profile/`, `backend/app/voice/answers.py` |
| **Prototype:** storefront and product catalogue, only in this browser | `app/artisan/shop/`, `app/artisan/products/`, `components/voice/shop.ts` |
| Links to group wool buying (Lakshya) and schemes and melas (Pranjal), both checked | `app/artisan/page.tsx` |
| Request, listen, spoken quote, confirm (rules unchanged) | `components/voice/`, `backend/app/voice/` |

- Backend: 1469 passed. Frontend unit tests: 20 passed. Browser: 41 passed, with
  accessibility checks and 320, 360, 390, 768 and 1280 px in both languages.
- Real Sarvam, synthetic speech: 3 of 3 browser tests.
- Whole flow in a copy with my three patches on Arihant's pages, real Sarvam: 29 of 30
  steps, both languages. The other one is the live motif: no Gemini key on this laptop.
- **Not tested:** phones, speakers other than Shivam, profile and description spoken by
  a person, Supabase, the deployed site.

## Known limits
- Profile, storefront and products are in one browser. There is no login, nobody has
  checked them, and customers cannot see the storefront.
- The rules cannot know every sentence. The artisan always checks before sending.
- The customer pages are still English only until Arihant applies the patches.

## In progress
Nothing half finished.

## Next step
1. Arihant reviews pull request 8 and applies the three patches.
2. Test on an Android phone and an iPhone, with several speakers.
3. After the patches are in: update the table in section 5 of the abstract.

## Blocked or needed from others
- Arihant: `customer-language.patch`, `customer-order.patch`, `customer-reorder.patch`.
- Pranjal: one line for `POST /api/voice/answer` in AGENTS.md, and check that the
  Supabase `orders` table has the `customer` column.
- Team: a login, before anything of the marketplace can be public.
