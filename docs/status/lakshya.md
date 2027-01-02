# Status: Lakshya
Updated: 2 Jan 2027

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
- Tested with the saved Taj Mahal samples (the four older motifs without a known source
  are deleted). Not tested with a live Gemini motif. Run the tests from `backend/` with `python -m pytest`.
- `frontend/components/chart/`: `KnotChart` (carpet preview, close-up, "Open full
  chart"), `CarpetPreview` and `WoolTable`. Used on the request page; the
  passport page shows only the preview.
  - Tested in Edge at 390 px with the real backend: chart, regenerate, failed
    images, order, typed quote, accept, passport. No Gemini key, so the design was
    the labelled sample motif. Not tested on a real phone.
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
  "Original", border on/off. It is on the request page.
  - Tested: all 42 combinations in pytest and in Edge at 390 px.
  - A background close to the motif's own colour makes the motif hard to see.
- Group wool buying: `GET /api/wool-pool` (`backend/app/chart/pool.py`) and the page
  `frontend/app/artisan/wool/page.tsx`, in Hindi and English.
  - Only accepted orders with a chart count. Shares add up exactly to the total.
  - The prices are samples we made up, and the page says so.
  - Tested: pytest, and Edge at 390 px with zero, one and three accepted orders.
  - The Hindi text has not been checked by a Hindi speaker.
- Customer pages, 31 Dec: Shivam's three patches are applied (Hindi and English,
  customer's name and city, order again).
  - `lib/my-orders.ts` keeps this browser's last 20 order ids. `/status` shows the
    latest one after a reload, `/orders` lists all of them. No login.
  - The request page blocks ordering until design changes are applied.
  - `ColourSwatch` draws all wool colours as small pictures, and the site asks for
    "only light". Exact colours in Edge with forced dark mode. Not tested on a phone.
  - Tested in Edge at 390 px: order, reload, artisan quote, accept, passport.

- Design work: home, customer, karigar, market and account pages share one header,
  logo, footer, width and button style. The home page (`frontend/components/home/`)
  is approved: do not change it.
- Loader: `components/ui/WeavingLoader.tsx`, on /create, /design and /request. No
  percentage, still when "reduce motion" is on. Prepared samples show their own name.
- Branch `lakshya/with-marketplace` = this work + `shivam/marketplace` (not pushed).
  - Marketplace links show only when `NEXT_PUBLIC_SUPABASE_URL` is set
    (`frontend/lib/market-on.ts`). Without it the app works as before, and the
    karigar's shop and products stay on the phone (`components/voice/Phone*.tsx`).
  - Tested, marketplace off: all backend tests, 42 karigar browser tests, build and
    full orders at 1366 and 390 px.
  - Tested, marketplace on, with Shivam's local test database: 23 backend tests and
    his 14 browser tests (login, access rules, orders, workshops).

- Root README with pictures in `assets/readme/`. `docs/ABSTRACT.md` and the PDF describe
  today's app. Old patches, `frontend/specs` and `frontend/test-flow.js` are deleted.

- Branch `lakshya/crop-box`: "Adjust crop" on the design page (`components/design/`).
  The customer moves a frame on their own photo, and the same photo is sent again with
  `box`. Tested in Edge with a fake API reply: mouse, touch at 390 px, arrow keys, tall,
  wide and turned (EXIF) photos. Frame maths: `components/design/crop-box.test.mjs`.

- **My wool and group buying** for a signed-in karigar at `/artisan/wool`.
  Database: `database/004_group_buying.sql` (and `_down`). Backend: `chart/my_wool.py` and
  `chart/group_sums.py`. Pages: `frontend/components/wool/`.
  - Everybody else, and a server without the new tables, still gets the sample wool page.
  - The group tables are closed. Only database functions open them, and each one checks who asks.
  - Tested on the local test database: sums, rounding, locks, two people at once, wrong codes,
    a full group, outsiders, and one full buy with three karigars in Edge
    (`components/wool/group.browser.mjs`), Hindi and English, 320 to 1366 px.
  - Not tested: the real Supabase, a real phone, WhatsApp itself, paper printing.
  - `wool_marks` must never get a foreign key to `orders`: the API then refuses the
    marketplace's order pages. A test guards this.

## In progress
- Not tested by me: live Gemini and Sarvam (no keys on this computer, so
  `team-flow.mjs` and `run.mjs --live` were not run) and a real phone. Pranjal
  tested the live site with the real Supabase: see `pranjal.md`.

## Next step
- Run `database/004_group_buying.sql` in the Supabase SQL Editor, then try My wool with two accounts.
- Step 5: a printable chart. Then the video.

## Blocked or needed from others
- Shivam: please check the new Hindi text (`myOrders`, `applyFirst`, `missing`, the
  `loader` part and `design.prepared`), and how your branch was merged.
- Pranjal and Shivam: before switching the marketplace on, read "Going live" in
  `docs/shivam/marketplace-setup.md`. The wrong `SUPABASE_KEY` breaks the open orders.
- Pranjal: chart images are on local disk, which Render wipes on each deploy.
  Supabase Storage would keep them.
- Pranjal: motifs on a plain or transparent background. Photo backgrounds show up
  as boxes on the carpet.
