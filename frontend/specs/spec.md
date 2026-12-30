# KALASetu Frontend Spec

Owner: Arihant (frontend lead)
Deadline: full flow works by 30 Dec 6pm IST; freeze 31 Dec 10am; submit 31 Dec 3pm

## Screens

All screens mobile-first. Shared look comes from `components/ui/`.

### 1. Upload screen (`/`)
- Big upload area (tap to pick a photo, JPEG/PNG up to 10MB, FormData field `file`)
- After upload: shows the returned motif image, `motif_name`, and `confidence`
- Two buttons: "Yes, this is it" and "Try another"
- "Try another" re-opens the upload prompt with the same photo pre-selected,
  so the customer can re-upload the same photo or pick a new one
- If `/api/motif` fails: friendly error + "Try another photo" button that
  re-opens the upload prompt

### 2. Design screen
- Shows motif preview, `motif_name`
- Carpet fields the customer enters: `width_ft`, `length_ft`, `budget_inr`,
  `deadline_days`
- Hidden/advanced (with defaults): `knots_per_inch` (default 8),
  `max_colours` (default 5)
- Button: "Make my chart" → POST `/api/chart`
- Shows chart preview, grid size, total knots, wool per colour
- Wool figures labelled "estimate" (wool_kg_per_sqm = 4.0 is unconfirmed)
- Button: "Send to artisan" → POST `/api/orders`

### 3. Order status screen
- Shows order id, status (requested / quoted / accepted)
- When status is `quoted`: shows price and days, button "Accept quote" →
  POST `/api/orders/{id}/accept`
- "Poll" order every ~5s while status is `requested` so the customer sees the
  quote when the artisan posts it

### 4. Passport page (`/passport/[id]`)
- Public page (QR target). Shows order id, chart preview, wool weights by
  colour (labelled sample if mocks), timeline of status changes
- Shows the artisan's quote (price + days) with a single "हाँ" button that
  calls POST `/api/orders/{id}/accept`
- No नहीं / rejection button in v1, but the component takes a callback so a
  "request revised quote" action can be added later without a rewrite
- No customer personal info

## Flow

upload → design → order requested → artisan quotes → customer accepts →
passport/QR page

## State and refresh

`design_id`, `motif_url`, `chart_id` and the order id are stored in
localStorage and mirrored into the URL path so refresh/share keeps context
(`/passport/[id]` is the canonical shareable link).

## States

- loading (skeletons, no spinners-only)
- empty (before any upload)
- error (network, 4xx/5xx, file-too-big) with a retry action
- success

## Acceptance criteria

1. New visitor on a phone can: upload → confirm motif → enter size/budget →
   see chart → send request → (artisan quotes) → accept → see passport page.
2. "Try another" works without a full page reload.
3. Refreshing on any step does not lose design_id / chart_id / order id.
4. All visible text comes from `messages/en.json` / `hi.json`.
5. Wool figures always show "estimate".
6. Sample/mock data is visibly labelled "sample".
7. Every API call has a timeout, an error message, and a fallback.
