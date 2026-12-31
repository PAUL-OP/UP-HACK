# Marketplace: what works and what does not

31 Dec 2026. Checked against AGENTS.md (scope and API contract) and `schemas.py`.

**The short version:** an artisan can make a storefront and a product catalogue. Both
stay **in that one browser**, and every screen says that customers cannot see them.
There is no public marketplace, because the app has no login: without one, anybody
could change anybody's shop.

| Module | State | What exists, or what is missing |
|---|---|---|
| A. Storefront | PROTOTYPE | `/artisan/shop`: name, place and years from the profile, photo, kind of work, story by voice or typing, what the artisan offers, products, past work |
| B. Product catalogue | PROTOTYPE | `/artisan/products`: add, change, remove, photo, size, material, approximate price, description by voice or typing. Up to 12 products |
| C. Customer marketplace | BLOCKED | Needs shared storage, a stable artisan id and a login (Pranjal), and pages (Arihant). A page that shows only products from the same browser would be misleading, so it was not built |
| D. Negotiation | PARTLY IMPLEMENTED | The artisan can send a new price and days until the customer accepts. After that the server refuses changes. A customer asking for a change, and a history of quotes, are BLOCKED: no field for either |
| E. Weaving progress | BLOCKED | `status` has only requested, quoted, accepted |
| F. Favourite artisans | BLOCKED | No stable artisan id. Two artisans can have the same name |
| G. Order again | IMPLEMENTED as a patch, waiting for Arihant | `customer-reorder.patch`: a button on an accepted passport. Makes a new order, the old one stays. Tested in a copy |
| H. Workshops, apprentices | PROTOTYPE | Two ticks on the storefront. "This is only information. Nothing can be booked here" |
| I. Reviews | BLOCKED | No customer login and no "finished" status, so nobody could tell a real buyer |

Past work and all shop details are what the artisan says. The screen says that nobody
has checked them. Phone numbers are refused in names, stories and descriptions. Photos
are made small in the browser, which also removes the hidden place and time.

## For Pranjal: what would make it public (nothing of this was run)

1. A login for artisans (for example Supabase Auth) that gives a stable `artisan_id`.
2. Then tables like these, with row level security so that only the owner can write:

```sql
create table artisans (
    id uuid primary key references auth.users(id) on delete cascade,
    name text not null, place text not null,
    experience_years integer not null check (experience_years between 0 and 80),
    craft text not null, story text not null default '', photo_url text,
    custom boolean not null default false,
    workshop boolean not null default false,
    apprentice boolean not null default false
);
create table products (
    id uuid primary key default gen_random_uuid(),
    artisan_id uuid not null references artisans(id) on delete cascade,
    name text not null, text text not null default '',
    craft text not null, material text not null,
    width_ft integer, length_ft integer, price_inr integer,
    custom boolean not null default false, past boolean not null default false,
    photo_url text
);
alter table artisans enable row level security;
alter table products enable row level security;
create policy "all can read" on artisans for select using (true);
create policy "owner writes" on artisans for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "all can read" on products for select using (true);
create policy "owner writes" on products for all using (auth.uid() = artisan_id) with check (auth.uid() = artisan_id);
```

The field names match `frontend/components/voice/shop.ts`, so the screens can stay as
they are. This is a draft to discuss, not a tested migration.
