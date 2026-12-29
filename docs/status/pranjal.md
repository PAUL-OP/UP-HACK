# Status: Pranjal
Updated: 29 Dec 2026, 11:30 pm IST

## Done and tested
- Shared backend setup merged to main (PR #1): requirements, `.env.example`,
  `config.py`, `schemas.py` (matches the AGENTS.md contract), empty routers,
  `main.py` with CORS and `GET /health`, health test.
- `POST /api/motif` on branch `pranjal/motif`:
  - Accepts only real JPG/PNG (checked by file bytes, not name), max 8 MB,
    min 64 px, max 40 MP. Anything else gets a 400 with a clear message.
  - Gemini (`gemini-helium`) returns the main motif's name, confidence and
    `box_2d` as JSON. Model names taken from the Gemini API docs on 29 Dec.
  - Our own code (`crop.py`) turns the box into pixels, adds a 5% margin,
    keeps it inside the photo and crops.
  - Gemini image model (`gemini-nano-banana-3`) redraws the crop as a clean,
    flat motif on a plain background.
  - Any failure, missing key, confidence below 0.3 or timeout (25 s find,
    60 s clean) returns a saved result with `source: "saved"`.
  - `GET /api/motif/{design_id}/image` serves the saved PNG.
  - `storage.load_motif(design_id)` gives the chart code the motif image.
- Tested: 26 pytest tests pass with Gemini faked (no key, no network).
  Ran the server locally with no key: `/health` ok, photo -> saved sample,
  image URL -> PNG, text file -> 400.
- NOT yet tested with a real Gemini key.

## In progress
- Pull request `pranjal/motif` -> main, waiting for review.

## Next step
1. Put a real key in `backend/.env` and try five different photos.
2. Save those five results in `backend/app/motif/saved/` and list them in
   `index.json` (photo SHA-256 -> name, confidence, file).
3. Orders API and Supabase tables.

## Blocked or needed from others
- Arihant: `motif_url` is a path (`/api/motif/<id>/image`). Prefix it with
  the API base URL in the frontend.
- Lakshya: load a motif with `from app.motif.storage import load_motif`.
- Shivam: please check two choices in `schemas.py`: `price_inr`/`days` may be
  null in the voice quote response, and `language` is `"hi"` or `"en"`.
- Motif images are on local disk; Render wipes them on deploy. Move to
  Supabase Storage with the orders step.
- Without a key, the fallback is a sample rosette drawn by our code. It is
  named "Sample motif (saved, not from your photo)".
