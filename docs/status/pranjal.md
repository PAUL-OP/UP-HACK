# Status: Pranjal
Updated: 30 Dec 2026, 6:30 pm IST

## Done and tested
- Shared backend setup merged to `main` (PR #1): requirements, `.env.example`,
  `config.py`, `schemas.py` (matches the AGENTS.md contract), empty routers,
  `main.py` with CORS and `GET /health`, health test.
- `POST /api/motif` on branch `pranjal/motif`:
  - Accepts only real JPG/PNG (checked by file bytes, not name), max 8 MB,
    min 64 px, max 40 MP. Anything else gets a 400 with a clear message.
  - Gemini (`gemini-helium`) finds the main motif's name, confidence and
    `box_2d` as JSON (client kept alive per call; `retry_options: {"attempts": 1}`
    so 429 errors fail fast).
  - Our own code (`crop.py`) crops the motif, flattens it to 8 colours via OpenCV
    when Gemini image generation is unavailable on Free Tier (`429`), and runs
    `unify_background()` so the outer border is one exact plain solid colour
    (no boxes show when tiled on a carpet).
  - Any find failure, missing key, confidence below 0.3 or timeout returns a
    saved result with `source: "saved"`.
  - Removed `stone_carving.png` (carving with face) from `backend/app/motif/saved/`
    and `index.json`. The 4 remaining saved motifs (`red_medallion.png`,
    `floral_arch.png`, `star_medallion.png`, `horn_and_drums.png`) were re-cleaned
    to one plain solid border colour each.
  - `GET /api/motif/{design_id}/image` serves the saved PNG.
  - `storage.load_motif(design_id)` is unchanged for Lakshya's chart code.
- Orders API and Supabase schema (`database/schema.sql`, `backend/app/orders/`):
  - All 5 contract endpoints (`POST /api/orders`, `GET /api/orders`,
    `GET /api/orders/{id}`, `POST /api/orders/{id}/quote`,
    `POST /api/orders/{id}/accept`) with input and status checks.
  - Local JSON mode (when Supabase env vars are empty) uses one `threading.Lock()`
    around every read-change-save, writes to a temp file, and swaps with
    `os.replace` so concurrent orders are never lost.
  - When Supabase is configured and a call fails, raises `OrderStoreError` and
    returns HTTP `503` (never pretends the save worked).
  - Chart is NOT attached to orders yet (waiting for Lakshya's `load_chart`).
- Tested:
  - 38 pytest tests pass (including 20 concurrent orders sent 5 at a time,
    HTTP `503` on Supabase errors, `unify_background`, and all 4 saved motifs
    having 1 unique border colour).

## In progress
- PR `pranjal/motif` -> `main` ready for review (do not merge yourself).

## Next step
1. Confirm original source and license/permission for the 4 remaining saved
   photos (`red_medallion.png`, `floral_arch.png`, `star_medallion.png`,
   `horn_and_drums.png`).
2. After Lakshya pushes `load_chart(chart_id)`, wire it into orders.
3. Run `database/schema.sql` in Supabase and set `SUPABASE_URL` / `SUPABASE_KEY`
   when ready for persistent storage.
4. Prepare submission slides.

## Blocked or needed from others
- Lakshya: `load_chart(chart_id)` before orders attach the chart object.
- Pranjal: confirm source/license for the 4 remaining saved motif photos.
- Arihant: review and merge `pranjal/motif`.
- Note: `backend/.env.example` is modified locally (not committed). Check and
  restore it before finishing.
