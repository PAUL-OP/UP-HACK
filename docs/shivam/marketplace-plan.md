# Marketplace extension: what is supported and what is not

31 Dec 2026. Checked against AGENTS.md (scope and API contract) and `schemas.py`.
**Nothing marked PLANNED or BLOCKED is on any screen.** AGENTS.md does not list a
marketplace, so each of these needs a yes from the team first.

| Module | State | What is missing |
|---|---|---|
| A. Storefront | PARTLY | The profile (name, place, years) is built and goes with each quote. A public page is BLOCKED: no artisan id, no login, no endpoint |
| B. Product catalogue | BLOCKED | A table, image upload and an endpoint (Pranjal), and a login. Products kept in one browser would not be a public shop |
| C. Changed quote | PARTLY | The artisan can already send a new price and days until the customer accepts. A customer asking for a design change is BLOCKED: no field for it |
| D. Weaving progress | BLOCKED | `status` has only requested, quoted, accepted |
| E. Favourite artisans | BLOCKED | No stable artisan id. Two artisans can have the same name |
| F. Order again | PLANNED | The API can do it: `POST /api/orders` with the same `chart_id` makes a new order and leaves the old one alone. It needs a button on the passport or status page (Arihant) |
| G. Workshops, apprenticeships | PLANNED | No field in `Artisan`. AGENTS.md leaves courses out of this version |
| H. Reviews | BLOCKED | No customer login and no "finished" status, so nobody could tell a real buyer |

Extra profile fields (craft, story, custom orders) are left out for the same reason:
`Artisan` has only `name`, `place` and `experience_years`, so no customer would see them.

**What would unblock most of it:** an artisan login with a stable id.
