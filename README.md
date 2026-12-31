<h1 align="center">
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/banner-phone.svg">
  <img src="assets/readme/banner.svg" width="100%" alt="कलाSetu (KALASetu). Your inspiration, made by UP's artisans. Lanterns glow over Uttar Pradesh's monuments and coloured threads form a bridge.">
</picture>
</h1>

<p align="center">
  <a href="https://kalasetu-odop.vercel.app"><img src="assets/readme/button-try.png" width="340" alt="Try it live"></a>
  <a href="https://kalasetu-odop.vercel.app/market"><img src="assets/readme/button-market.png" width="340" alt="Open the market"></a>
</p>

<p align="center"><b>No photo or login needed. Tap a sample.</b></p>

**The problem:** a customer has a photo they love, but a weaver needs a knot chart.<br>
**Our answer:** KALASetu turns the photo into a chart, wool weights and an order the karigar (artisan) can hear in Hindi.

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/photo-to-carpet-phone.png">
  <img src="assets/readme/photo-to-carpet.png" width="100%" alt="From the app: a photo of Taj Mahal stone flowers, the prepared sample motif, a close-up of the knot chart (322,560 knots) and the 5 by 7 foot carpet design (13.0 kg of wool, an estimate).">
</picture>
</p>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/cards-phone.png">
  <img src="assets/readme/cards.png" width="100%" alt="Three cards. AI finds the motif. Our own code counts every knot. The karigar speaks the price in Hindi.">
</picture>
</p>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/architecture-phone.png">
  <img src="assets/readme/architecture.png" width="100%" alt="Architecture. Next.js on Vercel talks to FastAPI on Render. Our own code there does the crop, carpet layout, knot chart, wool weight, price from speech and orders. Separate AI services: Gemini finds and cleans the motif, Sarvam does Hindi speech and text. Supabase holds the database, pictures and login.">
</picture>
</p>

<details>
<summary><b>Follow one order</b></summary>
<br>
<p align="center">
  <img src="assets/readme/step-1.png" width="250" alt="Step 1: the customer taps a sample photo.">
  <img src="assets/readme/step-2.png" width="250" alt="Step 2: the customer says yes to the motif.">
  <img src="assets/readme/step-3.png" width="250" alt="Step 3: the customer sees the knots and wool, and sends a request.">
  <img src="assets/readme/step-4.png" width="250" alt="Step 4: the karigar speaks a price and a number of days in Hindi.">
  <img src="assets/readme/step-5.png" width="250" alt="Step 5: the customer accepts, and the order gets a QR passport.">
</p>

1. **Photo.** Upload one, or tap a sample.
2. **Motif.** The app finds and cleans it. The customer taps Yes or Try another.
3. **Request.** They see the chart and wool, then send size, budget and deadline.
4. **Quote.** The karigar listens in Hindi, speaks a price and days, checks them in large numbers and taps हाँ. Typing works too.
5. **Passport.** The customer accepts, and the order gets a QR page.

These screens are from a test order on our own computer, with sample names. The QR code in the picture opens only there.

</details>

<details>
<summary><b>Marketplace</b></summary>

**Without an account**, anyone can browse and search products, karigars and workshops.

**Customers with an account** can:
- order a product, or ask a chosen karigar for a carpet from their own photo
- negotiate the price, accept, and follow progress with photos
- open the QR passport, leave a review and order again
- save favourites and book workshops

**Karigars with an account** can:
- set up a shop by voice, and add products and workshops
- hear requests in Hindi, and speak a quote
- negotiate, post progress updates and manage bookings

Products and karigars marked "Demo" are samples.

</details>

<details>
<summary><b>What is real and what is an estimate</b></summary>

| | |
|---|---|
| **Knot count** | Real. One grid cell is one knot, and the colour counts add up to the total. 5 × 7 ft at 8 knots per inch is 480 × 672 = 322,560. |
| **Wool weight** | Estimate. We assume 4.0 kg per m². No karigar has confirmed it yet. |
| **Wool and demo prices** | Samples that we made up, not real supplier quotes. |
| **Sample photos** | Their motifs were prepared earlier, and the app labels them. If live AI fails on your photo, the app may show a saved motif, also labelled. |
| **Your own photo** | Gemini finds and cleans the motif live. Our code crops it. |
| **Payments** | None. No money moves through the app. |
| **Karigar details** | Written by the karigar. We do not verify them. |

</details>

<details>
<summary><b>Run it locally</b></summary>

You need Python 3.11 and Node.js 20 or newer.

**1. Backend** (first terminal)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

On Mac or Linux, activate with `source .venv/bin/activate`. The backend runs at http://localhost:8000. The samples work without any keys. For live AI and a saved database, copy `backend/.env.example` to `backend/.env` and fill in:

`GEMINI_API_KEY` `SARVAM_API_KEY` `SUPABASE_URL` `SUPABASE_KEY` `SUPABASE_ANON_KEY` `FRONTEND_URL`

**2. Frontend** (second terminal)

Create `frontend/.env.local` with this line:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Then:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

**Marketplace (optional):** also set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `frontend/.env.local`, then follow [the marketplace setup guide](docs/shivam/marketplace-setup.md). Never commit an `.env` file.

</details>

<details>
<summary><b>Tests</b></summary>

| What | Folder | Command | Tests |
|---|---|---|---|
| Backend | `backend/` | `python -m pytest` | 1,500 |
| Reading spoken prices and days | `frontend/` | `node --test components/voice/quote.test.mjs` | 20 |
| Karigar pages in a browser | `frontend/` | `node components/voice/browser-tests/run.mjs` | 42 |
| Marketplace in a browser | `frontend/` | `node components/voice/browser-tests/run.mjs --market` | 14 |

23 of the backend tests need a local test database. Without it, they are skipped. See [the marketplace setup guide](docs/shivam/marketplace-setup.md).

The tests do not call live Gemini, Sarvam or Supabase.

</details>

<details>
<summary><b>Credits</b></summary>

**Frontend:** Next.js, React, TypeScript, Tailwind CSS, Radix UI Slot, class-variance-authority, clsx, tailwind-merge, lucide-react, qrcode, supabase-js

**Backend:** FastAPI, Uvicorn, Pydantic, OpenCV, NumPy, HTTPX, python-dotenv, python-multipart, Google Gen AI SDK, supabase-py

**Tests:** pytest, Playwright, axe-core

**APIs and hosting:** Google Gemini (motif), Sarvam AI (Hindi speech), Supabase, Vercel, Render

**Fonts:** Playfair Display, Plus Jakarta Sans and Noto Sans Devanagari, all under the SIL Open Font License

**Photos:** three Taj Mahal photos from Wikimedia Commons, all public domain. Links are in [the photo credits](backend/app/motif/saved/samples/CREDITS.md).

**AI coding tools:** Claude Code, Antigravity

</details>

**Coming next:** more UP crafts, Bhojpuri and Awadhi, payments.

**Team**
- **Lakshya Vats:** carpet chart engine, wool estimate, home page and the design of the whole website
- **Pranjal:** AI motif, orders, database and deployment
- **Arihant:** first version of the frontend
- **Shivam More:** Hindi voice, karigar side, marketplace and its database
