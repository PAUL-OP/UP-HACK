# Status: Lakshya
Updated: 31 Dec 2026, 12:52 AM IST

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
- In Arihant's pages, agreed with them (their design is kept):
  - Request: knot chart and wool table; default deadline 60 days.
  - Passport: carpet preview under "Design Summary".
  - Status: now asks every 5 seconds (it was asking non-stop).
  - Design: the motif picture loads from the backend, or shows an error. A saved
    motif shows no confidence and no "Extracted cleanly for weaving".
  - Next.js is 15.5.31. `frontend/design-inspiration/` is deleted.
  - Tested: build, and one full order in Edge at 390 px with the real backend.
- `POST /api/chart` takes two optional fields: `background_colour` ("#RRGGBB") and
  `border` (default true). Without them the result is the same as before.
- `frontend/components/chart/DesignOptions.tsx`: carpet type, 6 backgrounds plus
  "Original", border on/off. It is not on any page yet.
  - Tested: all 42 combinations in pytest and in Edge at 390 px.
  - A background close to the motif's own colour makes the motif hard to see.
- Group wool buying: `GET /api/wool-pool` (`backend/app/chart/pool.py`) and the page
  `frontend/app/artisan/wool/page.tsx`, in Hindi and English.
  - Only accepted orders with a chart count. Shares add up exactly to the total.
  - The prices are samples we made up, and the page says so.
  - Tested: pytest, and Edge at 390 px with zero, one and three accepted orders.
  - The Hindi text has not been checked by a Hindi speaker.

## In progress
## Next step
- Step 5: a printable chart. Then the video and the README.

## Blocked or needed from others
- Shivam: add a link to `/artisan/wool`. The test "no visible text is written in the
  code" in `quote.test.mjs` fails, because this page keeps its text in its own file.
  Move the text to `messages/`, or let the test skip this page.
- Arihant: put `DesignOptions` on a page, and add `background_colour` and `border`
  to `ChartInput` in `lib/api.ts`. The choice can be sent to `makeChart` as it is.
- Arihant: `frontend/test-flow.js` line 48 uses `design-inspiration/1.jpg`, which
  does not exist. It needs another test photo.
- Pranjal: chart images are on local disk, which Render wipes on each deploy.
  Supabase Storage would keep them.
- Pranjal: motifs on a plain or transparent background. Photo backgrounds show up
  as boxes on the carpet.
