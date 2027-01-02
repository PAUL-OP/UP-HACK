# KALASetu: instructions for every teammate and AI agent

Read this whole file before changing anything. It is the source of truth for
what we are building, who owns what, and how to continue.

**First step for any agent:** find out which teammate you are working for
(Lakshya, Pranjal, Arihant or Shivam). If you don't know, ask. Then read that
person's section below and their file in `docs/status/`.

## 1. What we are building

KALASetu turns a photo of a motif, such as a temple carving, into a carpet that
an artisan can weave. This version covers carpets only.

**Event:** Hack Uttar Pradesh 2026, ODOP + Cultural Heritage track.

**The one flow that must work:**

1. The customer uploads a photo.
2. The app finds the main motif by itself and cleans it.
3. The customer sees "Is this the design you want?" and taps Yes or Try another.
4. Our code makes the carpet layout, knot chart and wool weight per colour.
5. The customer sends a request with size, budget and deadline.
6. The artisan hears the request in Hindi.
7. The artisan speaks a price and a number of days, sees them on screen, and
   taps हाँ to confirm.
8. The customer accepts.
9. The order gets a QR page.

**What matters most:** the knot chart and wool weights. Our own code computes
them. Never replace them with an AI-generated picture.

**Not in this version:** government schemes, courses, payments, artisan ranking,
model training, SAM 2, DINOv2, any language other than Hindi and English.
Do not add these before the 31 December submission.

## 2. Deadlines (IST)

| When | What |
|---|---|
| 30 Dec, 6 pm | All parts merged and the full flow works once |
| 31 Dec, 10 am | Feature freeze: bug fixes only |
| 31 Dec, 3 pm | We submit |
| 31 Dec, 6:28 pm | Unstop form closes |
| 1 to 8 Jan | Improve and keep committing |
| 9 Jan | Finalists announced, according to the event site |
| 17 Jan | Final, in person |

## 3. Tech stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind, mobile-first, on Vercel
- **Backend:** Python 3.11, FastAPI, Pydantic, OpenCV (headless), NumPy, on Render
- **Database and images:** Supabase (Postgres and Storage)
- **Accounts (marketplace):** Supabase Auth. Its tables and rules: `database/002_marketplace.sql`
- **Motif:** Gemini, called from the backend only
- **Hindi speech:** Sarvam, called from the backend only

**Where to run things:**
- Python: create `.venv` (Python 3.11) and run all Python commands in `backend/`
- Node: run all npm commands in `frontend/`
- Git: run from the repo root

## 4. Who owns what

Edit only your own folders. Shared files need a message to the team first.

### Lakshya: carpet layout, knot chart, wool weights
- **Folders:** `backend/app/chart/`, `frontend/components/chart/`
- **Branch:** `lakshya/chart`
- **Build in this order:**
  1. `layout.py`: repeat and mirror the motif to fill the carpet, add a border
  2. `knots.py`: reduce to a few colours, then a grid where 1 cell = 1 knot
  3. `wool.py`: count knots per colour and work out kg per colour
  4. `KnotChart` and `WoolTable` components
  5. A printable chart
- **Start without waiting:** use any saved motif image.
- **Done when:** colour counts add up exactly to the total number of knots, and
  the tests pass.
- **For submission:** video, README

### Pranjal: motif AI, orders and database
- **Folders:** `backend/app/motif/`, `backend/app/orders/`, `database/`
- **Branch:** `pranjal/motif`
- **Build in this order:**
  1. Gemini finds the main motif and returns its position
  2. Our code crops it automatically
  3. A Gemini image model turns it into a clean, flat motif
  4. Orders API and Supabase tables
  5. Saved results for five tested photos, returned with `source: "saved"`
     when the live call fails
- **Done when:** five different photos work with no manual cropping.
- **For submission:** slides

### Arihant: frontend lead, customer screens, deployment
- **Folders:** everything in `frontend/` except the folders owned by Lakshya
  and Shivam
- **Branch:** `arihant/frontend`
- **Build in this order:**
  1. Shared look: colours, fonts, `components/ui/`
  2. Customer screens: upload, design, request, order status
  3. Deploy early, even with sample data
  4. QR page at `/passport/[id]`
  5. Connect the screens to the real backend
- **Start without waiting:** set `NEXT_PUBLIC_USE_MOCKS=true`.
- **Also:** reviews and merges pull requests.
- **Done when:** a new visitor can finish the customer flow on a phone.
- **For submission:** live link

### Shivam: Hindi voice and artisan screens
- **Folders:** `backend/app/voice/`, `frontend/app/artisan/`,
  `frontend/components/voice/`, `frontend/messages/`
- **Branch:** `shivam/voice`
- **Build in this order:**
  1. Artisan screens: request list, request detail, quote
  2. `ListenButton`: reads the request aloud in Hindi
  3. `MicButton`: records speech and returns the price and number of days
  4. Confirmation screen with large numbers and हाँ / नहीं buttons
  5. A typed way to do every voice step
- **Done when:** an artisan can send a quote without typing.
- **For submission:** 2 to 3 page abstract

### Shared files: tell the team before changing
`backend/app/main.py`, `backend/app/config.py`, `backend/app/schemas.py`,
`frontend/lib/api.ts`, `shared/fixtures/`, `docs/API.md`, `AGENTS.md`

## 5. API contract

Do not rename or remove fields without telling everyone.

```text
POST /api/motif   image file, box?: "ymin,xmin,ymax,xmax" ->
  {design_id, motif_name, motif_url, confidence, source: "live"|"saved"|"photo",
   box_2d: [ymin, xmin, ymax, xmax] | null}

POST /api/chart   {design_id, width_ft, length_ft, knots_per_inch, max_colours,
                   background_colour?: "#RRGGBB" | null, border?: true|false} ->
  {chart_id, preview_url, chart_url, width_ft, length_ft,
   grid_width, grid_height, total_knots,
   colours: [{hex, name, knots, percent, wool_kg}], wool_kg_per_sqm, is_estimate}

POST /api/orders               {chart_id, budget_inr, deadline_days, customer?} -> Order
GET  /api/orders               -> Order[]
GET  /api/orders/{id}          -> Order
POST /api/orders/{id}/quote    {price_inr, days, artisan?} -> Order
POST /api/orders/{id}/accept   -> Order

GET  /api/wool-pool            ->
  {total_wool_kg, separate_cost_inr, cost_inr, saving_inr,
   colours: [{name, hexes, orders, wool_kg, price_inr_per_kg,
              separate_cost_inr, cost_inr, saving_inr}],
   orders: [{order_id, wool_kg, separate_cost_inr, cost_inr, saving_inr}],
   skipped_orders, sample_prices: [{from_kg, price_inr_per_kg}],
   is_sample_price, is_estimate}

POST /api/voice/speak   {text, language} -> audio
POST /api/voice/quote   audio file -> {transcript, price_inr, days}
POST /api/voice/answer  audio file, asked_for: "name"|"place"|"years"|"story", language ->
  {transcript, text | null}

/api/market/...         orders with accounts: docs/shivam/marketplace-api.md

My wool and group buying, for a signed-in karigar (backend/app/chart/my_wool.py):
GET    /api/market/my/wool            -> MyWool, with the karigar's groups
POST   /api/market/my/wool            {client_key, material: "wool"|"cotton", colour, shade?, grams, note?} -> MyWool
PUT    /api/market/my/wool/{id}       the same without client_key -> MyWool;   DELETE -> MyWool
PUT    /api/market/my/wool/bought     {ref, bought} -> MyWool
POST   /api/market/wool-groups        {client_key, name, place, last_date} -> Group
POST   /api/market/wool-groups/join   {code} -> Group
GET    /api/market/wool-groups/{id}   -> Group;   PUT .../wool {refs};   PUT .../own-prices {prices}
POST   /api/market/wool-groups/{id}/confirm|code|date|end|move|shades|offers|vote|pick|close|leave

Customer = {name, city}                              # optional, max 80 chars each
Artisan  = {name, place, experience_years}           # optional, max 80 chars, 0-80 yrs
Order = {id, chart_id, chart, budget_inr, deadline_days, customer: Customer | null,
         status: "requested"|"quoted"|"accepted",
         quote: {price_inr, days, artisan: Artisan | null} | null, created_at}
```
*(No phone numbers or addresses in `customer` or `artisan`.)*

**Two kinds of orders:** `/api/orders` is the open demo, without a login. Orders under
`/api/market` belong to a customer and an artisan with accounts, have more fields and more
values of `status`, and never appear in `/api/orders` or `/api/wool-pool`.

**Crop box:** whole numbers from 0 to 1000, measured on the upright photo. With `box`, the
backend skips AI and crops exactly there. `source: "photo"` means: cut from the customer's
own photo, without AI. Never say that AI found it, and show no confidence.

`background_colour` and `border` are optional. Without them the carpet keeps the
motif's own background and has a border.

**Wool pool:** only accepted orders with a chart count. `separate_cost_inr` is
buying alone, `cost_inr` is buying together. The prices are samples we made up.
Always show "Sample prices, not a real supplier quote".

**My wool and groups:** amounts are whole grams, money is whole paise, and shares add up
exactly (`group_sums.py`). The rules are in `database/004_group_buying.sql`. Without these
tables the answer is 503 `wool_not_ready`, and `/artisan/wool` shows the sample page. A
supplier's offer is always "Supplier quote, entered by <name>", never "verified". A saving is
only shown against a price that the member typed in. No payments.

**Check for the chart:** a 5 x 7 ft carpet at 8 knots per inch each way is a
480 x 672 grid, which is 322,560 knots.

**Wool:** `wool_kg_per_sqm = 4.0` is our assumption. No artisan has confirmed it.
Keep `is_estimate: true` and show "estimate" on screen until one does.

## 6. Rules for AI agents

1. Work only in your teammate's folders. If another folder needs a change, say
   so and stop.
2. Do not add features from the "Not in this version" list.
3. Never put API keys in code, commits, logs or the frontend. Use `.env`.
4. Never present sample data as real. Label sample artisans, orders and prices.
5. Never say something works unless you ran it. Say what you tested.
6. Give every AI or network call a timeout, an error message and a fallback.
7. Put all visible text in `frontend/messages/en.json` and `hi.json`.
8. Prefer simple code that your teammate can explain to a judge.
9. Do not commit or push unless your teammate asks.

## 7. Git rules

- Never commit directly to `main`. Use your branch and open a pull request.
- Commit small, real pieces of work every 1 to 2 hours, from your own GitHub
  account. The event rules say repos with one bulk commit at the end will not
  be evaluated.
- Pull the latest `main` into your branch before you start and before each pull
  request.
- Write clear messages, for example `chart: count knots per colour`.
- Credit every library and API in the README.

## 8. How to continue someone's work

1. Pull the latest `main`.
2. Read your file in `docs/status/`: `lakshya.md`, `pranjal.md`, `arihant.md`
   or `shivam.md`. Create it if it is missing.
3. Check the code and recent commits. If they disagree with the status file,
   trust the code and correct the file.
4. Do the next unfinished item from your list in section 4.
5. Before stopping, update your status file in this format:

```markdown
# Status: <name>
Updated: <date and time>

## Done and tested
## In progress
## Next step
## Blocked or needed from others
```

Edit only your own status file, so that merges stay clean.
