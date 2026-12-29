# Status: Pranjal
Updated: 30 Dec 2026, 12:05 am IST

## Done and tested
- Shared backend setup merged to `main` (PR #1): requirements, `.env.example`,
  `config.py`, `schemas.py` (matches the AGENTS.md contract), empty routers,
  `main.py` with CORS and `GET /health`, health test.
- `POST /api/motif` on branch `pranjal/motif`:
  - Accepts only real JPG/PNG (checked by file bytes, not name), max 8 MB,
    min 64 px, max 40 MP. Anything else gets a 400 with a clear message.
  - Gemini (`gemini-helium`) finds the main motif's name, confidence and
    `box_2d` as JSON (fixed client lifecycle bug and disabled endless 429 retries).
  - Our own code (`crop.py`) turns the box into pixels, adds a 5% margin,
    keeps it inside the photo and crops.
  - Tries Gemini image model (`gemini-nano-banana-3`); on Free Tier (`429` /
    quota 0) or any clean-up error/timeout, falls back to `crop.flatten_motif()`
    (OpenCV bilateral smoothing + k-means flat-colour reduction to 8 colours,
    max 512 px) on the real cropped motif and still returns `source: "live"`.
  - Any find failure, missing key, confidence below 0.3 or timeout returns a
    saved result with `source: "saved"`.
  - 5 tested motifs saved in `backend/app/motif/saved/` and indexed by SHA-256
    in `index.json` (`stone_carving.png`, `red_medallion.png`, `floral_arch.png`,
    `star_medallion.png`, `horn_and_drums.png`).
  - `GET /api/motif/{design_id}/image` serves the saved PNG.
  - `storage.load_motif(design_id)` gives the chart code the motif image.
- Orders API and Supabase schema (built, ready to commit):
  - `database/schema.sql`: `designs`, `charts`, and `orders` tables for Supabase.
  - `backend/app/orders/store.py`: Supabase Postgres when configured, else
    local JSON file (`backend/data/orders.json`, git-ignored) fallback.
  - `backend/app/orders/router.py`: all 5 contract endpoints
    (`POST /api/orders`, `GET /api/orders`, `GET /api/orders/{id}`,
    `POST /api/orders/{id}/quote`, `POST /api/orders/{id}/accept`) with input
    and status checks.
- Tested:
  - 36 pytest tests pass (upload checks, crop/flatten, faked Gemini find/clean,
    5 saved motifs index, full orders request -> quote -> accept flow, error
    cases, and Supabase-failure fallback).
  - Live test with a real Free Tier `GEMINI_API_KEY` passed on 5 different
    photos with no manual cropping.

## In progress
- Commit & push Orders API + Supabase schema on `pranjal/motif`.
- Open PR `pranjal/motif` -> `main` for Arihant to review and merge.

## Next step
1. Commit and push the Orders API + Supabase schema, then send the PR link to
   Arihant.
2. Run `database/schema.sql` in Supabase and put `SUPABASE_URL` / `SUPABASE_KEY`
   in `backend/.env` when ready for persistent storage.
3. Prepare submission slides.

## Blocked or needed from others
- Arihant: `motif_url` is a path (`/api/motif/<id>/image`). Prefix it with the
  API base URL in the frontend. Please review and merge `pranjal/motif`.
- Lakshya: load a motif with `from app.motif.storage import load_motif`.
- Shivam: please check two choices in `schemas.py`: `price_inr`/`days` may be
  null in the voice quote response, and `language` is `"hi"` or `"en"`.
- Note: `backend/.env.example` is modified locally (not committed). Check and
  restore it before finishing.
