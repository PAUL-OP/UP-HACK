# Issues for the team, from Shivam

## 2 January 2027: the app and all layouts, branch `shivam/pwa`

How it works, and the demo: `pwa.md`. The database did not change. New in the API: `GET /api/market/images/{id}?size=card`
gives a small WebP picture for lists, with the same access check.

**Files of others that I changed. Please look at them in the pull request:**

| File | Owner | Change |
|---|---|---|
| `app/layout.tsx` | Arihant | The app frame, icon, theme colour, room for the line at the bottom of iPhones |
| `app/globals.css` | Arihant | Room for the bar at the bottom, no footer in the installed app, very small labels are 13 px in Hindi |
| `components/ui/HeritageChrome.tsx` | Arihant | Website links in the header on a laptop, install button in the footer. "My orders" and "Market" left the header: they are in these links and in the bar |
| `app/orders/page.tsx` | Arihant | Orders of the account are shown above those of this browser |
| `app/accept`, `create`, `design`, `passport`, `request`, `status` | Arihant | One class each: wider on tablets |
| `README.md` | Lakshya | Only the table of tests |
| `app/page.tsx` | Arihant, Lakshya | The header below the home scene, on a laptop only. The scene itself is unchanged |

New files: `app/manifest.ts`, `app/sw.js/`, `app/offline/`, `app/not-found.tsx`, `app/error.tsx`, `components/pwa/`, `public/icons/`.

**Arihant**
1. `next.config.ts` allows pictures from every address (`hostname: "**"`). Then anybody can use our site to
   load and resize any picture on the internet, at our cost. Please allow only the backend and Supabase.
2. To try the preview of this pull request with the live backend, `FRONTEND_URL` on Render has to allow its address.
3. `public/file.svg`, `globe.svg`, `next.svg`, `vercel.svg` and `window.svg` are left from the Next.js template.

**Pranjal**
1. **Private notes stay after signing out.** The new schemes page (`b9d0b07`) copies the notes and checklists of the
   account into `localStorage`, and nothing deletes them. The next person on the same phone sees them (read in
   the code, not tried). Keep the copy per account, and delete it on sign-out once it is saved in Supabase.
   I did not delete it from my side: where `003_opportunities_prep.sql` has not run, it is the only copy.
2. The two requests to Supabase on that page have no timeout (rule 6 in AGENTS.md).
3. For my part there is nothing to run. Please only add the preview address to the redirect addresses in Supabase if
somebody wants to test a new password there.

**Lakshya:** the small labels of the stalls on the home page (भदोही, जल्द आएगा) are under 13 px in Hindi. I did not
touch your page.

**Everyone:** nobody has tried the app on a real phone yet. The list for it is in `testing.md`.

## 31 December 2026: the marketplace branch `shivam/marketplace`

Built after Arihant and Pranjal agreed. It is separate from pull request 8 and changes nothing on
the submission branch. How it works: `marketplace-plan.md`.

- **Pranjal:** please review `database/002_marketplace.sql` and run it on a **new, empty** Supabase
  project first. Steps: `marketplace-setup.md`. Important: it switches on row level security for
  `orders`, so `SUPABASE_KEY` on Render must be the service_role key. I changed your
  `orders/store.py`: the open demo never returns an order that has an owner.
- **Arihant:** your three patches are applied on this branch. I also changed `app/page.tsx` (a
  link) and `app/request/page.tsx` (choosing an artisan), and added `app/market/` and
  `app/account/`. Vercel needs two settings when accounts are switched on.
- **Lakshya (not asked yet, nothing of yours changed):** accepted marketplace orders are not in
  the group wool buying. `GET /api/wool-pool` is open to everybody, so it needs a decision
  first: may total wool from private orders be shown, and to whom?

## 31 December 2026: open now

**Arihant**
1. DONE: Hindi and English on your pages, the customer's name and city, who gave the
   price, and order again are now in the app. The three patch files are deleted.
   How the languages work: `language-guide.md`.
2. The build still fails now and then because of Google Fonts (seen again on 31 Dec).
   Build again if it happens on Vercel.

**Pranjal**
1. The API contract in AGENTS.md needs one more line. The code is in my folder:
   `POST /api/voice/answer  audio file, asked_for: "name"|"place"|"years"|"story", language -> {transcript, text | null}`
2. If the Supabase `orders` table was made before the `customer` column, it needs
   `alter table orders add column if not exists customer jsonb;`. I have not run anything there.
3. Your schemes page works from the dashboard, in both languages and from 320 px up. All
   five official links answered on 31 Dec. Small: the link back is 40 px high, and 44 px
   is easier to tap.
4. A draft of what a public marketplace needs: `marketplace-plan.md`.

**Lakshya:** the wool page works from the dashboard with real accepted orders, in both
languages and from 320 px up. Small: its title is "साथ मिलकर ऊन खरीदें", the team's name
for it is "मिलकर ऊन खरीदें".

**Everyone:** which marketplace parts are possible is in `marketplace-plan.md`.

## 30 December 2026, evening (history)

A1, A2 and P1 below are fixed in `main`. L2 is done.

30 Dec 2026, evening. I merged `main`, `arihant/frontend` (b60976f),
`lakshya/chart` (7403e66) and `pranjal/motif` (5498e39) in a separate worktree. No
conflicts. I ran the whole flow in Chrome with the real backend and real Sarvam.
One order kept its id from request to passport. "Ran" means I saw it happen,
"read" means I found it in the code.

**A 12-line patch fixed A1, A2 and P1.** I tried it in a throwaway copy: 1317 backend
tests and the build passed, and only the missing Gemini key still failed. The fixes
are in the app now, so the patch file is deleted.

## Arihant

**A1. The status page sends about 185 requests a second (ran).** 924 requests in
5 seconds. This can bring down Render or use up Supabase. *Cause:* `state.order` is in the
`useEffect` list in `status/page.tsx`, and every answer sets a new `state.order`.
*Fix:* remove it from the list. With the fix: 1 request in 5 seconds.

**A2. The motif picture and the chart links are broken (ran).** The backend sends
paths like `/api/motif/<id>/image`. The pages ask the frontend for them and get
404. *Fix:* put the API address in front, in `lib/api.ts`, and allow the backend
host in `next.config.ts`.

**A3. The build can fail because of Google Fonts (ran, once in several builds).**
Google sometimes sends Playfair Display addresses that Next.js 15.5.4 cannot
read: "Cannot read properties of null (reading '1')". If Vercel fails with this,
build again. Safer: keep the font files in the repo with `next/font/local`.

**A4. Headings do not use Playfair Display (ran).** `font-[var(...)]` in
`globals.css` sets the font *weight*. Use `font-family: var(...)`.

**A5. A size that was not applied can be ordered (read).** `request/page.tsx`
shows the typed width and length, but the order uses the old chart until "Apply" is
tapped. Show the size of the chart, or block the order.

**A6. `/accept/[id]` can show another order (read).** It uses `state.order`
without checking that its id is the one in the address.

**A7. Small things.** The wool on the passport is not marked "estimate". The start page
always shows "SAMPLE" (ran). A failed picture shows "Confidence: 0%" (ran). "When the
artisan accepts your order" should be "when you accept the quote". The
second status file and the old test script in `frontend/` are deleted.

## Pranjal

**P1. Orders still have no chart (ran).** `create_order` saves `chart=None`, so the
artisan sees no carpet, size, knots or wool, and the passport says 0.0 kg.
`load_chart` now exists. *Fix:* `chart=load_chart(chart_id)`. Then decide what an
unknown chart should do.

**P2. An accepted quote may not be the one the customer saw (read).** `/accept`
sends no price. If the artisan changes the quote at that moment, the customer
accepts the new one.

**P3. No Gemini key on my laptop.** I only got the saved sample motif, so I could
not test live motif finding in the full flow. Please run `team-flow.mjs` with
your key and a real photo.

Fixed, thank you: orders lost when saved together, and hidden Supabase errors.

## Lakshya

**L1.** The chart API works in the full flow: 480 x 672 = 322,560 knots, 13.0 kg,
marked as an estimate. Thank you for `width_ft` and `length_ft`. My screens now
show and read the size, as soon as P1 is fixed.

**L2.** `KnotChart` and `WoolTable` are not there yet, so the customer sees no
picture of the carpet, only links.

**L3.** README credits, please: Sarvam AI (bulbul:v4-flash, saaras:v4), and for tests
Playwright and axe-core.

## Everyone: two things about voice

1. `POST /api/voice/quote` accepts one more, **optional** form field:
   `asked_for` = `price` or `days`. The artisan screen sends it when only one of
   the two is missing, so that a plain "बीस" can mean 20 days. Without the field
   everything works as in AGENTS.md. The reply and `schemas.py` are unchanged.
2. There is one price field, so the artisan is asked for one price **with all
   costs included**. When they say "15000 और भाड़ा अलग", `price_inr` is null.

## Nobody has done yet

- Deployment: nothing in the repo for Render or Vercel. Render needs
  `SARVAM_API_KEY`, `GEMINI_API_KEY`, the Supabase values and `FRONTEND_URL`.
  Vercel needs `NEXT_PUBLIC_API_URL` **before** building.
- A phone needs HTTPS for the microphone.
- Pull requests for `arihant/frontend`, `lakshya/chart` and `pranjal/motif`.
