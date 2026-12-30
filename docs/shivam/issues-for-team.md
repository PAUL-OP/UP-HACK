# Issues for the team, from Shivam's release check

30 Dec 2026. Checked against `pranjal/motif` (33ecf25) and `lakshya/chart`.
"Ran" means I ran it. "Read" means I found it by reading the code.

## Everyone: two things about voice

1. `POST /api/voice/quote` accepts one more, **optional** form field:
   `asked_for` = `price` or `days`. The artisan screen sends it when only one of
   the two is missing, so that a plain "बीस" can mean 20 days. Without the field
   everything works as in AGENTS.md. The reply and `schemas.py` are unchanged.
2. There is one price field, so the artisan is asked for one price **with all
   costs included**. When they say "15000 और भाड़ा अलग", `price_inr` is null.

## Pranjal

**P1. Orders and quotes are lost when saved together (ran).** Without Supabase,
10 quotes sent two at a time all answered `quoted`, but only 5 were saved. Five
at a time: half got 404 and most orders disappeared.
*Cause:* `store.py` reads and rewrites the whole file without a lock, and
`_read_local()` treats a half-written file as empty.
*Fix:* one `threading.Lock` around read and write, write to a temporary file and
then `os.replace`. *Check:* `run.mjs --no-lock` in the browser tests.

**P2. The chart is missing from orders (read).** `create_order` always saves
`chart=None`, so the artisan cannot see or hear knots, wool or colours.
*Fix:* load the chart by `chart_id` when the order is made. Needs Lakshya's
chart API.

**P3. The carpet size is missing (read).** `OrderCreate`, `Order` and the chart
response have no width or length in feet. An artisan should not quote without the
size. *Fix:* add `width_ft` and `length_ft`. This changes the contract, so please
decide it together. I will show and read them as soon as they exist.

**P4. An accepted quote may not be the one the customer saw (read).** `/accept`
sends no price. If the artisan changes the quote while the customer is looking,
the customer accepts the new one. *Fix:* send the price and days that were shown
and answer 409 if they changed.

**P5. A failed Supabase save looks like a success (read).** `save_order` then
writes the local file and answers 200, but the next read comes from Supabase and
does not find it. On Render the local file is also lost on a restart. *Fix:*
answer 503 when Supabase is configured but fails. *Not tested:* real Supabase.

## Arihant

**A1. The artisan screens need your app.** `frontend/` has no Next.js app and
there is no `arihant/frontend` branch. The screens need the App Router,
TypeScript and Tailwind 4. They use only `next` and `react`. The addresses are
`/artisan`, `/artisan/[id]` and `/artisan/[id]/quote`. Please link to `/artisan`.
Tested with Next.js 16.5.3 and React 19.3.1, also with `cacheComponents` on.

**A2. Shared styling.** There is no `components/ui/` yet, so I used plain
Tailwind colours: `amber-800` buttons, `amber-50` background, `stone-900` text.
Send me your colours and I will change mine.

**A3. API address.** I read `NEXT_PUBLIC_API_URL` (default
`http://localhost:8000`) and `NEXT_PUBLIC_USE_MOCKS`. Please use the same names
and set them on Vercel **before** building. On Render, `FRONTEND_URL` must be the
Vercel address, or the browser blocks every call.

**A4. The microphone needs HTTPS.** Phones allow it only on `https://` or
`localhost`. Test on the Vercel link. If you add a `Permissions-Policy` header,
allow `microphone=(self)`.

**A5. `messages/`.** Add your text next to the `artisan` part and keep that part.

## Lakshya

**L1.** `POST /api/chart` does not exist yet, so nothing shows a real chart in an
order. I use `colours`, `wool_kg`, `total_knots`, the grid and `is_estimate`.
**L2.** The README is yours, so I did not change it. Please add these credits:

    - Sarvam AI (bulbul:v4-flash, saaras:v4): Hindi speech
    - HTTPX, FastAPI, python-multipart, Pydantic: voice API
    - Next.js, React, Tailwind CSS: artisan screens
    - Playwright and axe-core: tests only

## Checked again before the pull request (30 Dec 2026, morning)

| Problem | State |
|---|---|
| P1 to P5 | Open. `pranjal/motif` has no newer commits |
| Chart API (L1) | Open. `POST /api/chart` answers 404 |
| Next.js app, shared styling (A1, A2) | Open. There is no `arihant/frontend` branch |
| Render and Vercel setup, HTTPS (A3, A4) | Nothing in the repo yet |

On a merged copy, with the real Sarvam and **no Gemini key**, one order kept the
same id through: photo (a saved sample motif came back), order, artisan list,
speech, quote and accept. The chart step is missing, and there are no customer
screens or QR page to test.
