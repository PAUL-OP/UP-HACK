"""My wool and group buying against a real Postgres and PostgREST, with separate accounts.

Uses the local test database of test_market.py. Never the live one.
"""

import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import httpx
import pytest

from tests.test_market import (DATABASE, M, Person, client, commission, key, new_artisan, pytestmark, refused,  # noqa: F401
                               stack, step)

INDIA = timezone(timedelta(hours=5, minutes=30))
TABLES = ("wool_entries", "wool_marks", "wool_groups", "wool_group_members", "wool_group_lines", "wool_group_shades",
          "wool_offers", "wool_offer_prices", "wool_votes", "wool_code_tries")


@pytest.fixture(autouse=True)
def one_connection(monkeypatch):
    """A new connection for each of the many direct calls takes most of the time."""
    with httpx.Client(timeout=20) as shared:
        for name in ("request", "get", "post"):
            monkeypatch.setattr(httpx, name, getattr(shared, name))
        yield


def day(offset=0):
    return (datetime.now(INDIA).date() + timedelta(days=offset)).isoformat()


def karigar(stack, name="Ramlal", place="Bhadohi"):
    return new_artisan(stack, name=name, place=place)


@pytest.fixture
def a(stack):
    return karigar(stack, "Ramlal")


@pytest.fixture
def b(stack):
    return karigar(stack, "Salma", "Aurai")


@pytest.fixture
def c(stack):
    return karigar(stack, "Irfan", "Mirzapur")


def sql(stack, text, *values):
    with stack["local"].psycopg.connect(stack["db"], autocommit=True) as conn:
        result = conn.execute(text, values)
        return result.fetchall() if result.description else None


def add(person, colour="Maroon", grams=5000, **more):
    """Add wool by hand and give back its line."""
    before = {line["ref"] for line in person.ok("GET", "/my/wool")["lines"]}
    after = person.ok("POST", "/my/wool", {"client_key": key(), "material": "wool", "colour": colour, "grams": grams} | more)
    return next(line for line in after["lines"] if line["ref"] not in before)


def agreed(stack, customer, artisan, **more):
    order = commission(customer, artisan, **more).json()
    artisan.ok("POST", f"/orders/{order['id']}/quote", {"price_inr": 9000, "days": 30, "seen_version": 0})
    return customer.ok("POST", f"/orders/{order['id']}/accept", {"version": 1})


def new_group(maker, **more):
    return maker.ok("POST", "/wool-groups", {"client_key": key(), "name": "Diwali wool", "place": "Bhadohi", "last_date": day(5)} | more)


def act(person, group, path, body=None, method="POST"):
    return person(method, f"/wool-groups/{group['id']}/{path}", body)


def done(person, group, path, body=None, method="POST"):
    reply = act(person, group, path, body, method)
    assert reply.is_success, (path, reply.status_code, reply.text)
    return reply.json() if reply.content else None


def see(person, group):
    return person.ok("GET", f"/wool-groups/{group['id']}")


def bring(person, group, *lines):
    """Join if needed, put the lines in and confirm."""
    if "code" in group and group["code"]:
        person.ok("POST", "/wool-groups/join", {"code": group["code"]})
    now = done(person, group, "wool", {"refs": [line["ref"] for line in lines]}, "PUT")
    return done(person, group, "confirm", {"grams": now["my_grams"]})


def rows(group, **extra):
    return [{k: item[k] for k in ("material", "colour", "part")} | extra for item in group["items"]]


def offer(group, paise=50_000, **more):
    return {"client_key": key(), "supplier": "Bhadohi Yarn", "delivery_paise": 10_001, "valid_until": day(3),
            "prices": rows(group, paise_per_kg=paise)} | more


@pytest.fixture
def comparing(a, b, c):
    """Three members, the list is final, offers can be entered."""
    group = new_group(a)
    bring(a, group, add(a, "Maroon", 5000), add(a, "Cream", 1001))
    bring(b, group, add(b, "maroon ", 2500))
    bring(c, group, add(c, "MAROON", 333, shade="Dark"), add(c, "Maroon", 700, material="cotton"))
    now = done(a, group, "end")
    return done(a, group, "shades", {"shades": rows(now, shade="No. 12")})


# ---------- The migration ----------
def test_migration_only_adds_and_can_be_undone(stack):
    psycopg = stack["local"].psycopg
    with psycopg.connect(stack["db"], autocommit=True) as conn:
        conn.execute("create database wool_test")
    try:
        with psycopg.connect(stack["db"].removesuffix("postgres") + "wool_test", autocommit=True) as conn:
            read = lambda f: (DATABASE / f).read_text(encoding="utf-8")
            conn.execute("\n".join(l for l in read("local/supabase_parts.sql").splitlines() if not l.startswith(("create role", "grant anon,"))))
            for file in ("schema.sql", "002_marketplace.sql", "003_opportunities_prep.sql"):
                conn.execute(read(file))

            def shape():
                return set(conn.execute("""
                    select 'column', table_name, column_name, is_nullable || coalesce(column_default, '') from information_schema.columns where table_schema = 'public'
                    union all select 'function', oid::regprocedure::text, md5(pg_get_functiondef(oid)), coalesce(proacl::text, '') from pg_proc where pronamespace = 'public'::regnamespace
                    union all select 'rule', conrelid::regclass::text, conname, pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
                    union all select 'policy', tablename, policyname, coalesce(qual, '') || coalesce(with_check, '') from pg_policies
                    union all select 'right', relname, coalesce(relacl::text, ''), relrowsecurity::text from pg_class where relnamespace = 'public'::regnamespace
                    union all select 'trigger', tgrelid::regclass::text, tgname, '' from pg_trigger where not tgisinternal""").fetchall())
            before = shape()
            for _ in range(2):
                conn.execute(read("004_group_buying.sql"))
                assert before < shape()  # everything old is still there, word for word
                conn.execute(read("004_group_buying_down.sql"))
                assert shape() == before
            conn.execute(read("002_marketplace_down.sql"))
    finally:
        with psycopg.connect(stack["db"], autocommit=True) as conn:
            conn.execute("drop database wool_test with (force)")


def test_the_new_tables_do_not_confuse_the_old_order_pages(stack):
    """A table that points to both orders and artisans would make the API refuse "shop:artisans(...)"."""
    assert sql(stack, """select conrelid::regclass::text from pg_constraint where contype = 'f' and confrelid = 'orders'::regclass
        and conrelid::regclass::text like 'wool%%'""") == []


def test_without_the_migration_there_is_a_clear_code(stack, a, monkeypatch):
    from app.chart import my_wool
    real = my_wool.db._send
    monkeypatch.setattr(my_wool.db, "_send", lambda method, path, *more, **rest: real(method, path.replace("wool_", "missing_"), *more, **rest))
    for method, path, body in (("GET", "/my/wool", None), ("GET", f"/wool-groups/{uuid.uuid4()}", None), ("POST", "/wool-groups/join", {"code": "ABCDEFGH"})):
        refused(a(method, path, body), 503, "wool_not_ready")


# ---------- My wool ----------
def test_order_wool_follows_quantity_step_and_marks(stack, a):
    customer = Person(stack, "customer", "Asha Verma", "Lucknow")
    order = agreed(stack, customer, a, quantity=3)
    commission(customer, a)  # only requested: not agreed
    plain = agreed(stack, customer, a, chart_id=None, note="A plain blue rug")
    mine = a.ok("GET", "/my/wool")
    assert [(l["colour"], l["grams"], l["bought"], l["kind"]) for l in mine["lines"]] == [
        ("Maroon", 24_210, False, "order"), ("Cream", 14_820, False, "order")]
    assert mine["orders_without_chart"] == 1 and mine["material_grams"] == {"wool": 39_030, "cotton": 0}
    assert "Asha" not in str(mine)
    maroon, cream = (line["ref"] for line in mine["lines"])
    bought = lambda reply: [line["bought"] for line in reply["lines"]]
    now = a.ok("PUT", "/my/wool/bought", {"ref": maroon, "bought": True})
    assert bought(now) == [True, False] and [t["grams"] for t in now["totals"]] == [14_820]
    assert bought(a.ok("PUT", "/my/wool/bought", {"ref": maroon, "bought": False})) == [False, False]
    step(a, order, "materials", "accepted")
    assert bought(a.ok("GET", "/my/wool")) == [False, False]
    step(a, order, "weaving", "materials")
    now = a.ok("GET", "/my/wool")
    assert bought(now) == [True, True] and now["totals"] == []
    assert bought(a.ok("PUT", "/my/wool/bought", {"ref": cream, "bought": False})) == [True, False]
    step(a, order, "finishing", "weaving")
    step(a, order, "ready", "finishing")
    assert bought(a.ok("GET", "/my/wool")) == [True, False]
    step(a, order, "completed", "ready")
    assert a.ok("GET", "/my/wool")["lines"] == []
    refused(a("PUT", "/my/wool/bought", {"ref": cream, "bought": True}), 404, "order_not_found")
    refused(a("PUT", "/my/wool/bought", {"ref": f"order:{plain['id']}:Maroon", "bought": True}), 404, "order_not_found")


def test_wool_by_hand(stack, a):
    same = {"client_key": key(), "material": "cotton", "colour": " off-WHITE ", "shade": "No. 4", "grams": 1250, "note": "For the warp"}
    a.ok("POST", "/my/wool", same)
    mine = a.ok("POST", "/my/wool", same)  # the same tap twice
    assert len(mine["lines"]) == 1 and mine["totals"] == [{"material": "cotton", "colour": "Off-white", "hexes": [], "grams": 1250,
                                                           "estimate_grams": 0, "entered_grams": 1250}]
    line = mine["lines"][0]
    values = {k: same[k] for k in ("material", "colour", "shade", "note")}
    assert a.ok("PUT", f"/my/wool/{line['id']}", values | {"grams": 2000})["lines"][0]["grams"] == 2000
    assert a.ok("PUT", "/my/wool/bought", {"ref": line["ref"], "bought": True})["totals"] == []
    assert a.ok("PUT", "/my/wool/bought", {"ref": line["ref"], "bought": False})["totals"][0]["grams"] == 2000
    for bad in ({"grams": 0}, {"grams": 1_000_001}, {"grams": 1.5}, {"colour": " "}, {"colour": "x" * 41}, {"material": "silk"}, {"bought": True}):
        assert a("POST", "/my/wool", same | {"client_key": key()} | bad).status_code == 422, bad
    assert a.ok("DELETE", f"/my/wool/{line['id']}")["lines"] == []


def test_my_wool_is_only_mine(stack, a, b):
    customer = Person(stack, "customer")
    order = agreed(stack, customer, a)
    entry = add(a, "Blue", 900)
    assert b.ok("GET", "/my/wool")["lines"] == []
    values = {"material": "wool", "colour": "Red", "grams": 1}
    refused(b("PUT", f"/my/wool/{entry['id']}", values), 404, "not_found")
    refused(b("PUT", "/my/wool/bought", {"ref": entry["ref"], "bought": True}), 404, "not_found")
    refused(b("PUT", "/my/wool/bought", {"ref": f"order:{order['id']}:Maroon", "bought": True}), 404, "order_not_found")
    b("DELETE", f"/my/wool/{entry['id']}")
    a.ok("PUT", "/my/wool/bought", {"ref": f"order:{order['id']}:Maroon", "bought": True})
    # Straight to the database.
    for other in (b, customer):
        for table in ("wool_entries", "wool_marks"):
            assert other.direct("GET", table).json() == []
        assert other.direct("PATCH", f"wool_entries?id=eq.{entry['id']}", {"grams": 1}).json() == []
        assert other.direct("DELETE", f"wool_entries?id=eq.{entry['id']}").json() == []
        assert other.direct("POST", "rpc/wool_mark", {"p_order": order["id"], "p_colour": "Cream", "p_bought": True}).status_code == 400
        assert other.direct("POST", "wool_marks", {"artisan_id": a.id, "order_id": order["id"], "colour": "Cream", "bought": True}).status_code == 403
        assert other.direct("POST", "wool_entries", values | {"client_key": key(), "artisan_id": a.id}).status_code == 403
    assert a.direct("PATCH", f"wool_entries?id=eq.{entry['id']}", {"artisan_id": b.id}).status_code == 403
    assert customer.direct("POST", "wool_entries", values | {"client_key": key()}).status_code == 403
    refused(customer("GET", "/my/wool"), 403, "not_allowed")
    lines = a.ok("GET", "/my/wool")["lines"]
    assert [(l["colour"], l["grams"], l["bought"]) for l in lines] == [("Maroon", 8070, True), ("Cream", 4940, False), ("Blue", 900, False)]
    refused(client.get(M + "/my/wool"), 401, "signed_out")


# ---------- Groups ----------
def test_codes(stack, a, b, c):
    group = new_group(a)
    code = group["code"]
    assert len(code) == 8 and not set(code) & set("IO01") and group["is_maker"]
    joined = b.ok("POST", "/wool-groups/join", {"code": f" {code[:4].lower()}-{code[4:]} "})
    assert joined["code"] is None and len(joined["members"]) == 2  # only the maker can give it out
    b.ok("POST", "/wool-groups/join", {"code": code})
    assert len(see(a, group)["members"]) == 2
    refused(act(b, group, "code"), 403, "maker_only")
    new = done(a, group, "code")["code"]
    assert new != code
    refused(c("POST", "/wool-groups/join", {"code": code}), 404, "wrong_code")
    for _ in range(9):
        refused(c("POST", "/wool-groups/join", {"code": "WRONGCOD"}), 404, "wrong_code")
    refused(c("POST", "/wool-groups/join", {"code": new}), 429, "too_many_tries")  # also the right one
    sql(stack, "update wool_code_tries set tried_at = now() - interval '2 hours' where artisan_id = %s", c.id)
    c.ok("POST", "/wool-groups/join", {"code": new})
    refused(Person(stack, "customer")("POST", "/wool-groups/join", {"code": new}), 403, "not_allowed")


def test_wrong_codes_are_counted_when_sent_together(stack, c):
    with ThreadPoolExecutor(12) as pool:
        replies = list(pool.map(lambda n: c("POST", "/wool-groups/join", {"code": f"AAAA{n:04}"}).status_code, range(24)))
    assert (replies.count(404), replies.count(429)) == (10, 14)


def test_at_most_twenty_also_when_two_join_at_once(stack, a):
    group = new_group(a)
    people = [karigar(stack, f"K{n}") for n in range(21)]
    for person in people[:18]:
        person.ok("POST", "/wool-groups/join", {"code": group["code"]})
    with ThreadPoolExecutor(3) as pool:  # one place, three people
        replies = list(pool.map(lambda p: p("POST", "/wool-groups/join", {"code": group["code"]}), people[18:]))
    assert sorted(r.status_code for r in replies) == [200, 409, 409]
    assert {r.json()["detail"] for r in replies if r.status_code == 409} == {"group_full"}
    assert len(see(a, group)["members"]) == 20


def test_wool_is_locked_after_confirming(a, b):
    group = new_group(a)
    one, two = add(a, "Maroon", 1000), add(a, "Cream", 500)
    put = lambda who, *lines: act(who, group, "wool", {"refs": [l["ref"] for l in lines]}, "PUT")
    refused(act(a, group, "confirm", {"grams": 1}), 409, "no_wool")
    assert put(a, one, two).json()["my_grams"] == 1500
    assert put(a, one).json()["my_grams"] == 1000
    assert [l["group"] and l["group"]["id"] for l in a.ok("GET", "/my/wool")["lines"]] == [None, group["id"]]
    refused(act(a, group, "confirm", {"grams": 1500}), 409, "group_changed")  # another phone changed it
    # the amount on my own page changed after I picked it
    a.ok("PUT", f"/my/wool/{one['id']}", {"material": "wool", "colour": "Maroon", "grams": 1200})
    assert see(a, group)["wool_changed"] and put(a, one).json()["wool_changed"] is False
    assert done(a, group, "confirm", {"grams": 1200})["confirmed"]
    done(a, group, "confirm", {"grams": 1200})  # the same tap twice
    refused(put(a, two), 409, "wool_locked")
    assert a.direct("POST", "rpc/wool_set_lines", {"p_group": group["id"], "p_lines": []}).json()["message"] == "wool_locked"
    # the same wool is not bought twice
    second = new_group(a)
    refused(act(a, second, "wool", {"refs": [one["ref"]]}, "PUT"), 409, "in_other_group")
    done(a, second, "wool", {"refs": [two["ref"]]}, "PUT")
    a.ok("PUT", "/my/wool/bought", {"ref": two["ref"], "bought": True})
    refused(act(a, second, "wool", {"refs": [two["ref"]]}, "PUT"), 409, "wool_changed")
    b.ok("POST", "/wool-groups/join", {"code": group["code"]})
    refused(put(b, one), 409, "wool_changed")  # somebody else's wool


def test_one_wool_cannot_go_into_two_groups_at_once(a):
    line = add(a)
    groups = [new_group(a) for _ in range(4)]
    with ThreadPoolExecutor(4) as pool:
        replies = list(pool.map(lambda g: act(a, g, "wool", {"refs": [line["ref"]]}, "PUT").status_code, groups))
    assert sorted(replies) == [200, 409, 409, 409]


def test_last_date_and_who_is_left_out(stack, a, b, c):
    for bad in (day(-1), day(366)):
        refused(a("POST", "/wool-groups", {"client_key": key(), "name": "G", "place": "P", "last_date": bad}), 400, "bad_date")
    group = new_group(a, last_date=day())
    bring(a, group, add(a, "Blue", 100))
    b.ok("POST", "/wool-groups/join", {"code": group["code"]})
    wool = add(b)
    done(b, group, "wool", {"refs": [wool["ref"]]}, "PUT")
    refused(act(a, group, "end"), 409, "not_all_confirmed")
    refused(act(b, group, "end"), 403, "maker_only")
    sql(stack, "update wool_groups set last_date = last_date - 1 where id = %s", group["id"])
    refused(c("POST", "/wool-groups/join", {"code": group["code"]}), 409, "group_not_open")
    refused(act(b, group, "confirm", {"grams": 5000}), 409, "too_late")
    refused(act(b, group, "wool", {"refs": []}, "PUT"), 409, "too_late")
    refused(act(b, group, "date", {"last_date": day(2)}), 403, "maker_only")
    done(a, group, "date", {"last_date": day(2)})
    done(b, group, "wool", {"refs": [wool["ref"]]}, "PUT")  # open again
    sql(stack, "update wool_groups set last_date = %s where id = %s", day(-1), group["id"])
    now = done(a, group, "end")
    assert now["status"] == "confirmed" and now["total_grams"] == 100 and now["code"] is None
    refused(act(a, group, "end"), 409, "group_moved_on")
    now = done(a, group, "shades", {"shades": rows(now, shade="Sky")})
    refused(act(b, group, "offers", offer(now)), 403, "not_in_list")
    assert see(b, group)["my_grams"] == 0
    assert all(line["group"] is None for line in b.ok("GET", "/my/wool")["lines"])  # free for another group


def test_same_names_join_and_shades_can_be_split(a, b, c):
    group = new_group(a)
    bring(a, group, add(a, "dark  brown", 1000, shade="Coffee"))
    bring(b, group, add(b, "Dark Brown", 2000, shade="Almost black"))
    bring(c, group, add(c, "DARK BROWN", 3000, shade="Coffee"), add(c, "Dark brown", 10, material="cotton"))
    now = done(a, group, "end")
    assert [(i["material"], i["colour"], i["part"], i["grams"]) for i in now["items"]] == [
        ("wool", "Dark brown", 0, 6000), ("cotton", "Dark brown", 0, 10)]
    other = next(line for line in now["lines"] if line["shade"] == "Almost black")
    refused(act(b, group, "move", {"line": other["id"], "part": 1}), 403, "maker_only")
    now = done(a, group, "move", {"line": other["id"], "part": 1})
    assert [(i["part"], i["grams"]) for i in now["items"]] == [(0, 4000), (1, 2000), (0, 10)]
    refused(act(a, group, "shades", {"shades": rows(now, shade="X")[:2]}), 409, "group_changed")
    refused(act(a, group, "shades", {"shades": rows(now, shade="X")[:2] * 2}), 409, "group_changed")
    assert act(a, group, "shades", {"shades": rows(now, shade=" ")}).status_code == 422
    now = done(a, group, "shades", {"shades": [r | {"shade": f"Shade {r['part']}"} for r in rows(now)]})
    assert now["status"] == "comparing" and [i["shade"] for i in now["items"]] == ["Shade 0", "Shade 1", "Shade 0"]
    refused(act(a, group, "move", {"line": other["id"], "part": 0}), 409, "group_moved_on")
    foreign = new_group(b)
    refused(act(b, foreign, "move", {"line": other["id"], "part": 1}), 409, "group_moved_on")


def test_members_see_names_places_and_amounts_only(stack, a, b):
    customer = Person(stack, "customer", "Asha Verma", "Lucknow")
    order = agreed(stack, customer, a)
    line = next(l for l in a.ok("GET", "/my/wool")["lines"] if l["colour"] == "Maroon")
    group = new_group(a)
    bring(a, group, line, add(a, "Blue", 100, note="Secret note"))
    bring(b, group, add(b))
    seen = see(b, group)
    text = str(seen)
    for hidden in (order["id"], a.id, a.email, "Asha", "Lucknow", "Secret note", "experience"):
        assert hidden not in text, hidden
    assert [(m["name"], m["place"], m["grams"], m["maker"]) for m in seen["members"]] == [
        ("Ramlal", "Bhadohi", 8170, True), ("Salma", "Aurai", 5000, False)]
    assert set(seen["members"][0]) == {"id", "name", "place", "maker", "confirmed", "grams"}
    assert [l["ref"] is None for l in seen["lines"]] == [True, True, False]


# ---------- Offers ----------
def test_offers_votes_pick_and_shares(a, b, c, comparing):
    group = comparing
    assert group["total_grams"] == 9534 and [i["grams"] for i in group["items"]] == [7833, 1001, 700]
    first = offer(group, 50_050)
    done(b, group, "offers", first)
    assert len(done(b, group, "offers", first)["offers"]) == 1  # the same tap twice
    done(c, group, "offers", offer(group, 45_000, supplier="Cheap Yarn", delivery_paise=0, note="Call 98765 43210"))
    now = see(a, group)
    one, two = now["offers"]
    assert (one["entered_by"], two["entered_by"]) == ("Salma", "Irfan") and [o["lowest"] for o in now["offers"]] == [False, True]
    # by hand: 7833 g x 500.50 = 3920.4165, 1001 g = 501.0005, 700 g = 350.35; delivery 100.01
    assert one["goods_paise"] == 392_042 + 50_100 + 35_035 and one["total_paise"] == one["goods_paise"] + 10_001
    for who, which in ((a, one), (b, one), (c, two), (b, two)):  # b changes their mind
        done(who, group, "vote", {"offer_id": which["id"]})
    now = see(b, group)
    assert [o["votes"] for o in now["offers"]] == [1, 2] and now["my_vote"] == two["id"]
    refused(act(b, group, "pick", {"offer_id": two["id"], "version": now["version"]}), 403, "maker_only")
    refused(act(a, group, "pick", {"offer_id": two["id"], "version": now["version"] - 1}), 409, "group_changed")
    now = done(a, group, "pick", {"offer_id": one["id"], "version": now["version"]})  # the maker decides, not the votes
    shares = now["offers"][0]["shares"]
    assert now["status"] == "picked" and len(shares) == 3 and now["offers"][1]["shares"] is None
    assert sum(s["total_paise"] for s in shares) == now["offers"][0]["total_paise"]
    assert sum(s["delivery_paise"] for s in shares) == 10_001
    for path, body in (("vote", {"offer_id": two["id"]}), ("pick", {"offer_id": two["id"], "version": now["version"]}), ("offers", offer(group))):
        refused(act(a, group, path, body), 409, "group_moved_on")
    refused(act(b, group, "leave"), 409, "cannot_leave")
    refused(act(b, group, "close"), 403, "maker_only")
    now = done(a, group, "close")
    assert now["status"] == "closed" and sum(s["total_paise"] for s in now["offers"][0]["shares"]) == now["offers"][0]["total_paise"]
    assert b.ok("GET", "/my/wool")["groups"][0]["status"] == "closed"


def test_bad_offers(stack, a, b, comparing):
    group = comparing
    good = offer(group)
    for bad in ({"prices": good["prices"][:2]}, {"prices": good["prices"][:2] + good["prices"][:1]}):
        refused(act(b, group, "offers", good | bad), 409, "group_changed")
    refused(act(b, group, "offers", good | {"valid_until": day(-1)}), 400, "bad_date")
    for bad in ({"supplier": " "}, {"delivery_paise": -1}, {"prices": [p | {"paise_per_kg": 0} for p in good["prices"]]}, {"entered_by": "X"}):
        assert act(b, group, "offers", good | bad).status_code == 422, bad
    made = done(b, group, "offers", good)["offers"][0]["id"]
    done(a, group, "vote", {"offer_id": made})
    refused(a("DELETE", f"/wool-groups/{group['id']}/offers/{made}"), 404, "offer_not_found")  # not theirs
    sql(stack, "update wool_offers set valid_until = %s where id = %s", day(-1), made)
    now = see(a, group)
    assert now["offers"][0]["expired"] and not now["offers"][0]["lowest"]
    refused(act(b, group, "vote", {"offer_id": made}), 409, "offer_expired")
    refused(act(a, group, "pick", {"offer_id": made, "version": now["version"]}), 409, "offer_expired")
    gone = b.ok("DELETE", f"/wool-groups/{group['id']}/offers/{made}")
    assert gone["offers"] == [] and see(a, group)["my_vote"] is None


def test_saving_only_against_my_own_price_and_only_for_me(a, b, comparing):
    group = comparing
    done(b, group, "offers", offer(group, 50_000, delivery_paise=0))
    assert see(b, group)["offers"][0]["my_saving_paise"] is None
    done(b, group, "own-prices", {"prices": [{"material": "wool", "colour": "Maroon", "part": 0, "paise_per_kg": 60_000}]}, "PUT")
    now = see(b, group)
    assert now["offers"][0]["my_share"]["total_paise"] == 125_000 and now["offers"][0]["my_saving_paise"] == 25_000
    other = see(a, group)
    assert other["own_prices"] == [] and other["offers"][0]["my_saving_paise"] is None and "60000" not in str(other)


def test_leaving(stack, a, b, c, comparing):
    group = comparing
    made = done(b, group, "offers", offer(group))["offers"][0]["id"]
    done(b, group, "vote", {"offer_id": made})
    before = see(a, group)
    done(b, group, "leave")
    refused(b("GET", f"/wool-groups/{group['id']}"), 404, "group_not_found")
    now = see(a, group)
    assert now["left_later"] == 1 and now["total_grams"] == before["total_grams"] - 2500
    assert now["offers"][0]["entered_by"] == "Salma" and now["offers"][0]["votes"] == 0
    refused(act(a, group, "pick", {"offer_id": made, "version": before["version"]}), 409, "group_changed")
    done(a, group, "leave")  # the maker: the next one goes on
    now = see(c, group)
    assert now["is_maker"] and [i["colour"] for i in now["items"]] == ["Maroon", "Maroon"]
    now = done(c, group, "pick", {"offer_id": made, "version": now["version"]})  # the offer has a price too many, that is fine
    assert now["offers"][0]["shares"][0]["total_paise"] == now["offers"][0]["total_paise"]
    alone = new_group(a)
    done(a, alone, "leave")
    assert sql(stack, "select count(*) from wool_groups where id = %s", alone["id"]) == [(0,)]


def test_two_people_at_the_same_moment(a, b, c, comparing):
    """The maker picks while a member leaves. Either one is first, but never half of both."""
    group = comparing
    made = done(c, group, "offers", offer(group))["offers"][0]["id"]
    version = see(a, group)["version"]
    with ThreadPoolExecutor(2) as pool:
        pick = pool.submit(act, a, group, "pick", {"offer_id": made, "version": version})
        leave = pool.submit(act, b, group, "leave")
    codes = (pick.result().status_code, leave.result().status_code)
    assert codes in ((200, 409), (409, 204)), codes
    now = see(a, group)
    assert (now["status"], len(now["members"])) == (("picked", 3) if codes[0] == 200 else ("comparing", 2))


def test_two_votes_and_two_picks_at_once(a, b, comparing):
    group = comparing
    done(b, group, "offers", offer(group))
    now = done(b, group, "offers", offer(group, 1000))
    ids = [o["id"] for o in now["offers"]]
    with ThreadPoolExecutor(6) as pool:
        votes = list(pool.map(lambda n: act(b, group, "vote", {"offer_id": ids[n % 2]}).status_code, range(6)))
        assert votes == [200] * 6 and sum(o["votes"] for o in see(a, group)["offers"]) == 1
        picks = list(pool.map(lambda which: act(a, group, "pick", {"offer_id": which, "version": now["version"]}).status_code, ids))
    assert sorted(picks) == [200, 409]


# ---------- Past our backend, straight to the database ----------
def test_group_tables_are_closed_for_everybody(stack, a, b, comparing):
    outsider, customer = karigar(stack, "Outsider"), Person(stack, "customer")
    done(b, comparing, "offers", offer(comparing))
    for person in (a, b, outsider, customer):
        for table in TABLES[2:]:
            column = {"wool_groups": "id", "wool_offer_prices": "offer_id", "wool_votes": "offer_id", "wool_code_tries": "artisan_id"}.get(table, "group_id")
            some = comparing["id"]
            assert person.direct("GET", table).status_code == 403, table
            assert person.direct("POST", table, {column: some}).status_code == 403, table
            assert person.direct("PATCH", f"{table}?{column}=eq.{some}", {column: some}).status_code == 403, table
            assert person.direct("DELETE", f"{table}?{column}=eq.{some}").status_code == 403, table
        for helper, values in (("wool_lock_group", {"p_group": comparing["id"], "p_maker": False}), ("wool_items", {"p_group": comparing["id"]}),
                               ("wool_same_items", {"p_group": comparing["id"], "p_list": []}), ("wool_new_code", {}), ("wool_buyer", {"g": None})):
            assert person.direct("POST", f"rpc/{helper}", values).status_code in (401, 403, 404), helper
    for table in TABLES:  # not signed in
        assert httpx.get(f"{stack['url']}/rest/v1/{table}").status_code == 401, table
    for function in ("wool_my_groups", "wool_group_view"):
        assert httpx.post(f"{stack['url']}/rest/v1/rpc/{function}", json={"p_group": comparing["id"]} if "view" in function else {}).status_code == 401


def test_an_outsider_can_do_nothing_with_a_group(stack, a, b, comparing):
    outsider, customer = karigar(stack, "Outsider"), Person(stack, "customer")
    made = done(b, comparing, "offers", offer(comparing))["offers"][0]["id"]
    before = see(a, comparing)
    gid = {"p_group": comparing["id"]}
    calls = {
        "wool_change_code": {}, "wool_change_date": {"p_last_date": day(9)}, "wool_set_lines": {"p_lines": []},
        "wool_confirm_lines": {"p_grams": 1}, "wool_end_collecting": {}, "wool_move_line": {"p_line": before["lines"][0]["id"], "p_part": 1},
        "wool_confirm_shades": {"p_shades": rows(before, shade="X")}, "wool_remove_offer": {"p_offer": made}, "wool_vote": {"p_offer": made},
        "wool_add_offer": {f"p_{k}": v for k, v in (offer(before) | {"note": ""}).items()},
        "wool_pick_offer": {"p_offer": made, "p_version": before["version"]}, "wool_close_group": {}, "wool_leave_group": {},
        "wool_set_own_prices": {"p_prices": []},
    }
    for person in (outsider, customer):
        assert person.direct("POST", "rpc/wool_group_view", gid).json() is None
        assert person.direct("POST", "rpc/wool_my_groups", {}).json() == []
        for function, values in calls.items():
            reply = person.direct("POST", f"rpc/{function}", gid | values)
            assert (reply.status_code, reply.json()["message"]) == (400, "group_not_found"), (function, reply.text)
        refused(person("GET", f"/wool-groups/{comparing['id']}"), 404, "group_not_found")
    assert customer.direct("POST", "rpc/wool_create_group", {"p_name": "x", "p_place": "y", "p_last_date": day(1), "p_client_key": key()}).json()["message"] == "not_allowed"
    assert see(a, comparing) == before
    # A member who is not the maker, straight to the database.
    for function in ("wool_change_code", "wool_end_collecting", "wool_close_group"):
        assert b.direct("POST", f"rpc/{function}", gid).json()["message"] == "maker_only"
    for function in ("wool_move_line", "wool_confirm_shades", "wool_pick_offer", "wool_change_date"):
        assert b.direct("POST", f"rpc/{function}", gid | calls[function]).json()["message"] == "maker_only"
