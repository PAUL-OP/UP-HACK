# Marketplace: how it is built

31 Dec 2026, branch `shivam/marketplace`. It is **not** part of the submission branch.
Set it up and try it: `marketplace-setup.md`. Every address: `marketplace-api.md`.

## The parts

```mermaid
flowchart LR
  C[Customer's browser] & A[Artisan's browser] --> N[Next.js pages]
  N -- email and password --> SA[Supabase Auth]
  SA -- token --> N
  N -- requests with the token --> F[FastAPI /api/market]
  F -- the same token --> DB[(Supabase Postgres<br/>row level security)]
  F -- the same token --> ST[(Supabase Storage<br/>private bucket)]
  N -- recordings --> V[FastAPI /api/voice] --> S[Sarvam]
  F -- chart by its id --> K[Knot chart files]
```

- **Passwords** go straight from the browser to Supabase. Our backend never sees them.
- **The database decides who may do what.** The backend passes on the person's own token
  and has no master key for the marketplace. If a screen or an endpoint had a mistake, the
  rules in the tables would still refuse.
- **Changes of an order are database functions** (`place_order`, `submit_quote`,
  `accept_quote`, ...). Each locks the order, checks who asks and in which state it is,
  and writes the history in the same step.
- **Without the three Supabase settings the app works as before**: the photo to carpet
  flow, open demo orders, wool, schemes and passport. Account pages then say that
  accounts are not switched on.

## Who may do what

| | Visitor | Customer | Artisan |
|---|---|---|---|
| Published shops, products, workshops, reviews, passports | see | see | see |
| Shop, products, workshops, their photos | - | - | own only |
| Orders, quotes, messages, progress | - | own only | own only |
| Give a price, confirm, record progress | - | - | own orders |
| Order, accept a price, review, favourite, ask for a workshop place | - | yes | - |

The role is chosen once and cannot be changed, not even through the database API. There is
no admin role. A customer's email is shown to nobody. The artisan sees the customer's name and town.
A review shows only the first name.

## Tables

```mermaid
erDiagram
  auth_users ||--o| profiles : "login"
  profiles ||--o| artisans : "role artisan"
  artisans ||--o{ products : sells
  products ||--o{ images : "up to 4"
  artisans ||--o{ workshops : offers
  profiles ||--o{ bookings : asks
  workshops ||--o{ bookings : has
  profiles ||--o{ orders : "as customer"
  artisans ||--o{ orders : "as artisan"
  products ||--o{ orders : "copied into"
  orders ||--o{ quotes : "every version"
  orders ||--o{ messages : has
  orders ||--o{ order_events : history
  orders ||--o| reviews : "one, when completed"
  profiles ||--o{ favourites : keeps
  artisans ||--o{ favourites : "is kept"
```

`orders` is Pranjal's table with more columns. Orders of the open demo have no owner and
stay as they are. The demo endpoints never return an order that has an owner.

## An order

```mermaid
stateDiagram-v2
  [*] --> requested
  requested --> accepted: product at its listed price, artisan confirms
  requested --> quoted: artisan gives a price
  quoted --> quoted: new version, old ones stay
  quoted --> accepted: customer accepts this version
  requested --> declined: artisan
  requested --> cancelled: customer
  quoted --> declined
  quoted --> cancelled
  accepted --> materials --> weaving --> finishing --> ready --> completed
  accepted --> ready: product that is already made
```

- **Accepted is not paid.** No money moves in the app, and the pages say so.
- Two open quote screens: the older one is refused. A quote changed after the customer
  looked cannot be accepted by accident. A double tap makes one order.
- Order again makes a new order at today's price. The first one is not touched.
- A review needs a completed order of that customer. One per order, can be changed for 30 days.

## What was asked, and where it is

| | State | Where |
|---|---|---|
| Accounts, roles, password recovery | WORKS LOCALLY, real Supabase NOT TESTED | `/account` |
| Shop: photo, story by voice, publish, preview, move the old phone-only details after a yes | WORKS LOCALLY | `/artisan/shop` |
| Products: photos, stock or made to order, archive | WORKS LOCALLY | `/artisan/products` |
| Marketplace: search, filters, pages | WORKS LOCALLY | `/market` |
| Order a product; own photo to a chosen artisan | WORKS LOCALLY | `/market/products/…`, `/request` |
| Messages, change requests, quote versions, spoken quotes | WORKS LOCALLY | order pages |
| Progress with notes and photos, expected date | WORKS LOCALLY | order pages |
| Favourites, order again, QR passport | WORKS LOCALLY | `/account`, `/market/passport/…` |
| Workshops and apprenticeships with requests and places | WORKS LOCALLY | `/artisan/workshops` |
| Reviews from completed orders | WORKS LOCALLY | shop and order pages |
| Marketplace orders in group wool buying | **BLOCKED: needs Lakshya** | `/artisan/wool` still counts the open demo orders only |
| Public on the internet | **BLOCKED: needs Pranjal** to run the migration on a Supabase project | `marketplace-setup.md` |

"Works locally" means: tested in Chrome with separate accounts, the real backend and a
real Postgres with these tables and rules. Supabase's login and file server were replaced by
small stand-ins (`database/local/`).

## Known limits

- Nobody checks what artisans write about themselves. The pages say so.
- Somebody who calls the database directly, not through our backend, could attach a chart
  with wrong numbers to their own request, or write a phone number into their own shop text.
- No email or push message tells people about news. Open order pages ask every 10 seconds.
- The spoken quote and descriptions were tested here with a stand-in for Sarvam. The voice
  code itself is unchanged (`testing.md`).
- No report button and no moderation for texts and photos. Needed before real strangers use it.
