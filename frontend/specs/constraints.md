# KALASetu Frontend Constraints

## Ownership (edit only these)

- All of `frontend/` EXCEPT:
  - `frontend/components/chart/` (Lakshya)
  - `frontend/app/artisan/` (Shivam)
  - `frontend/components/voice/` (Shivam)
  - `frontend/messages/` (Shivam)

## Shared files — draft message + wait for go-ahead before editing

- `frontend/lib/api.ts`
- `shared/fixtures/`
- `docs/API.md`
- `AGENTS.md`

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- Mobile-first
- Deployed on Vercel
- Backend on Render; Supabase for DB and image storage

## Env / flags

- `NEXT_PUBLIC_USE_MOCKS=true` for building screens before the backend is up
- Mocks live behind this flag only; no mock data leaks into a real build

## Exclusions (not in this version)

- wool pooling, government schemes, courses, payments, artisan ranking,
  model training, SAM 2, DINOv2
- any language other than Hindi and English
- quote rejection / negotiation loop (v1 ships with accept only, but the
  accept component is written so a "request revised quote" button can be
  added later)

## API contract (from AGENTS.md — do not rename/remove/invent)

- `POST /api/motif` — FormData field `file` (JPEG/PNG ≤ 10MB)
  → `{design_id, motif_name, motif_url, confidence, source}`
- `POST /api/chart` `{design_id, width_ft, length_ft, knots_per_inch, max_colours}`
  → `{chart_id, preview_url, chart_url, grid_width, grid_height, total_knots,
     colours[], wool_kg_per_sqm, is_estimate}`
- `POST /api/orders` `{chart_id, budget_inr, deadline_days}` → Order
- `GET /api/orders` → Order[]
- `GET /api/orders/{id}` → Order
- `POST /api/orders/{id}/quote` `{price_inr, days}` → Order (artisan side)
- `POST /api/orders/{id}/accept` → Order

## Known gaps / TBD

- File upload field name `file`, size limit 10MB, and error shape
  `{error, message}` are agreed with the team but NOT yet in docs/API.md —
  flagged to Pranjal (owner of backend/app/motif/ and docs/API.md).
- `messages/en.json` and `hi.json` do not exist yet — Shivam owns that
  folder; translation keys below are for Shivam to add.

## Translation keys needed (for Shivam)

English (en.json) and Hindi (hi.json), namespace `arihant.`:

- `arihant.upload.title` — Upload a photo of a motif
- `arihant.upload.hint` — JPEG or PNG, up to 10MB
- `arihant.upload.cta` — Choose photo
- `arihant.upload.retrying` — Trying again…
- `arihant.design.title` — Is this the design you want?
- `arihant.design.yes` — Yes, this is it
- `arihant.design.tryAnother` — Try another
- `arihant.design.size` — Carpet size (ft)
- `arihant.design.width` — Width
- `arihant.design.length` — Length
- `arihant.design.budget` — Budget (₹)
- `arihant.design.deadline` — Deadline (days)
- `arihant.design.kpi` — Knots per inch
- `arihant.design.maxColours` — Max colours
- `arihant.chart.title` — Your carpet chart
- `arihant.chart.totalKnots` — Total knots
- `arihant.chart.woolEstimate` — Wool per colour (estimate)
- `arihant.order.title` — Your order
- `arihant.order.statusRequested` — Waiting for artisan
- `arihant.order.statusQuoted` — Artisan quoted
- `arihant.order.statusAccepted` — Accepted
- `arihant.order.accept` — हाँ, accept
- `arihant.passport.title` — Carpet passport
- `arihant.passport.sampleLabel` — Sample data
- `arihant.error.generic` — Something went wrong
- `arihant.error.tooBig` — File is too large (max 10MB)
- `arihant.error.tryAnotherPhoto` — Try another photo
- `arihant.common.loading` — Loading…
