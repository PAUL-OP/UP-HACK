# Browser tests for the artisan screens

Real screens and the real backend, in Chrome at phone and desktop size.

| Command | Speech | What it shows |
|---|---|---|
| `node run.mjs` | A stand-in for Sarvam that returns fixed text | The screens and the order flow work (28 tests) |
| `node run.mjs --live` | Real Sarvam, synthetic speech | Recording, Sarvam, parser, confirm and orders work together (2 tests). Sarvam can mishear, so read a failure before blaming the code |
| `node run.mjs --live --serve` | Real Sarvam, your own voice | For trying it by hand. See `docs/shivam/testing.md` |

Neither test shows how well real artisans are understood.

## You need

- Node 20 or newer, and Google Chrome (or set `CHROME` to its path)
- The backend set up in `backend/.venv` (or set `PYTHON`)
- A backend that includes the orders API. Until `pranjal/motif` is in `main`,
  merge it in a separate clone and set `BACKEND_DIR` to that clone's `backend`
- For `--live`: `SARVAM_API_KEY` in `backend/.env`, and ffmpeg

## Run

    cd frontend/components/voice/browser-tests
    node run.mjs

The first run installs Next.js and builds twice, which takes a few minutes.
Add `--no-build` to run again without changes. `ONLY="double tap" node run.mjs`
runs the tests with that text in their name.

`frontend/` has no Next.js app yet, so `run.mjs` makes a small one in the
temporary folder (or in `TEST_APP_DIR`) and copies the artisan files into it.
Screenshots go to `screenshots/` there. Nothing is written into this repo.

## Good to know

- `orders.json` loses orders that are saved at the same moment. The runner puts
  a lock around the store so that the tests can run side by side. `--no-lock`
  shows the problem. Remove the lock when `store.py` has its own.
- Ports 3123, 3124, 8123 and 8124 must be free.
