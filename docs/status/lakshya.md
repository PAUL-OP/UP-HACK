# Status: Lakshya
Updated: 30 Dec 2026, 10:17 PM IST

## Done and tested
- `POST /api/chart` in `backend/app/chart/router.py`. It takes a `design_id`
  from `POST /api/motif` and returns the contract fields. `width_ft` and
  `length_ft` are new in the reply (`schemas.py` and AGENTS.md updated).
  - The two image addresses are paths, like `motif_url`:
    `/api/chart/{chart_id}/preview` and `/api/chart/{chart_id}/image`.
  - Errors: 404 for an unknown design, 400 with a reason for bad sizes. The limit
    is 1,500,000 knots per carpet, to protect the server's memory.
  - A 5x7 ft carpet at 8 knots per inch took about 1.4 seconds.
- The steps behind it: `layout.py`, `knots.py`, `wool.py`, `draw.py`,
  `storage.py`. Knots add up exactly (322,560 for the 5x7 ft carpet). The wool
  weight is an estimate: 4.0 kg per square metre is our assumption.
- Tested with the saved red medallion. Not tested with a live Gemini motif or on
  Render. Run the tests from `backend/` with `python -m pytest`.
- `frontend/components/chart/`: `KnotChart` (carpet preview, close-up, "Open full
  chart"), `CarpetPreview` and `WoolTable`. Used on the request page; the
  passport page shows only the preview.
  - Tested in Edge at 390 px with the real backend: chart, regenerate, failed
    images, order, typed quote, accept, passport. No Gemini key, so the design was
    the labelled sample motif. Not tested on a real phone.
  - English text is at the top of each file, not yet in `messages/`.

## In progress
## Next step
- Step 5: a printable chart. Then the video and the README.

## Blocked or needed from others
- Arihant: the motif picture on `/design` does not load with the real backend.
  `motif_url` needs the API address in front.
- Pranjal: chart images are on local disk, which Render wipes on each deploy.
  Supabase Storage would keep them.
- Pranjal: motifs on a plain or transparent background. Photo backgrounds show up
  as boxes on the carpet.
