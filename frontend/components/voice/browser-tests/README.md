# Browser tests for the artisan screens

Real screens and the real backend, in Chrome at phone and desktop size.

| Command | Speech | What it shows |
|---|---|---|
| `node run.mjs` | A stand-in for Sarvam that returns fixed text | The screens and the order flow work (42 tests) |
| `node run.mjs --market` | A real local Postgres with our tables and rules, stand-ins for Supabase login and for Sarvam | The whole marketplace with separate accounts (14 tests). Setup: `docs/shivam/marketplace-setup.md` |
| `node run.mjs --pwa` | The same database with sample data | Installing, offline, updates, menus, all layouts from 320 to 1920 px, and nothing private kept on the phone (20 tests) |
| `node run.mjs --shops` | The same database with sample data | The four sample shops: every picture, page, search, filter, order and dashboard (10 tests) |
| `node run.mjs --demo` | No tests | The marketplace with sample people and orders, to try by hand: `docs/shivam/pwa.md` |
| `node run.mjs --live` | Real Sarvam, synthetic speech | Recording, Sarvam, parser, confirm, orders and profile work together (3 tests). Sarvam can mishear, so read a failure before blaming the code |
| `node team-flow.mjs photo.jpg` | Real Sarvam, synthetic speech | The whole flow on the **running** app: customer, artisan, customer |
| `node run.mjs --live --serve` | Real Sarvam, your own voice | For trying it by hand. See `docs/shivam/testing.md` |

No test here shows how well real artisans are understood.

## You need

- Node 20 or newer, and Google Chrome (or set `CHROME` to its path)
- The backend set up in `backend/.venv` (or set `PYTHON`)
- For `--live`: `SARVAM_API_KEY` in `backend/.env`, and ffmpeg

## Run

    cd frontend/components/voice/browser-tests
    node run.mjs

The first run installs Next.js and builds twice, which takes a few minutes.
Add `--no-build` to run again without changes. `ONLY="double tap" node run.mjs`
runs the tests with that text in their name.

`run.mjs` tests a **copy** of the real app in `frontend/`, in the temporary folder
(or in `TEST_APP_DIR`), because it needs two builds. Screenshots go to
`screenshots/` there. Nothing is written into this repo.

## Good to know

- `shots.mjs` takes the pictures in `docs/shivam/screenshots/app`, from the running `--demo`.
- Ports 3123, 3124, 3125, 8123 and 8124 must be free. `PORT_OFFSET=200` moves them all.
- `team-flow.mjs` needs the backend and frontend running. Set `APP_URL` and
  `API_URL` (default `http://localhost:3000` and `http://localhost:8001`). It
  makes one real order there.
