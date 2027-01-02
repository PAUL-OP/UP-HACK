# Status: Arihant
Updated: 2027-01-02 16:20 IST

## Done and tested
- Customer & marketplace routes integrated and live on `main`
  (`https://kalasetu-odop.vercel.app`):
  - Customer flow: `/`, `/create`, `/design` (with adjust crop), `/request`,
    `/status`, `/accept/[id]`, `/passport/[id]`, `/orders`.
  - Marketplace & accounts: `/market`, `/market/artisans/[id]`,
    `/market/products/[id]`, `/market/workshops/[id]`,
    `/market/passport/[id]`, `/account`, `/account/orders/[id]`,
    `/account/reset`.
  - Connected artisan pages: `/artisan`, `/artisan/wool` (incl. group buying),
    `/artisan/opportunities`.
- Hindi & English support: `frontend/messages/en.json` and `hi.json` verified
  at exact parity (**1,045 keys each, 0 missing**), wired across customer pages
  (`/create`, `/design`, `/request`, `/status`, `/passport/[id]`).
- Fixed the last remaining ESLint warning in `frontend/app/passport/[id]/page.tsx`
  (`react-hooks/exhaustive-deps` using `stateOrderRef` so polling reads the
  latest order without restarting the interval).
- Verified `npm --prefix frontend run lint` passes with **0 errors and 0 warnings**.
- Verified all 11 primary live routes on `https://kalasetu-odop.vercel.app`
  return **`HTTP 200`**.
- Verified `npm --prefix frontend run build` succeeds cleanly (including
  latest `main` merges `b9d0b07` opportunities and `1d80de6` wool/group buying).

## In progress
- Phase 2 (future expansion after shortlisting): activate the 5 remaining ODOP
  craft categories (Moradabad brassware, Lucknow chikankari, Varanasi silk
  sarees, Khurja pottery, Saharanpur woodcraft).

## Next step
1. Arihant to review and merge `pranjal/arihant-phase1-polish` into `main`.
2. Optional live mobile (`390px`) walkthrough covering one fresh guest custom
   order and one marketplace order end-to-end after merge.

## Blocked or needed from others
- None for Phase 1.
