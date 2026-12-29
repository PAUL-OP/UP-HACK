# KALASetu Frontend Tasks (Arihant's build order)

Each task is small and has a check. Mocks first (`NEXT_PUBLIC_USE_MOCKS=true`),
deploy early, then wire the real backend.

## Task 1 — Project scaffold
`create-next-app` (App Router + TS + Tailwind) in `frontend/`, `.env` with
`NEXT_PUBLIC_USE_MOCKS=true`, `.gitignore`, base layout.

**Check:** `npm run dev` shows an empty page at `localhost:3000` on mobile
viewport.

## Task 2 — Shared look: colours, fonts, `components/ui/`
Tokens (colour, spacing, font) + `Button`, `Card`, `Input`, `Label`,
`ErrorBox`, `SampleBadge`.

**Check:** Storybook-free smoke test — a scratch page renders all components
at 360px width, nothing overflows.

## Task 3 — `lib/api.ts` client (mock mode)
Typed client for all 7 endpoints. Reads `NEXT_PUBLIC_USE_MOCKS` and serves
fixtures from `shared/fixtures/` when true. Timeout + typed errors
(`{error, message}`) everywhere.

**Check:** with mocks on, `api.uploadMotif(file)` returns a fake
`design_id/motif_url` without network. `npm run build` passes.

## Task 4 — Upload screen (`/`)
Upload area, file input (JPEG/PNG ≤10MB, field `file`), calls `api.uploadMotif`,
shows motif image + name + confidence, "Yes, this is it" / "Try another".
Error path shows `ErrorBox` + "Try another photo".

**Check (mock):** pick a photo → motif card appears → "Try another" re-opens
picker → oversized file shows the too-big error, no crash.

## Task 5 — Design screen
Form: width_ft, length_ft, budget_inr, deadline_days (entered) +
knots_per_inch=8, max_colours=5 (defaults, editable). "Make my chart" →
`api.makeChart`. Renders chart preview, grid, total knots, wool per colour
with "estimate" label. "Send to artisan" → `api.createOrder`.

**Check (mock):** defaults present on first load → chart card renders with
sample badge → order id appears after send.

## Task 6 — Order status + accept
Shows order status; polls `GET /api/orders/{id}` every 5s while `requested`.
On `quoted`: shows price + days + "हाँ, accept" → `api.acceptOrder`.

**Check (mock):** simulate a quote (fixture switch) → status flips to quoted
→ accept → status accepted, no page reload.

## Task 7 — Passport page `/passport/[id]`
Reads order id from URL. Shows chart preview, wool table, timeline, quote +
single "हाँ" accept button (callback-ready for future "request revised
quote"). No personal info.

**Check (mock):** visit `/passport/abc` → page renders with sample badge; URL
share keeps id after refresh.

## Task 8 — Deploy to Vercel (mock mode)
Vercel project, `NEXT_PUBLIC_USE_MOCKS=true` in dashboard, deploy `main`.

**Check:** live URL loads the upload screen on a phone; commit history shows
small commits, not one bulk commit.

## Task 9 — Translation keys wired
All visible text via `messages/en.json` + `hi.json` under `arihant.*`
(keys listed in constraints.md — Shivam owns the files; I send him the key
list and wait, or land a minimal en.json if he's blocked).

**Check:** switch locale to `hi` → upload + design screens show Hindi, no
missing-key warnings in console.

## Task 10 — Wire real backend
Set `NEXT_PUBLIC_USE_MOCKS=false`, point `api.ts` to the Render URL, run the
full flow once end-to-end against the real backend.

**Check:** real photo → real motif → real chart → real order → quote →
accept → passport page, all on a phone.

## Task 11 — QR code on passport page
Generate a QR that encodes the passport URL so an artisan can scan and open
it.

**Check:** scan with a phone camera → passport page opens.

## Task 12 — Polish + status file
Loading skeletons, error copy, update `docs/status/arihant.md`.

**Check:** flow runs clean on a mid-range Android; status file current.
