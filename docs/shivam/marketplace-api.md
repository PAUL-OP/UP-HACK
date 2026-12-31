# Marketplace API

Everything is under `/api/market`. **L** needs a login: `Authorization: Bearer <Supabase token>`.
C is for customers, A for artisans. The field names are in `backend/app/market/models.py`.
Lists of the marketplace give `{items, more}`, 24 at a time, next with `offset`.

| | Address | Does |
|---|---|---|
| L | `GET /me` | `{profile, shop}`, `profile` is null until the next step |
| L | `POST /me` | `{role, name, city}`, once |
| L | `PATCH /me` | `{name, city}` |
| | `GET /artisans` | `search, craft, district, custom, workshops, offset` |
| | `GET /artisans/{id}` | `{shop, products, workshops, reviews}` |
| | `GET /products` | `search, craft, district, min_price, max_price, kind, custom, offset` |
| | `GET /products/{id}` | |
| | `GET /workshops`, `/workshops/{id}` | `search, craft, district, kind, offset` |
| | `GET /passport/{order_id}` | accepted orders only, no customer and no price |
| | `GET /images/{id}` | public pictures, or your own with a login |
| A | `PUT /shop` | the whole shop, `published` shows or hides it |
| A | `GET, POST /my/products`, `PUT /my/products/{id}?seen=` | `seen` is the `updated_at` you saw |
| A | `GET, POST /my/workshops`, `PUT /my/workshops/{id}?seen=` | |
| L | `POST /images` | form: `image`, `product_id?` -> `{id}` |
| L | `DELETE /images/{id}` | own |
| C | `GET /favourites`, `PUT, DELETE /favourites/{artisan_id}` | |
| L | `GET /orders`, `/orders/{id}` | own. One order also has `quotes, messages, events, review` |
| C | `POST /orders` | `client_key` and one of `product_id`, `artisan_id` + `chart_id`, `reorder_of` |
| A | `POST /orders/{id}/quote` | `{price_inr, days, reason, seen_version}` |
| A | `POST /orders/{id}/confirm` | product at its listed price |
| C | `POST /orders/{id}/accept` | `{version}` |
| L | `POST /orders/{id}/end` | customer cancels, artisan declines, before acceptance |
| A | `POST /orders/{id}/progress` | `{seen_status, status, note, photo_id}`. Same status: only a note |
| L | `POST /orders/{id}/messages` | `{client_key, body, kind: text or change, price_inr?, days?}` |
| C | `POST /orders/{id}/review` | `{rating, body}` |
| C | `POST /workshops/{id}/bookings` | `{seats, note}` |
| L | `GET /bookings`, `POST /bookings/{id}/accept, decline, cancel` | |

**Errors** are `{detail: "code"}`, for example `signed_out` (401), `not_allowed` (403),
`not_found` (404), `stale_quote`, `wrong_status`, `no_stock`, `no_places` (409),
`not_set_up` (503). Wrong fields give 422. The screens have a sentence in both
languages for each. Somebody else's order is `not_found`, so nobody learns that it exists.

`client_key` is a random UUID made once per form. The same key again gives the same order.
