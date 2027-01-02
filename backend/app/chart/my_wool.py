"""My wool and group buying, for a signed-in karigar: /api/market/my/wool and /api/market/wool-groups.

Every call goes to the database with the karigar's own login. The database decides who may
read and change what (database/004_group_buying.sql). Amounts are whole grams, money is whole
paise. Errors are short codes, as in the marketplace. "wool_not_ready" means that the
database does not have the new tables yet; the page then shows the sample wool page.
"""

from datetime import date
from typing import Annotated, Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import Field

from app.chart.group_sums import alone_paise, group_items, item_key, offer_shares
from app.market import db
from app.market.db import fail
from app.market.models import Body, _text

router = APIRouter(prefix="/market", tags=["wool"])
User = Annotated[str, Depends(db.token_needed)]

# While an order waits to be woven its wool still has to be bought. From "weaving" on it is there.
TO_BUY, HAS_WOOL = ("accepted", "materials"), ("weaving", "finishing", "ready")
ROWS = 1000  # Supabase gives at most this many rows at once

STATUS = {  # codes of our database functions that are not a plain "invalid"
    "group_not_found": 404, "wrong_code": 404, "offer_not_found": 404,
    "maker_only": 403, "not_in_list": 403, "too_many_tries": 429,
    **dict.fromkeys(("group_full", "group_not_open", "group_moved_on", "group_changed", "wool_locked", "too_late", "no_wool",
                     "in_other_group", "not_all_confirmed", "too_many_groups", "too_many_offers", "offer_expired",
                     "cannot_leave"), 409),
}


# ---------- What we accept ----------
Material = Literal["wool", "cotton"]
Colour = _text(40, 1)
PaisePerKg = Annotated[int, Field(ge=1, le=10_000_000)]


class Entry(Body):
    material: Material
    colour: Colour
    shade: _text(60) = ""
    grams: int = Field(ge=1, le=1_000_000)
    note: str = Field(default="", max_length=300)


class NewEntry(Entry):
    client_key: UUID


class Bought(Body):
    ref: str = Field(max_length=200)
    bought: bool


class NewGroup(Body):
    client_key: UUID
    name: _text(80, 1)
    place: _text(80, 1)
    last_date: date


class Join(Body):
    code: str = Field(min_length=1, max_length=40)


class LastDate(Body):
    last_date: date


class Lines(Body):
    refs: list[Annotated[str, Field(max_length=200)]] = Field(max_length=200)


class Confirm(Body):
    grams: int = Field(ge=1)


class Move(Body):
    line: int
    part: int = Field(ge=0, le=5)


class Item(Body):
    material: Material
    colour: str = Field(min_length=1, max_length=60)
    part: int = Field(ge=0, le=5)


class ItemShade(Item):
    shade: _text(60, 1)


class ItemPrice(Item):
    paise_per_kg: PaisePerKg


class Shades(Body):
    shades: list[ItemShade] = Field(min_length=1, max_length=4000)


class NewOffer(Body):
    client_key: UUID
    supplier: str = Field(min_length=1, max_length=80)
    delivery_paise: int = Field(ge=0, le=100_000_000)
    valid_until: date
    note: str = Field(default="", max_length=300)  # the supplier's phone number may be in it
    prices: list[ItemPrice] = Field(min_length=1, max_length=4000)


class Offer(Body):
    offer_id: UUID


class Pick(Offer):
    version: int


class OwnPrices(Body):
    prices: list[ItemPrice] = Field(max_length=200)


# ---------- The database ----------
def _ask(user: str, method: str, path: str, headers: dict | None = None, **rest):
    reply = db._send(method, f"/rest/v1/{path}", user, headers, **rest)
    if reply.status_code == 404:  # no such table or function: 004 was not run yet
        raise fail(503, "wool_not_ready")
    if reply.is_error:
        problem = db._problem(reply)
        raise fail(STATUS.get(problem.detail, problem.status_code), problem.detail)
    return reply.json() if reply.content else None


def _run(user: str, function: str, **values):
    return _ask(user, "POST", f"rpc/{function}", json={f"p_{k}": v for k, v in values.items()})


def _all(user: str, table: str, params: dict) -> list[dict]:
    """Every row, also when there are more than Supabase gives at once. A total must not miss one."""
    rows, more = [], True
    while more:
        page = _ask(user, "GET", table, params=params | {"limit": str(ROWS), "offset": str(len(rows))})
        rows += page
        more = len(page) == ROWS
    return rows


# ---------- My wool ----------
def colour_key(name: str) -> str:
    """The same as wool_colour() in the database."""
    return " ".join(name.split()).capitalize()


def order_lines(order: dict, marks: dict) -> list[dict]:
    """One line per colour of one order: the chart's wool x how many carpets."""
    colours = {}
    for colour in order["chart"]["colours"]:
        grams = round(colour["wool_kg"] * 1000) * order["quantity"]
        if grams > 0:
            name = colour_key(colour["name"])
            line = colours.setdefault(name, {"hex": colour["hex"], "grams": 0})
            line["grams"] += grams
    usual = order["status"] in HAS_WOOL
    return [{
        "ref": f"order:{order['id']}:{name}", "kind": "order", "order_id": order["id"], "status": order["status"],
        "quantity": order["quantity"], "material": "wool", "colour": name, "shade": "", "hex": line["hex"], "note": "",
        "grams": line["grams"], "bought": marks.get((order["id"], name), usual),
    } for name, line in colours.items()]


def entry_line(entry: dict) -> dict:
    return {"ref": f"entry:{entry['id']}", "kind": "entry", "hex": None, "colour": colour_key(entry["colour"]),
            **{k: entry[k] for k in ("id", "material", "shade", "note", "grams", "bought")}}


def totals(lines: list[dict]) -> list[dict]:
    """What is still to buy, per material and colour. The biggest amount first."""
    found = {}
    for line in lines:
        if line["bought"]:
            continue
        row = found.setdefault((line["material"], line["colour"]), {
            "material": line["material"], "colour": line["colour"], "hexes": [], "grams": 0, "estimate_grams": 0, "entered_grams": 0})
        row["grams"] += line["grams"]
        row["estimate_grams" if line["kind"] == "order" else "entered_grams"] += line["grams"]
        if line["hex"] and line["hex"].upper() not in row["hexes"]:
            row["hexes"].append(line["hex"].upper())
    return sorted(found.values(), key=lambda row: (row["material"] != "wool", -row["grams"], row["colour"]))


def _my_lines(user: str) -> tuple[list[dict], int]:
    entries = _all(user, "wool_entries", {"select": "*", "order": "created_at.desc,id"})
    marks = {(m["order_id"], m["colour"]): m["bought"]
             for m in _all(user, "wool_marks", {"select": "*", "order": "order_id,colour"})}
    orders = _all(user, "orders", {"select": "id,status,quantity,chart", "order": "created_at.desc,id",
                                   "status": f"in.({','.join(TO_BUY + HAS_WOOL)})"})
    with_chart = [order for order in orders if order["chart"]]
    lines = [line for order in with_chart for line in order_lines(order, marks)] + [entry_line(e) for e in entries]
    return lines, len(orders) - len(with_chart)


@router.get("/my/wool")
def my_wool(user: User) -> dict:
    db_user = _ask(user, "GET", "profiles", params={"select": "role"})
    if not db_user or db_user[0]["role"] != "artisan":
        raise fail(403, "not_allowed")
    lines, without_chart = _my_lines(user)
    groups = _run(user, "wool_my_groups")
    taken = {ref: {"id": group["id"], "name": group["name"]}
             for group in groups if group["status"] != "closed" for ref in group.pop("refs")}
    for group in groups:
        group.pop("refs", None)
    still = totals(lines)
    return {
        "lines": [line | {"group": taken.get(line["ref"])} for line in lines],
        "totals": still,
        "material_grams": {m: sum(row["grams"] for row in still if row["material"] == m) for m in ("wool", "cotton")},
        "orders_without_chart": without_chart,
        "groups": groups,
        "is_estimate": True,
    }


def _entry_values(body: Entry) -> dict:
    return body.model_dump(mode="json") | {"colour": colour_key(body.colour)}


def _changed(rows) -> None:
    if not rows:
        raise fail(404, "not_found")


BACK = {"Prefer": "return=representation"}


@router.post("/my/wool", status_code=201)
def add_wool(body: NewEntry, user: User) -> dict:
    try:
        _ask(user, "POST", "wool_entries", BACK, json=_entry_values(body))
    except Exception as error:
        if getattr(error, "detail", None) != "duplicate":  # the same tap twice: it is saved already
            raise
    return my_wool(user)


@router.put("/my/wool/bought")
def mark_bought(body: Bought, user: User) -> dict:
    kind, _, rest = body.ref.partition(":")
    if kind == "entry":
        _changed(_ask(user, "PATCH", "wool_entries", BACK, params={"id": f"eq.{_uuid(rest)}"}, json={"bought": body.bought}))
    else:
        order_id, _, colour = rest.partition(":")
        _run(user, "wool_mark", order=order_id, colour=colour, bought=body.bought)
    return my_wool(user)


def _uuid(text: str) -> str:
    try:
        return str(UUID(text))
    except ValueError:
        raise fail(404, "not_found") from None


@router.put("/my/wool/{entry_id}")
def change_wool(entry_id: UUID, body: Entry, user: User) -> dict:
    _changed(_ask(user, "PATCH", "wool_entries", BACK, params={"id": f"eq.{entry_id}"}, json=_entry_values(body)))
    return my_wool(user)


@router.delete("/my/wool/{entry_id}")
def delete_wool(entry_id: UUID, user: User) -> dict:
    _ask(user, "DELETE", "wool_entries", params={"id": f"eq.{entry_id}"})
    return my_wool(user)


# ---------- Groups ----------
@router.post("/wool-groups", status_code=201)
def create_group(body: NewGroup, user: User) -> dict:
    return group(_run(user, "wool_create_group", name=body.name, place=body.place, last_date=body.last_date.isoformat(),
                      client_key=str(body.client_key)), user)


@router.post("/wool-groups/join")
def join_group(body: Join, user: User) -> dict:
    found = _run(user, "wool_join_group", code=body.code)
    if found is None:
        raise fail(404, "wrong_code")
    return group(found, user)


@router.get("/wool-groups/{group_id}")
def group(group_id: UUID, user: User) -> dict:
    found = _run(user, "wool_group_view", group=str(group_id))
    if found is None:
        raise fail(404, "group_not_found")
    return with_sums(found, _wool_changed(found, user))


def _wool_changed(found: dict, user: str) -> bool:
    """Is my wool in the group still the same as on my own page?"""
    if found["status"] != "collecting":
        return False
    mine = {line["ref"]: line["grams"] for line in found["lines"] if line["ref"]}
    if not mine:
        return False
    now = {line["ref"]: line["grams"] for line in _my_lines(user)[0] if not line["bought"]}
    return any(now.get(ref) != grams for ref, grams in mine.items())


def with_sums(found: dict, wool_changed: bool = False) -> dict:
    """Add what follows from the rows: amounts per colour, totals of the offers, and shares."""
    items = group_items(found["lines"])
    shade = {item_key(row): row["shade"] for row in found.pop("shades")}
    weight = {m["id"]: sum(line["grams"] for line in found["lines"] if line["member"] == m["id"]) for m in found["members"]}
    alone = alone_paise(items, found["me"], found["own_prices"])
    offers = []
    for offer in found["offers"]:
        sums = offer_shares(items, offer["prices"], offer["delivery_paise"])
        mine = sums["shares"].get(found["me"])
        picked = offer["id"] == found["offer_id"]
        offers.append(offer | {
            "goods_paise": sums["goods_paise"], "total_paise": sums["total_paise"], "my_share": mine,
            "my_saving_paise": alone - mine["total_paise"] if mine and alone is not None else None,
            "shares": [{"member": m, **share} for m, share in sums["shares"].items()] if picked else None,
        })
    usable = [offer["total_paise"] for offer in offers if not offer["expired"]]
    for offer in offers:
        offer["lowest"] = not offer["expired"] and offer["total_paise"] == min(usable)
    return found | {
        "members": [m | {"grams": weight[m["id"]]} for m in found["members"]],
        "items": [{k: item[k] for k in ("material", "colour", "part", "grams")} | {
            "shade": shade.get(item_key(item)), "my_grams": item["members"].get(found["me"], 0)} for item in items],
        "total_grams": sum(weight.values()), "my_grams": weight[found["me"]],
        "wool_changed": wool_changed, "offers": offers,
    }


@router.put("/wool-groups/{group_id}/wool")
def set_lines(group_id: UUID, body: Lines, user: User) -> dict:
    mine = {line["ref"]: line for line in _my_lines(user)[0] if not line["bought"]}
    if any(ref not in mine for ref in body.refs):
        raise fail(409, "wool_changed")
    _run(user, "wool_set_lines", group=str(group_id), lines=[
        {k: mine[ref][k] for k in ("ref", "material", "colour", "shade", "hex", "grams")} for ref in dict.fromkeys(body.refs)])
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/confirm")
def confirm_lines(group_id: UUID, body: Confirm, user: User) -> dict:
    _run(user, "wool_confirm_lines", group=str(group_id), grams=body.grams)
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/code")
def change_code(group_id: UUID, user: User) -> dict:
    _run(user, "wool_change_code", group=str(group_id))
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/date")
def change_date(group_id: UUID, body: LastDate, user: User) -> dict:
    _run(user, "wool_change_date", group=str(group_id), last_date=body.last_date.isoformat())
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/end")
def end_collecting(group_id: UUID, user: User) -> dict:
    _run(user, "wool_end_collecting", group=str(group_id))
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/move")
def move_line(group_id: UUID, body: Move, user: User) -> dict:
    _run(user, "wool_move_line", group=str(group_id), line=body.line, part=body.part)
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/shades")
def confirm_shades(group_id: UUID, body: Shades, user: User) -> dict:
    _run(user, "wool_confirm_shades", group=str(group_id), shades=[row.model_dump() for row in body.shades])
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/offers", status_code=201)
def add_offer(group_id: UUID, body: NewOffer, user: User) -> dict:
    values = body.model_dump(mode="json")
    _run(user, "wool_add_offer", group=str(group_id), **values)
    return group(group_id, user)


@router.delete("/wool-groups/{group_id}/offers/{offer_id}")
def remove_offer(group_id: UUID, offer_id: UUID, user: User) -> dict:
    _run(user, "wool_remove_offer", group=str(group_id), offer=str(offer_id))
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/vote")
def vote(group_id: UUID, body: Offer, user: User) -> dict:
    _run(user, "wool_vote", group=str(group_id), offer=str(body.offer_id))
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/pick")
def pick(group_id: UUID, body: Pick, user: User) -> dict:
    _run(user, "wool_pick_offer", group=str(group_id), offer=str(body.offer_id), version=body.version)
    return group(group_id, user)


@router.put("/wool-groups/{group_id}/own-prices")
def own_prices(group_id: UUID, body: OwnPrices, user: User) -> dict:
    _run(user, "wool_set_own_prices", group=str(group_id), prices=[row.model_dump() for row in body.prices])
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/close")
def close(group_id: UUID, user: User) -> dict:
    _run(user, "wool_close_group", group=str(group_id))
    return group(group_id, user)


@router.post("/wool-groups/{group_id}/leave", status_code=204)
def leave(group_id: UUID, user: User) -> None:
    _run(user, "wool_leave_group", group=str(group_id))
