# Status: Pranjal
Updated: 31 Dec 2026, 4:00 pm IST

## Done and tested
- Shared backend setup merged to `main` (PR #1): requirements, `.env.example`,
  `config.py`, `schemas.py` (API contract), empty routers, `main.py` with CORS
  and `GET /health`, health test.
- Motif AI + Orders API + optional `customer`/`artisan` fields merged to `main`
  (PR #4):
  - `POST /api/motif`: accepts only real JPG/PNG (max 8 MB, 64 px min, 40 MP max).
  - Live `gemini-helium` motif detection (`50s` timeout, fixed client lifecycle,
    fast-fail on `429`), OpenCV crop, flat-colour cleanup (`flatten_motif`) and
    single-colour plain background (`unify_background`).
  - Saved fallback (`source: "saved"`) returned cleanly on errors/timeouts.
  - `POST /api/orders`, `GET /api/orders`, `GET /api/orders/{id}`,
    `POST /api/orders/{id}/quote`, `POST /api/orders/{id}/accept`.
  - Attaches full `ChartResponse` via `load_chart(chart_id)` (404 if missing) and
    preserves `chart`, `customer`, and `quote.artisan`.
  - Thread-safe atomic local JSON fallback (`threading.Lock` + temp file +
    `os.replace`) when Supabase is empty; HTTP `503` when Supabase fails.
- 3 Public Domain Taj Mahal sample photos + saved clean motifs merged to `main`
  (PR #5) with credits in `backend/app/motif/saved/samples/CREDITS.md`.
- Hindi/English Schemes & Melas page (`/artisan/opportunities`) with 5
  live-verified official government URLs merged to `main` (PR #6).
- Live deployment and marketplace cutover verified:
  - Backend live on Render (`https://up-hack.onrender.com`), frontend live on
    Vercel (`https://kalasetu-odop.vercel.app`), CORS verified (`200 OK`).
  - New `kalasetu-marketplace` Supabase project configured with
    `database/schema.sql`, `database/002_marketplace.sql`, `service_role` grants,
    public Storage bucket `kalasetu-images`, and Email Auth (`Confirm email` off).
  - Render updated with `SUPABASE_URL`, `SUPABASE_KEY` (secret), and
    `SUPABASE_ANON_KEY` (publishable); Vercel updated with
    `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable only).
  - Live end-to-end demo verified:
    - Artisan `Demo Karigar, Bhadohi` published shop + `Demo Floral Medallion Carpet`
      with uploaded public-domain motif photo (`sample_taj_geometry.png`).
    - Customer `Demo Customer` placed order `ABCB87`; walked through full lifecycle
      (`Quote sent` -> `Agreed` -> `Getting the materials` -> `Weaving` ->
      `Finishing` -> `Ready` -> `Completed`), saved `5/5` demo review, and verified
      QR Carpet Passport.
    - Guest order `#CD5FCA07` created without login and confirmed on
      `GET /api/orders` with its preview image visible on `/orders`.

## In progress
- Submission slides.

## Next step
1. Final check before submission freeze.
2. Remove the 4 older unattributed fallback motifs if desired so only the 3
   public-domain Taj Mahal samples remain in `backend/app/motif/saved/`.

## Blocked or needed from others
- Voice mic quoting in the browser demo was tested via typed fallback (headless
  browser had no microphone); test one live Hindi voice quote from a phone.
