# KALASetu as an app: how it works, demo, limits

One website, one code base. On a laptop it is a website with a header and side menu. On a phone it has
a bar at the bottom. Installed, it opens in its own window without the browser's address bar.
The account, orders and database are the same everywhere.

## How it is built (`frontend/components/pwa/`)

| Part | File | What it does |
|---|---|---|
| Manifest | `app/manifest.ts` | Name, colours, icons, shortcuts. `id` is `/`: never change it, phones know the app by it |
| Icons | `public/icons/` | The क of our logo in an arch. 192, 512, both also "maskable", and 180 for iPhones |
| Service worker | `worker.js`, served at `/sw.js` by `app/sw.js/route.ts` | Keeps the empty pages and files for offline use |
| Install, offline, updates | `app.ts`, `AppFrame.tsx`, `Install.tsx` | One small store for the whole site |
| Menus | `BottomNav.tsx`, `SiteLinks` in `ui/HeritageChrome.tsx`, `SideMenu` in `voice/ArtisanShell.tsx` | Below 1024 px: bar at the bottom. From 1024 px: header links (customer), side menu (artisan). Never two |
| What is being typed | `voice/draft.ts` | Kept in this tab until it is sent or the person signs out |

The layout depends only on the width of the window. "Installed" changes two things: the website
footer is hidden on phones, and the install button disappears. The browser's name is read only to
show the right install steps on an iPhone.

## What is kept on the phone, and what never is

Kept: ten empty pages (home, create, orders, market, account, artisan home, orders, more, schemes, and the
offline page) and files that are the same for everybody (scripts, fonts, icons, sample photos).

Never kept: anything from the backend or Supabase. No logins, names, orders, messages, private photos or
prices. The worker leaves every request to another address, and everything that is sent, alone. So after
signing out nothing private is left. A test reads everything that was kept and checks this.

One exception, outside this part: the notes on the schemes page stay in the browser (see `issues-for-team.md`, Pranjal).

**Without internet**
- The ten pages open. Other pages show "No internet" and a button to try again.
- Orders, products and messages are not shown, so that nobody sees an old price.
- Sending, speaking and making a design say that they need the internet. Nothing is queued or sent
  later by itself: the text stays on the screen and the person taps again.

**New version:** a note appears with "Update" and "Later". Only "Update" loads the page again, once, and only in that window.

## Install

| Device | How |
|---|---|
| Android (Chrome), computer (Chrome, Edge) | The "Install the app" card or button, or the browser's own menu |
| iPhone, iPad (Safari) | Share button, "Add to Home Screen", "Add". Then sign in once more: the app has its own storage |
| Firefox on a computer | Cannot install. The website works as usual |

"Not now" hides the card for three months. The button stays in the footer and under "More".

## Demo on this computer

Needs the setup in `marketplace-setup.md` once. In PowerShell:

```powershell
cd "D:\UP WALA HACK\UP-HACK\frontend"
$env:KALASETU_LOCAL_DB = "D:\UP WALA HACK\_local-db"
node components/voice/browser-tests/run.mjs --demo          # add --live for the real Sarvam (needs the key)
```

It builds, fills a fresh database with sample data, and prints the addresses. Ctrl+C stops it and
deletes the data. Everything in it is marked as a sample.

| | Address | Account | Password |
|---|---|---|---|
| Customer | http://localhost:3123/ | `customer@demo.example` | `demo-only-local` |
| Artisan | http://localhost:3123/artisan | `artisan@demo.example` | `demo-only-local` |
| Backend | http://localhost:8123/docs | | |

| Other shops | `/market/artisans/...`, printed at the start | `sunita@demo.example`, `imran@demo.example`, `kavita@demo.example` | `demo-only-local` |

These accounts exist only in that local database. Never make them on the live site. The seeder refuses any
address that is not this computer.

**The four sample shops:** Ramlal (knotted, in Hindi), Sunita (durries), Imran (ready-made only) and Kavita (made to
order), with six carpets for sale. People and carpets are invented, and the pages say so. The pictures were made
with AI: `frontend/components/voice/browser-tests/demo-photos/CREDITS.md`. Texts and prices: `demo-catalogue.mjs` beside it.
The big picture of a shop is its first "earlier work" with a photo, or else its featured carpet. The database has no field
of its own for it, nor for a shop name or languages: these are written in the name and the story.
Screens: `screenshots/shops/`.

**Ports in use?** `$env:PORT_OFFSET = "200"` moves everything: the site is then at http://localhost:3323.

**As a phone:** Chrome, F12, then Ctrl+Shift+M, and choose a width of 390. **Install:** the icon at the right of the
address bar. `localhost` is allowed without HTTPS. **Offline:** F12, Network, "Offline", then reload.

**On a real phone:** the microphone, installing and the service worker need HTTPS. An address like
`http://192.168.x.x` does not work, and please do not switch off the browser's security for it. Use the
Vercel preview of the pull request. Its backend must allow that address (`FRONTEND_URL` on Render, Arihant and Pranjal).

### Five minutes
1. **Customer, laptop:** home, *Market*, filter by price, open a carpet, go back: the filter is still there.
2. **Customer:** open the artisan's shop, then *Orders*: one waits for an answer, one is being woven.
3. **Artisan, window of 390 px, Hindi:** the home page with counts, open the new order, *listen*.
4. **Artisan:** speak "पंद्रह हज़ार रुपये, बीस दिन" (with `--live`), check the numbers, हाँ. Or type them.
5. **Customer:** the price appears by itself. Accept it. Open the passport: it says "not finished yet".
6. **Artisan:** next step with a photo.
7. Install the app, switch off the internet, open it: it says so, and a message is not sent.

There are no payments. "Accepted" does not mean paid, and the passport is not a certificate.

## Limits
- **Not tested on a real phone,** and not in Safari or Firefox. Chrome on a computer only imitates a phone.
- No push notifications. An open order asks for news every 10 seconds, only while it is on the screen.
- The first visit needs the internet.
- Drafts are kept in one tab. Photos in a form are kept too, unless they are too big for the browser's storage.

## Later, not built
Full digital Gurukul, course writing by AI, technique videos, learner progress, a marketplace for
suppliers, automatic mela sign-up, the five other crafts, online payment, notifications.
