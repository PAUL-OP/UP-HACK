# Status: Pranjal
Updated: 2 Jan 2027, 12:50 am IST

## Done and tested
- Shared backend setup merged to `main` (PR #1) and Motif AI + Orders API merged
  to `main` (PR #4, PR #5, PR #11 `better-motif`).
- **Phase 1 — Mela Planner & Government Schemes preparation workflow:**
  - Added additive Supabase migration `database/003_opportunities_prep.sql`
    (`public.artisan_opportunity_prep` table, `updated_at` trigger, strict
    per-user RLS policies `auth.uid() = user_id`, grants for `authenticated`
    and `service_role`).
  - Enriched `frontend/app/artisan/opportunities/opportunities.json` with
    bilingual (`en`/`hi`) checklists for all 5 verified entries:
    - Schemes (`pm-vishwakarma`, `up-odop`, `pehchan-card`): `eligibility` and
      `documents`.
    - Melas (`surajkund-mela`, `dilli-haat`): `eligibility`, `documents`,
      `stall`, `travel`, `inventory`, and `packing`.
  - Upgraded `frontend/app/artisan/opportunities/page.tsx` with:
    - Filter tabs (`All`, `Schemes`, `Melas`, `Saved`) with live counts.
    - Save/bookmark toggle on every card.
    - Live checklist progress bar (`X / Y ready`).
    - Expandable grouped preparation checklists + notes field (max 1,000 chars).
    - Preparation status selector (`Not started` / `Preparing` / `Applied on
      official site`) — all registrations remain strictly on official `.gov.in`
      / `.in` sites.
    - Real Supabase REST persistence via existing `useAccount()` / `token()`
      when signed in, with graceful `localStorage` fallback when signed out or
      before the SQL migration is applied (clearly labelled on screen).
  - Re-verified all 5 official URLs live (`HTTP 200` on 2 Jan 2027).
  - Verified full Next.js production build (`npm --prefix frontend run build`
    passed, `/artisan/opportunities` `12.7 kB`, zero errors/warnings in our
    files).
- Live deployment and marketplace cutover verified earlier:
  - Backend on Render (`https://up-hack.onrender.com`), frontend on Vercel
    (`https://kalasetu-odop.vercel.app`), Supabase `kalasetu-marketplace` with
    `schema.sql`, `002_marketplace.sql`, `kalasetu-images` bucket, and Email
    Auth.
  - End-to-end demo order `ABCB87` and guest order `#CD5FCA07` verified.

## In progress
- Phase 1 verification: Supabase storage PR (`pranjal/supabase-storage`) and
  transient Gemini retry PR (`pranjal/motif-retry`) awaiting merge to `main`.

## Next step
1. Run `database/003_opportunities_prep.sql` in the `kalasetu-marketplace`
   Supabase SQL Editor to enable cross-device account sync for `/artisan/opportunities`.
2. Verify saved schemes/checklists persist across reload when signed in as the
   demo artisan account, and verify RLS isolates another user's rows.
3. Run a live Gemini motif smoke test against 3–5 real photos after merging
   `pranjal/motif-retry`.
4. Commit and open a PR for Phase 1 Opportunities Planner when ready.

## Blocked or needed from others
- Coordinate merge order into `main` for `pranjal/supabase-storage`,
  `pranjal/motif-retry`, and this opportunities planner work.
- Test one live Hindi voice quote from a phone with a microphone.
