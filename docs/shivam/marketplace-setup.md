# Marketplace: setup, demo, going live

> Online since 31 December 2026 (see `docs/status/pranjal.md`). "Going live" below is kept for a new project.
> A demo with ready sample people and orders: `run.mjs --demo`, see `pwa.md`.

## Try it on your computer (Windows)

It needs a folder with three free tools. Nothing is installed into Windows. On Shivam's laptop
it exists already: `D:\UP WALA HACK\_local-db`.

```bash
mkdir local-db && cd local-db
npm install @embedded-postgres/windows-x64@17                 # Postgres
# PostgREST 14.18 for Windows from github.com/PostgREST/postgrest/releases -> pgrst14/postgrest.exe
#   (version 18 stops at once: a DLL is missing in the Windows file)
pip install --target pylib "psycopg[binary]"
export KALASETU_LOCAL_DB=/path/to/local-db
```

Then, from `frontend/`:

```bash
node components/voice/browser-tests/run.mjs --market --serve   # keeps it running at http://localhost:3123
node components/voice/browser-tests/run.mjs --market           # the browser tests
```

`PYTHON` names the backend's Python, `TEST_APP_DIR` the folder for the test copy. A
fresh database is made each time and deleted at the end. Backend and database tests:
`python -m pytest tests/test_market.py` in `backend/`.

## Demo, about 4 minutes

Use two browsers, or one normal and one private window. Create both accounts yourself.
There are no shared passwords, and none should be put on the live site.

1. **Artisan:** `/artisan/shop`, create an account, fill in the shop by voice, *publish*. Add a product.
2. **Customer:** `/market` without an account. Search, filter, open the shop.
3. **Customer:** *Commission a carpet*, upload a photo, see the knot chart, send the request.
4. **Artisan:** `/artisan`, open the new order, *listen*, *speak the price*, हाँ.
5. **Customer:** ask for another price. **Artisan:** new price. **Customer:** accept.
6. **Artisan:** next steps with a photo. **Customer:** sees them, opens the QR passport, reviews, orders again.

Say it clearly: accepted does not mean paid, and artisans' details are not checked by us.

## Going live: only with Pranjal's yes

**For another project, try it on a new, empty one first.**

1. Make a backup of the live `orders` table.
2. **Check `SUPABASE_KEY` on Render first.** The migration switches on row level security for
   `orders`. The demo endpoints then need the *service_role* key. With an *anon* key they stop working.
3. SQL editor: run `database/002_marketplace.sql`. It is one transaction: all or nothing.
4. Settings (the anon key is meant to be public, the service key never is):

   | Where | Name | Value |
   |---|---|---|
   | Render | `SUPABASE_URL` | project address |
   | Render | `SUPABASE_ANON_KEY` | anon key |
   | Vercel | `NEXT_PUBLIC_SUPABASE_URL` | project address |
   | Vercel | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |

5. Supabase, Authentication: turn on *Email*, set the shortest password to 8, *Site URL* to the
   Vercel address, and add `https://<site>/account/reset` to the redirect addresses.
   Supabase's own mail service sends only a few emails per hour: use your own SMTP, or
   decide as a team about email confirmation.
6. Check with two new accounts: login, photo upload, one order, password email, and that
   the open demo flow still works.

**Back:** remove the two Vercel settings and the pages say that accounts are off. To remove the tables:
`database/002_marketplace_down.sql`. It refuses while marketplace orders exist, so nobody's
orders are deleted by accident. The bucket's photos have to be removed in Supabase.
