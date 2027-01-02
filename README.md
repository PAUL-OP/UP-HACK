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
  <source media="(max-width: 600px)" srcset="assets/readme/divider-phone.svg">
  <img src="assets/readme/divider.svg" width="100%" alt="A string of mela lights">
</picture>
</p>

<h3 align="center"><img src="assets/readme/head-photo.png" width="440" alt="From photo to carpet"></h3>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/photo-to-carpet-phone.png">
  <img src="assets/readme/photo-to-carpet.png" width="100%" alt="From the app: a photo of Taj Mahal stone flowers, the prepared sample motif, a close-up of the knot chart (322,560 knots) and the 5 by 7 foot carpet design (13.0 kg of wool, an estimate).">
</picture>
</p>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/divider-phone.svg">
  <img src="assets/readme/divider.svg" width="100%" alt="A string of mela lights">
</picture>
</p>

<h3 align="center"><img src="assets/readme/head-order.png" width="440" alt="Follow one order"></h3>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/order-phone.png">
  <img src="assets/readme/order.png" width="100%" alt="Five phone screens from the app. 1, Upload: your photo or a sample. 2, Adjust crop: move the frame. 3, Customise: colour, border, size. 4, Hindi voice price: the karigar just speaks. 5, QR passport: scan to see the carpet.">
</picture>
</p>

<p align="center">Real screens from a test order on our own computer, with sample names. This QR code opens only there.</p>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/divider-phone.svg">
  <img src="assets/readme/divider.svg" width="100%" alt="A string of mela lights">
</picture>
</p>

<h3 align="center"><img src="assets/readme/head-does.png" width="440" alt="Everything it does today"></h3>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/features-phone.png">
  <img src="assets/readme/features.png" width="100%" alt="Customer: own photo or a sample; adjust the crop; colour, border, size, knots; full knot chart; budget and deadline; choose a karigar; save favourites; book a workshop. Karigar: hear orders in Hindi; speak the price and days; or type instead; own shop and products; teach workshops; progress photos; wool totals by colour; schemes and melas. Both sides: Hindi and English; phone and laptop; price talk and messages; order tracking; QR passport; reviews after completion; private orders by login; basic order without login.">
</picture>
</p>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/divider-phone.svg">
  <img src="assets/readme/divider.svg" width="100%" alt="A string of mela lights">
</picture>
</p>

<h3 align="center"><img src="assets/readme/head-how.png" width="440" alt="How it works"></h3>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/architecture-phone.png">
  <img src="assets/readme/architecture.png" width="100%" alt="Next.js on Vercel talks to FastAPI on Render. Our own code there crops, cleans the colours, makes the carpet layout and knot chart, counts the knots, estimates the wool, reads the price from speech and keeps the orders. Separate AI services: Gemini finds the motif, Sarvam does Hindi voice and text. Supabase holds the database, pictures and login.">
</picture>
</p>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/divider-phone.svg">
  <img src="assets/readme/divider.svg" width="100%" alt="A string of mela lights">
</picture>
</p>

<h3 align="center"><img src="assets/readme/head-real.png" width="440" alt="What is real, what is an estimate"></h3>

| What | Real or not | Note |
|---|---|---|
| **Knot count** | Real | One cell is one knot. 480 × 672 = 322,560 |
| **Your photo** | Real | If AI is slow or fails, we cut from your own photo |
| **Wool weight** | Estimate | 4.0 kg per m², not yet confirmed by a karigar |
| **Wool prices, "Demo" shops** | Samples | Made up by us |
| **Sample photo motifs** | Samples | Prepared earlier, and labelled |
| **Karigar details** | Not checked | Written by the karigar |
| **Payments** | None | No money moves in the app |

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/divider-phone.svg">
  <img src="assets/readme/divider.svg" width="100%" alt="A string of mela lights">
</picture>
</p>

<h3 align="center"><img src="assets/readme/head-run.png" width="440" alt="Run it, test it, credits"></h3>

<details>
<summary><b>▶︎ Click to open: Run it locally</b></summary>

You need Python 3.11 and Node.js 20 or newer.

**1. Backend** (first terminal)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

On Mac or Linux, activate with `source .venv/bin/activate`. The backend runs at http://localhost:8000. The samples and Adjust crop work without any keys. For live AI and a saved database, copy `backend/.env.example` to `backend/.env` and fill in:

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
<summary><b>▶︎ Click to open: Tests</b></summary>

| What | Folder | Command | Tests |
|---|---|---|---|
| Backend | `backend/` | `python -m pytest` | 1,555 |
| Reading spoken prices and days | `frontend/` | `node --test components/voice/quote.test.mjs` | 21 |
| Crop frame | `frontend/` | `node --test components/design/crop-box.test.mjs` | 5 |
| Karigar pages in a browser | `frontend/` | `node components/voice/browser-tests/run.mjs` | 42 |
| Marketplace in a browser | `frontend/` | `node components/voice/browser-tests/run.mjs --market` | 14 |
| App, offline and layouts in a browser | `frontend/` | `node components/voice/browser-tests/run.mjs --pwa` | 20 |
| Sample shops in a browser | `frontend/` | `node components/voice/browser-tests/run.mjs --shops` | 10 |

23 of the backend tests, the marketplace and the app tests need a local test database. Without it, those backend tests are skipped. See [the marketplace setup guide](docs/shivam/marketplace-setup.md).

The tests do not call live Gemini, Sarvam or Supabase.

</details>

<details>
<summary><b>▶︎ Click to open: Credits</b></summary>

**Frontend:** Next.js, React, TypeScript, Tailwind CSS, Radix UI Slot, class-variance-authority, clsx, tailwind-merge, lucide-react, qrcode, supabase-js

**Backend:** FastAPI, Uvicorn, Pydantic, OpenCV, NumPy, HTTPX, python-dotenv, python-multipart, Google Gen AI SDK, supabase-py

**Tests:** pytest, Playwright, axe-core

**APIs and hosting:** Google Gemini (motif), Sarvam AI (Hindi speech), Supabase, Vercel, Render

**Fonts:** Playfair Display, Plus Jakarta Sans and Noto Sans Devanagari, all under the SIL Open Font License

**Photos:** three Taj Mahal photos from Wikimedia Commons, all public domain. Links are in [the photo credits](backend/app/motif/saved/samples/CREDITS.md).

**AI coding tools:** Claude Code, Antigravity

</details>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/divider-phone.svg">
  <img src="assets/readme/divider.svg" width="100%" alt="A string of mela lights">
</picture>
</p>

<h3 align="center"><img src="assets/readme/head-next.png" width="440" alt="Coming next"></h3>

<p align="center">More UP crafts, Bhojpuri and Awadhi, payments.</p>

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/readme/divider-phone.svg">
  <img src="assets/readme/divider.svg" width="100%" alt="A string of mela lights">
</picture>
</p>

<h3 align="center"><img src="assets/readme/head-team.png" width="440" alt="The team"></h3>

- **Lakshya Vats:** carpet chart engine, wool estimate, home page and the design of the whole website
- **Pranjal:** AI motif, orders, database and deployment
- **Arihant:** first version of the frontend
- **Shivam More:** Hindi voice, karigar side, marketplace and its database
