"""The marketplace: /api/market/...

Send "Authorization: Bearer <Supabase access token>" for everything that belongs to a
person. The public pages work without it. All errors are {"detail": "<short code>"}.
The full list with examples: docs/shivam/marketplace-api.md
"""

import re
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile

from app.chart.storage import load_chart
from app.market import db
from app.market.db import fail
from app.market.images import card_picture, clean_picture
from app.market.models import (Accept, Account, Booking, Craft, End, Message, NewAccount, NewOrder,
                               NewQuote, Product, Progress, Review, Shop, Workshop)
from app.motif.validate import MAX_BYTES

router = APIRouter(tags=["market"])
Reader = Annotated[Optional[str], Depends(db.token_or_none)]  # may be signed in
User = Annotated[str, Depends(db.token_needed)]
Offset = Annotated[int, Query(ge=0, le=10_000)]
PAGE = 24
INDIA = timezone(timedelta(hours=5, minutes=30))


def _page(rows: list[dict]) -> dict:
    return {"items": rows[:PAGE], "more": len(rows) > PAGE}


def _filters(search: str, columns: tuple[str, ...], offset: int, **same) -> list[tuple[str, str]]:
    params = [("limit", str(PAGE + 1)), ("offset", str(offset))]
    words = re.sub(r"[^\w\s-]|_", " ", search).split()[:6]  # no signs with a meaning in a filter
    for word in words:
        params.append(("or", "(" + ",".join(f"{column}.ilike.*{word}*" for column in columns) + ")"))
    return params + [(key, value) for key, value in same.items() if value is not None]


def _is(value) -> str | None:
    return None if value is None or value == "" else f"eq.{value}"


def _like(text: str) -> str | None:
    clean = " ".join(re.sub(r"[^\w\s-]|_", " ", text).split())
    return f"ilike.*{clean}*" if clean else None


# ---------- Account ----------
@router.get("/me")
def me(user: User) -> dict:
    """profile is null until the person has chosen customer or artisan."""
    profiles = db.query(user, "profiles", {"select": "*"})
    profile = profiles[0] if profiles else None
    shop = db.one(user, "artisans", profile["id"]) if profile and profile["role"] == "artisan" else None
    return {"profile": profile, "shop": shop}


@router.post("/me", status_code=201)
def create_me(body: NewAccount, user: User) -> dict:
    db.run(user, "create_profile", role=body.role, name=body.name, city=body.city)
    return me(user)


@router.patch("/me")
def change_me(body: Account, user: User) -> dict:
    profile = _my_profile(user)
    db.write(user, "PATCH", "profiles", {"id": f"eq.{profile['id']}"}, body.model_dump())
    return me(user)


def _my_profile(user: str, role: str | None = None) -> dict:
    rows = db.query(user, "profiles", {"select": "*"})
    if not rows or (role and rows[0]["role"] != role):
        raise fail(403, "not_allowed")
    return rows[0]


# ---------- Shops ----------
@router.get("/artisans")
def artisans(reader: Reader, search: Annotated[str, Query(max_length=80)] = "", craft: Optional[Craft] = None,
             district: Annotated[str, Query(max_length=80)] = "", custom: Optional[bool] = None,
             workshops: Optional[bool] = None, offset: Offset = 0) -> dict:
    return _page(db.query(reader, "market_artisans", _filters(
        search, ("name", "skills"), offset, published="is.true", craft=_is(craft), district=_like(district),
        custom="is.true" if custom else None, has_workshops="is.true" if workshops else None,
        order="rating.desc.nullslast,created_at.desc,id")))


@router.get("/artisans/{artisan_id}")
def artisan(artisan_id: UUID, reader: Reader) -> dict:
    """A whole shop. Its owner also gets it before it is published, to look at it first."""
    shop = db.one(reader, "market_artisans", str(artisan_id))
    mine = {"artisan_id": f"eq.{artisan_id}", "limit": "100"}
    return {
        "shop": shop,
        "products": db.query(reader, "market_products", mine | {
            "status": "eq.published", "order": "featured.desc,created_at.desc,id"}),
        "workshops": db.query(reader, "market_workshops", mine | {
            "status": "eq.published", "ends_on": f"gte.{_today()}", "order": "starts_on,id"}),
        "reviews": db.query(reader, "reviews", mine | {
            "select": "id,product_id,customer_name,rating,body,created_at", "order": "created_at.desc", "limit": "50"}),
    }


def _today() -> str:
    return datetime.now(INDIA).date().isoformat()


@router.put("/shop")
def save_shop(body: Shop, user: User) -> dict:
    owner = _my_profile(user, "artisan")
    return db.write(user, "PATCH", "artisans", {"id": f"eq.{owner['id']}"}, body.model_dump(mode="json"))[0]


# ---------- Products ----------
@router.get("/products")
def products(reader: Reader, search: Annotated[str, Query(max_length=80)] = "", craft: Optional[Craft] = None,
             district: Annotated[str, Query(max_length=80)] = "", custom: Optional[bool] = None,
             kind: Optional[Literal["ready", "made_to_order"]] = None,
             min_price: Annotated[Optional[int], Query(ge=0)] = None,
             max_price: Annotated[Optional[int], Query(ge=0)] = None, offset: Offset = 0) -> dict:
    params = _filters(search, ("name", "artisan_name"), offset, status="eq.published", artisan_published="is.true",
                      kind=_is(kind) or "neq.past_work", craft=_is(craft), district=_like(district),
                      custom="is.true" if custom else None, order="created_at.desc,id")
    if min_price is not None:
        params.append(("price_inr", f"gte.{min_price}"))
    if max_price is not None:
        params.append(("price_inr", f"lte.{max_price}"))
    return _page(db.query(reader, "market_products", params))


@router.get("/products/{product_id}")
def product(product_id: UUID, reader: Reader) -> dict:
    return db.one(reader, "market_products", str(product_id))


@router.get("/my/products")
def my_products(user: User) -> list[dict]:
    owner = _my_profile(user, "artisan")
    return db.query(user, "market_products", {
        "artisan_id": f"eq.{owner['id']}", "order": "created_at.desc,id", "limit": "200"})


@router.post("/my/products", status_code=201)
def add_product(body: Product, user: User) -> dict:
    return db.write(user, "POST", "products", body=body.model_dump())[0]


def _change(user: str, table: str, row_id: UUID, seen: str, values: dict) -> dict:
    """seen is the updated_at the person saw. If something changed since then, for example
    the stock because of a sale, nothing is saved."""
    changed = db.write(user, "PATCH", table, {"id": f"eq.{row_id}", "updated_at": f"eq.{seen}"}, values)
    if not changed:
        raise fail(409, "changed_meanwhile")
    return changed[0]


@router.put("/my/products/{product_id}")
def change_product(product_id: UUID, body: Product, user: User, seen: datetime) -> dict:
    return _change(user, "products", product_id, seen.isoformat(), body.model_dump())


# ---------- Pictures ----------
@router.post("/images", status_code=201)
def add_image(user: User, image: UploadFile = File(...), product_id: Optional[UUID] = Form(default=None)) -> dict:
    owner = _my_profile(user, "artisan")
    picture = clean_picture(image.file.read(MAX_BYTES + 1))
    if picture is None:
        raise fail(400, "bad_image")
    row = {"id": str(uuid4()), "owner_id": owner["id"], "product_id": str(product_id) if product_id else None}
    db.write(user, "POST", "images", body=row)
    try:
        db.put_file(user, f"{owner['id']}/{row['id']}.jpg", picture)
    except Exception:
        db.write(user, "DELETE", "images", {"id": f"eq.{row['id']}"})
        raise
    return {"id": row["id"]}


@router.get("/images/{image_id}")
def get_image(image_id: UUID, reader: Reader, size: Literal["full", "card"] = "full") -> Response:
    row = db.one(reader, "images", str(image_id))
    picture = db.get_file(reader, f"{row['owner_id']}/{image_id}.jpg")
    small = card_picture(picture) if size == "card" else None
    # Not kept by shared caches: a shop can be closed at any time.
    return Response(small or picture, media_type="image/webp" if small else "image/jpeg", headers={
        "Cache-Control": "private, max-age=300", "Vary": "Authorization", "X-Content-Type-Options": "nosniff"})


@router.delete("/images/{image_id}", status_code=204)
def delete_image(image_id: UUID, user: User) -> None:
    gone = db.write(user, "DELETE", "images", {"id": f"eq.{image_id}"})
    if not gone:
        raise fail(404, "not_found")
    db.remove_file(user, f"{gone[0]['owner_id']}/{image_id}.jpg")


# ---------- Favourites ----------
@router.get("/favourites")
def favourites(user: User) -> list[dict]:
    ids = [row["artisan_id"] for row in db.query(user, "favourites", {"select": "artisan_id", "order": "created_at.desc", "limit": "200"})]
    if not ids:
        return []
    shops = {shop["id"]: shop for shop in db.query(user, "market_artisans", {"id": f"in.({','.join(ids)})"})}
    return [shops.get(artisan_id) or {"id": artisan_id, "name": None} for artisan_id in ids]  # None: not public now


@router.put("/favourites/{artisan_id}", status_code=204)
def add_favourite(artisan_id: UUID, user: User) -> None:
    try:
        db.write(user, "POST", "favourites", body={"artisan_id": str(artisan_id)})
    except Exception as error:
        if getattr(error, "detail", None) != "duplicate":  # already there is fine
            raise


@router.delete("/favourites/{artisan_id}", status_code=204)
def remove_favourite(artisan_id: UUID, user: User) -> None:
    db.write(user, "DELETE", "favourites", {"artisan_id": f"eq.{artisan_id}"})


# ---------- Orders ----------
ORDER = "id,chart_id,chart,budget_inr,deadline_days,customer,status,quote,created_at,artisan_id,product_id,product,quantity,note,reorder_of,accepted_at,updated_at,shop:artisans(name,place,district,published)"


def _order(row: dict) -> dict:
    """The Order of AGENTS.md plus what the marketplace adds."""
    due = None
    if row["accepted_at"] and row["quote"]:
        due = (datetime.fromisoformat(row["accepted_at"]).astimezone(INDIA) + timedelta(days=row["quote"]["days"])).date().isoformat()
    return row | {"chart_id": row["chart_id"] or "", "due_on": due}


@router.get("/orders")
def orders(user: User, offset: Offset = 0) -> dict:
    rows = db.query(user, "orders", {"select": ORDER, "order": "created_at.desc,id", "limit": "101", "offset": str(offset)})
    return {"items": [_order(row) for row in rows[:100]], "more": len(rows) > 100}


@router.get("/orders/{order_id}")
def order(order_id: str, user: User) -> dict:
    mine = {"order_id": f"eq.{order_id}", "limit": "500"}
    row = _order(db.one(user, "orders", order_id, ORDER))
    messages = db.query(user, "messages", mine | {"select": "id,sender_id,kind,body,price_inr,days,created_at", "order": "id.desc"})
    return row | {
        "quotes": db.query(user, "quotes", mine | {"select": "version,price_inr,days,reason,created_at", "order": "version"}),
        "messages": [{**m, "from_artisan": m.pop("sender_id") == row["artisan_id"]} for m in reversed(messages)],
        "events": db.query(user, "order_events", mine | {"select": "id,status,note,photo_id,created_at", "order": "id"}),
        "review": db.run(user, "my_review", order=order_id),
    }


@router.post("/orders", status_code=201)
def place_order(body: NewOrder, user: User) -> dict:
    chart = None
    if body.chart_id and not body.reorder_of:
        chart = load_chart(body.chart_id)
        if chart is None:
            raise fail(404, "chart_not_found")
    if not (body.product_id or body.reorder_of) and not (body.artisan_id and body.budget_inr and body.deadline_days):
        raise fail(400, "invalid")
    made = db.run(user, "place_order", client_key=str(body.client_key),
                  artisan=str(body.artisan_id) if body.artisan_id else None,
                  product=str(body.product_id) if body.product_id else None,
                  chart=chart.model_dump(mode="json") if chart else None, quantity=body.quantity, note=body.note,
                  budget=body.budget_inr, days=body.deadline_days, reorder_of=body.reorder_of)
    return order(made, user)


@router.post("/orders/{order_id}/quote")
def quote(order_id: str, body: NewQuote, user: User) -> dict:
    db.run(user, "submit_quote", order=order_id, price=body.price_inr, days=body.days, reason=body.reason, seen=body.seen_version)
    return order(order_id, user)


@router.post("/orders/{order_id}/confirm")
def confirm(order_id: str, user: User) -> dict:
    db.run(user, "confirm_order", order=order_id)
    return order(order_id, user)


@router.post("/orders/{order_id}/accept")
def accept(order_id: str, body: Accept, user: User) -> dict:
    db.run(user, "accept_quote", order=order_id, version=body.version)
    return order(order_id, user)


@router.post("/orders/{order_id}/end")
def end(order_id: str, body: End, user: User) -> dict:
    """The customer cancels, or the artisan declines."""
    db.run(user, "end_order", order=order_id, note=body.note)
    return order(order_id, user)


@router.post("/orders/{order_id}/progress")
def progress(order_id: str, body: Progress, user: User) -> dict:
    db.run(user, "set_progress", order=order_id, **{"from": body.seen_status}, to=body.status, note=body.note,
           photo=str(body.photo_id) if body.photo_id else None)
    return order(order_id, user)


@router.post("/orders/{order_id}/messages")
def message(order_id: str, body: Message, user: User) -> dict:
    db.run(user, "send_message", order=order_id, body=body.body, client_key=str(body.client_key), kind=body.kind,
           price=body.price_inr, days=body.days)
    return order(order_id, user)


@router.post("/orders/{order_id}/review")
def review(order_id: str, body: Review, user: User) -> dict:
    db.run(user, "write_review", order=order_id, rating=body.rating, body=body.body)
    return order(order_id, user)


@router.get("/passport/{order_id}")
def passport(order_id: str) -> dict:
    """What the QR code opens. No customer, price or message is in it."""
    found = db.run(None, "public_passport", order=order_id)
    if not found:
        raise fail(404, "order_not_found")
    return found


# ---------- Workshops ----------
@router.get("/workshops")
def workshops(reader: Reader, search: Annotated[str, Query(max_length=80)] = "", craft: Optional[Craft] = None,
              district: Annotated[str, Query(max_length=80)] = "",
              kind: Optional[Literal["visit", "demo", "course", "apprenticeship"]] = None, offset: Offset = 0) -> dict:
    return _page(db.query(reader, "market_workshops", _filters(
        search, ("title", "artisan_name"), offset, status="eq.published", artisan_published="is.true",
        starts_on=f"gte.{_today()}", kind=_is(kind), craft=_is(craft), district=_like(district), order="starts_on,id")))


@router.get("/workshops/{workshop_id}")
def workshop(workshop_id: UUID, reader: Reader) -> dict:
    return db.one(reader, "market_workshops", str(workshop_id))


@router.get("/my/workshops")
def my_workshops(user: User) -> list[dict]:
    owner = _my_profile(user, "artisan")
    return db.query(user, "market_workshops", {"artisan_id": f"eq.{owner['id']}", "order": "starts_on.desc,id", "limit": "200"})


@router.post("/my/workshops", status_code=201)
def add_workshop(body: Workshop, user: User) -> dict:
    return db.write(user, "POST", "workshops", body=body.model_dump(mode="json"))[0]


@router.put("/my/workshops/{workshop_id}")
def change_workshop(workshop_id: UUID, body: Workshop, user: User, seen: datetime) -> dict:
    return _change(user, "workshops", workshop_id, seen.isoformat(), body.model_dump(mode="json"))


BOOKING = "id,workshop_id,customer,seats,note,status,created_at,workshop:workshops(title,kind,place,starts_on,ends_on,artisan_id)"


@router.get("/bookings")
def bookings(user: User) -> list[dict]:
    """A customer's own requests, or the requests for an artisan's workshops."""
    return db.query(user, "bookings", {"select": BOOKING, "order": "created_at.desc,id", "limit": "200"})


@router.post("/workshops/{workshop_id}/bookings", status_code=201)
def request_booking(workshop_id: UUID, body: Booking, user: User) -> list[dict]:
    db.run(user, "request_booking", workshop=str(workshop_id), seats=body.seats, note=body.note)
    return bookings(user)


@router.post("/bookings/{booking_id}/{answer}")
def answer_booking(booking_id: UUID, answer: Literal["accept", "decline", "cancel"], user: User) -> list[dict]:
    if answer == "cancel":
        db.run(user, "cancel_booking", booking=str(booking_id))
    else:
        db.run(user, "answer_booking", booking=str(booking_id), accept=answer == "accept")
    return bookings(user)
