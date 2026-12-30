# Status: Lakshya
Updated: 30 Dec 2026, 06:47 PM IST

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

## In progress
## Next step
- Step 4: the `KnotChart` and `WoolTable` components in
  `frontend/components/chart/`.

## Blocked or needed from others
- Pranjal: fill `chart` in new orders with
  `from app.chart.storage import load_chart`. It returns `None` if the chart is
  unknown, so please answer 404 or 400 then.
- Pranjal: chart images are on local disk, which Render wipes on each deploy.
  Supabase Storage would keep them.
- Pranjal: motifs on a plain or transparent background. Photo backgrounds show up
  as boxes on the carpet.
