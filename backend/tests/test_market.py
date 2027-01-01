"""The marketplace against a real Postgres and PostgREST, with separate accounts.

Login and file storage are stand-ins (database/local/stack.py). Skipped when the local
tools are missing: a skipped run proves nothing. Setup: docs/shivam/marketplace-setup.md
"""

import os
import subprocess
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import httpx
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.market import router as market_router
from tests.test_orders import make_chart

DATABASE = Path(__file__).resolve().parents[2] / "database"
sys.path.insert(0, str(DATABASE / "local"))
TOOLS = Path(os.environ.get("KALASETU_LOCAL_DB", r"D:\UP WALA HACK\_local-db"))
pytestmark = pytest.mark.skipif(not (TOOLS / "pgrst14/postgrest.exe").exists(), reason="local database tools are not installed")

client = TestClient(app)
M = "/api/market"
CHART = "a" * 32
PNG = cv2.imencode(".png", np.full((90, 120, 3), (40, 60, 180), np.uint8))[1].tobytes()


@pytest.fixture(scope="module")
def stack():
    import stack as local
    process = subprocess.Popen([sys.executable, DATABASE / "local/stack.py", "--port", "8520"],
                               stdout=subprocess.PIPE, stdin=subprocess.PIPE, text=True)
    try:
        line = process.stdout.readline()
        assert line.startswith("READY"), line
        url, db = (part.split("=", 1)[1] for part in line.split()[1:])
        for _ in range(20):  # the gateway itself
            try:
                if httpx.get(f"{url}/rest/v1/artisans").status_code == 200:
                    break
            except httpx.HTTPError:
                pass
            __import__("time").sleep(0.2)
        settings.supabase_url, settings.supabase_anon_key = url, local.ANON_KEY
        market_router.load_chart = lambda chart_id: make_chart(chart_id) if chart_id == CHART else None
        yield {"url": url, "db": db, "local": local}
    finally:
        settings.supabase_url = settings.supabase_anon_key = ""
        process.stdin.close()  # stack.py stops everything when its input ends
        process.wait(timeout=30)


class Person:
    def __init__(self, stack, role=None, name="Test Person", city="Bhadohi"):
        self.stack = stack
        self.email = f"{uuid.uuid4().hex[:10]}@example.test"
        self.password = "long-enough-1"
        reply = httpx.post(stack["url"] + "/auth/v1/signup", json={"email": self.email, "password": self.password}).json()
        self.id, self.token = reply["user"]["id"], reply["access_token"]
        if role:
            assert self("POST", "/me", {"role": role, "name": name, "city": city}).status_code == 201

    def __call__(self, method, path, body=None, **more):
        return client.request(method, M + path, json=body, headers={"Authorization": f"Bearer {self.token}"}, **more)

    def ok(self, method, path, body=None, **more):
        reply = self(method, path, body, **more)
        assert reply.is_success, (method, path, reply.status_code, reply.text)
        return reply.json() if reply.content else None

    def direct(self, method, path, body=None):
        """Straight to the database, past our backend, as an attacker with a login would."""
        return httpx.request(method, f"{self.stack['url']}/rest/v1/{path}", json=body, headers={
            "Authorization": f"Bearer {self.token}", "Prefer": "return=representation"})

    def picture(self, **form):
        return self("POST", "/images", files={"image": ("a.png", PNG, "image/png")}, data=form)


SHOP = {"name": "Test Artisan", "place": "Bhadohi", "district": "Bhadohi", "experience_years": 12, "craft": "knotted",
        "story": "I learned from my father.", "skills": "Knotting", "custom": True, "published": True}
PRODUCT = {"name": "Red carpet", "craft": "knotted", "material": "wool", "width_ft": 5, "length_ft": 7, "kind": "ready",
           "price_inr": 15000, "stock": 3, "custom": True, "status": "published"}
WORKSHOP = {"kind": "visit", "title": "See the loom", "craft": "knotted", "place": "Bhadohi", "starts_on": "2099-01-10",
            "ends_on": "2099-01-11", "duration": "2 hours", "capacity": 3, "status": "published"}


def new_artisan(stack, **shop):
    person = Person(stack, "artisan", "Test Artisan")
    person.ok("PUT", "/shop", SHOP | shop)
    return person


@pytest.fixture
def artisan(stack):
    return new_artisan(stack)


@pytest.fixture
def customer(stack):
    return Person(stack, "customer", "Asha Verma", "Lucknow")


def key():
    return str(uuid.uuid4())


def buy(customer, product, **more):
    return customer("POST", "/orders", {"client_key": key(), "product_id": product["id"]} | more)


def commission(customer, artisan, **more):
    return customer("POST", "/orders", {"client_key": key(), "artisan_id": artisan.id, "chart_id": CHART,
                                        "budget_inr": 20000, "deadline_days": 40} | more)


def refused(reply, status, code):
    assert (reply.status_code, reply.json()["detail"]) == (status, code), reply.text


def step(artisan, order, status, seen, **more):
    return artisan("POST", f"/orders/{order['id']}/progress", {"seen_status": seen, "status": status} | more)


def finish(artisan, order):
    for seen, status in (("accepted", "ready"), ("ready", "completed")):
        assert step(artisan, order, status, seen).status_code == 200


def completed_order(customer, artisan):
    product = artisan.ok("POST", "/my/products", PRODUCT)
    order = buy(customer, product).json()
    artisan.ok("POST", f"/orders/{order['id']}/confirm")
    finish(artisan, order)
    return order


# ---------- Migration ----------
def test_migration_keeps_old_orders_and_can_be_undone(stack):
    psycopg = stack["local"].psycopg
    with psycopg.connect(stack["db"], autocommit=True) as conn:
        conn.execute("create database migration_test")
    try:
        with psycopg.connect(stack["db"].removesuffix("postgres") + "migration_test", autocommit=True) as conn:
            parts = (DATABASE / "local/supabase_parts.sql").read_text(encoding="utf-8")
            conn.execute("\n".join(line for line in parts.splitlines() if not line.startswith(("create role", "grant anon,"))))
            up, down = ((DATABASE / f).read_text(encoding="utf-8") for f in ("002_marketplace.sql", "002_marketplace_down.sql"))
            conn.execute((DATABASE / "schema.sql").read_text(encoding="utf-8"))
            conn.execute("insert into orders (id, chart_id, budget_inr, deadline_days, status) values ('old', 'c', 5, 6, 'accepted')")

            def shape():
                return set(conn.execute("""
                    select table_name, column_name, is_nullable from information_schema.columns where table_schema = 'public'
                    union all select 'function', proname, '' from pg_proc where pronamespace = 'public'::regnamespace
                    union all select 'rule', conname, pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
                    union all select 'index', indexname, '' from pg_indexes where schemaname = 'public'""").fetchall())
            before = shape()
            for _ in range(2):
                conn.execute(up)
                assert conn.execute("select id, status, customer_id from orders").fetchall() == [("old", "accepted", None)]
                conn.execute(down)
                assert shape() == before
                conn.execute("delete from storage.buckets")
    finally:
        with psycopg.connect(stack["db"], autocommit=True) as conn:
            conn.execute("drop database migration_test with (force)")


# ---------- Accounts and rights ----------
def test_signed_out_people_can_browse_but_not_write(stack, artisan):
    assert client.get(M + "/artisans").status_code == 200
    for method, path in (("GET", "/me"), ("GET", "/orders"), ("PUT", "/shop"), ("POST", "/my/products"), ("POST", "/orders"),
                         ("PUT", f"/favourites/{artisan.id}"), ("GET", "/bookings"), ("POST", "/images")):
        refused(client.request(method, M + path, json={}), 401, "signed_out")
    for bad in ("nonsense", stack["local"].token("authenticated", artisan.id, seconds=-60),
                __import__("jwt").encode({"role": "service_role", "exp": 4102444800}, "x" * 40, "HS256")):
        refused(client.get(M + "/me", headers={"Authorization": f"Bearer {bad}"}), 401, "signed_out")


def test_role_is_chosen_once_and_never_changes(stack, customer):
    refused(customer("POST", "/me", {"role": "artisan", "name": "A", "city": "B"}), 409, "profile_exists")
    assert Person(stack)("POST", "/me", {"role": "admin", "name": "A", "city": "B"}).status_code == 422
    assert customer.direct("PATCH", f"profiles?id=eq.{customer.id}", {"role": "artisan"}).status_code == 403
    assert customer.direct("POST", "artisans", {"id": customer.id, "name": "X"}).status_code == 403
    refused(customer("PUT", "/shop", SHOP), 403, "not_allowed")
    refused(customer("POST", "/my/products", PRODUCT), 403, "not_allowed")
    assert customer.ok("GET", "/me")["profile"]["role"] == "customer"


def test_nobody_reads_other_peoples_private_rows(stack, artisan, customer):
    order = commission(customer, artisan).json()
    customer.ok("POST", f"/orders/{order['id']}/messages", {"client_key": key(), "body": "private words"})
    for other in (Person(stack, "customer"), new_artisan(stack)):
        refused(other("GET", f"/orders/{order['id']}"), 404, "not_found")
        assert other.ok("GET", "/orders")["items"] == []
        for table in ("orders", "messages", "quotes", "order_events", "bookings", "favourites"):
            assert other.direct("GET", table).json() == [], table
        assert [row["id"] for row in other.direct("GET", "profiles").json()] == [other.id]
        for path, body in (("quote", {"price_inr": 1, "days": 1, "seen_version": 0}), ("accept", {"version": 1}), ("confirm", None),
                           ("end", {}), ("progress", {"seen_status": "accepted", "status": "materials"}),
                           ("messages", {"client_key": key(), "body": "hi"}), ("review", {"rating": 5})):
            refused(other("POST", f"/orders/{order['id']}/{path}", body), 404, "order_not_found")
    for table in ("orders", "messages", "profiles", "bookings", "favourites", "quotes", "order_events"):
        assert httpx.get(f"{stack['url']}/rest/v1/{table}").status_code == 401, table


def test_tables_with_rules_cannot_be_written_directly(stack, artisan, customer):
    order = commission(customer, artisan).json()
    for person in (artisan, customer):
        for table, values in (("orders", {"status": "completed"}), ("quotes", {"price_inr": 1}), ("messages", {"body": "x"}),
                              ("order_events", {"status": "completed"}), ("reviews", {"rating": 5}), ("bookings", {"status": "accepted"})):
            assert person.direct("PATCH", f"{table}?created_at=not.is.null", values).status_code == 403, table
            assert person.direct("POST", table, values).status_code == 403, table
            assert person.direct("DELETE", f"{table}?created_at=not.is.null").status_code == 403, table
        for function in ("lock_order", "write_quote", "take_stock", "add_event", "market_fail"):
            assert person.direct("POST", f"rpc/{function}", {}).status_code in (403, 404), function
        assert person.direct("POST", "rpc/lock_order", {"p_order": order["id"], "p_side": "artisan"}).status_code == 403
        assert person.direct("POST", "rpc/add_event", {"p_order": order["id"], "p_status": "completed"}).status_code == 403


def test_artisans_cannot_touch_each_others_shops(stack, artisan):
    other = new_artisan(stack)
    product = artisan.ok("POST", "/my/products", PRODUCT)
    refused(other("PUT", f"/my/products/{product['id']}", PRODUCT | {"price_inr": 1}, params={"seen": product["updated_at"]}), 409, "changed_meanwhile")
    assert other.direct("PATCH", f"products?id=eq.{product['id']}", {"price_inr": 1}).json() == []
    assert other.direct("PATCH", f"artisans?id=eq.{artisan.id}", {"story": "hacked"}).json() == []
    assert other.direct("POST", "products", PRODUCT | {"artisan_id": artisan.id}).status_code == 403
    assert artisan.direct("PATCH", f"products?id=eq.{product['id']}", {"artisan_id": other.id}).status_code == 403
    photo = artisan.picture().json()["id"]
    refused(other("PUT", "/shop", SHOP | {"photo_id": photo}), 403, "not_allowed")
    refused(other.picture(product_id=product["id"]), 403, "not_allowed")
    refused(other("DELETE", f"/images/{photo}"), 404, "not_found")
    assert client.get(f"{M}/products/{product['id']}").json()["price_inr"] == 15000


# ---------- Shop and catalogue ----------
def test_shop_is_public_only_after_publishing(stack):
    person = Person(stack, "artisan")
    refused(client.get(f"{M}/artisans/{person.id}"), 404, "not_found")
    assert person("PUT", "/shop", SHOP | {"district": ""}).status_code == 422
    assert person("PUT", "/shop", SHOP | {"story": "Call 98765 43210"}).status_code == 422
    person.ok("PUT", "/shop", SHOP | {"published": False})
    person.ok("POST", "/my/products", PRODUCT)
    assert person.ok("GET", f"/artisans/{person.id}")["shop"]["name"] == "Test Artisan"  # looks at it first
    refused(client.get(f"{M}/artisans/{person.id}"), 404, "not_found")
    person.ok("PUT", "/shop", SHOP)
    shop = client.get(f"{M}/artisans/{person.id}").json()
    assert shop["shop"]["story"] == SHOP["story"] and len(shop["products"]) == 1 and shop["reviews"] == []
    assert shop["shop"]["rating"] is None and shop["shop"]["reviews"] == 0  # no invented rating
    person.ok("PUT", "/shop", SHOP | {"published": False})
    refused(client.get(f"{M}/products/{shop['products'][0]['id']}"), 404, "not_found")


def test_product_states_and_filters(stack, artisan):
    word = "Peacock" + uuid.uuid4().hex[:6]
    draft = artisan.ok("POST", "/my/products", PRODUCT | {"name": word, "status": "draft"})
    find = lambda **q: [p["name"] for p in client.get(M + "/products", params={"search": word} | q).json()["items"]]
    assert find() == []
    live = artisan.ok("PUT", f"/my/products/{draft['id']}", PRODUCT | {"name": word}, params={"seen": draft["updated_at"]})
    assert find() == [word]
    assert find(min_price=15000, max_price=15000, craft="knotted", custom=True, kind="ready", district="bhad") == [word]
    for none in ({"min_price": 15001}, {"max_price": 14999}, {"craft": "durrie"}, {"kind": "made_to_order"}, {"district": "Agra"}):
        assert find(**none) == [], none
    assert find(search=f'{word}",(*)') == [word]  # signs with a meaning in a filter do nothing
    assert client.get(M + "/products", params={"search": "a),status.eq.draft,(b"}).status_code == 200
    artisan.ok("PUT", f"/my/products/{live['id']}", PRODUCT | {"name": word, "status": "archived"}, params={"seen": live["updated_at"]})
    assert find() == [] and word in [p["name"] for p in artisan.ok("GET", "/my/products")]
    for bad in ({"price_inr": None}, {"price_inr": 0}, {"stock": None}, {"stock": -1}, {"length_ft": None}, {"kind": "made_to_order"},
                {"name": " "}, {"name": "9876543210"}, {"artisan_id": artisan.id}):
        assert artisan("POST", "/my/products", PRODUCT | bad).status_code == 422, bad


def test_lists_come_in_pages(stack, artisan):
    word = "Page" + uuid.uuid4().hex[:6]
    for number in range(25):
        artisan.ok("POST", "/my/products", PRODUCT | {"name": f"{word} {number}"})
    first = client.get(M + "/products", params={"search": word}).json()
    second = client.get(M + "/products", params={"search": word, "offset": 24}).json()
    assert (len(first["items"]), first["more"], len(second["items"]), second["more"]) == (24, True, 1, False)
    assert len({p["id"] for p in first["items"] + second["items"]}) == 25


def test_pictures_are_checked_and_private_until_published(stack, artisan, customer):
    product = artisan.ok("POST", "/my/products", PRODUCT | {"status": "draft"})
    image = artisan.picture(product_id=product["id"]).json()["id"]
    path = f"{M}/images/{image}"
    refused(client.get(path), 404, "not_found")
    refused(client.get(path, params={"size": "card"}), 404, "not_found")  # the small one is as private
    refused(customer("GET", f"/images/{image}"), 404, "not_found")
    assert artisan("GET", f"/images/{image}").content.startswith(b"\xff\xd8\xff")
    raw = f"{stack['url']}/storage/v1/object/market-images/{artisan.id}/{image}.jpg"
    assert httpx.get(raw, headers={"Authorization": f"Bearer {customer.token}"}).status_code == 400
    artisan.ok("PUT", f"/my/products/{product['id']}", PRODUCT, params={"seen": product["updated_at"]})
    assert client.get(path).headers["content-type"] == "image/jpeg"
    card = client.get(path, params={"size": "card"})
    assert card.headers["content-type"] == "image/webp" and "private" in card.headers["cache-control"]
    # writing into somebody else's folder, and over an existing picture
    for owner in (customer, artisan):
        assert httpx.post(raw, content=b"\xff\xd8\xffx", headers={"Authorization": f"Bearer {owner.token}", "Content-Type": "image/jpeg"}).status_code == 400
    for number in range(3):
        assert artisan.picture(product_id=product["id"]).status_code == 201
    refused(artisan.picture(product_id=product["id"]), 409, "too_many_images")
    huge = PNG[:16] + (60000).to_bytes(4, "big") * 2 + PNG[24:]
    for bad in (b"", b"<svg onload=alert(1)>", b"GIF89a" + b"0" * 99, b"\xff\xd8\xff" + b"0" * 99, PNG[:60], huge, b"\x89PNG\r\n\x1a\n" + b"0" * (8 * 1024 * 1024)):
        refused(artisan("POST", "/images", files={"image": ("a.jpg", bad, "image/jpeg")}), 400, "bad_image")
    refused(customer.picture(), 403, "not_allowed")
    artisan.ok("DELETE", f"/images/{image}")
    refused(client.get(path), 404, "not_found")


def test_hidden_data_in_a_photo_does_not_survive():
    from app.market.images import clean_picture
    jpeg = cv2.imencode(".jpg", np.zeros((80, 80, 3), np.uint8))[1].tobytes()
    secret = b"GPS 26.4N 82.5E"
    tagged = jpeg[:2] + b"\xff\xe1" + (len(secret) + 2).to_bytes(2, "big") + secret + jpeg[2:]
    assert clean_picture(tagged) and secret not in clean_picture(tagged)


def test_the_small_picture_keeps_its_shape():
    from app.market.images import card_picture
    wide = cv2.imencode(".jpg", np.zeros((500, 1000, 3), np.uint8))[1].tobytes()
    tiny = cv2.imencode(".jpg", np.zeros((40, 30, 3), np.uint8))[1].tobytes()
    shape = lambda data: cv2.imdecode(np.frombuffer(card_picture(data), np.uint8), 1).shape[:2]  # noqa: E731
    assert shape(wide) == (280, 560) and shape(tiny) == (40, 30)  # smaller ones are not blown up
    assert card_picture(b"no picture") is None


# ---------- Orders ----------
def test_flow_one_product_from_shop_to_review(stack, artisan, customer):
    product = artisan.ok("POST", "/my/products", PRODUCT)
    order = buy(customer, product, quantity=2).json()
    assert (order["status"], order["budget_inr"], order["customer"]) == ("requested", 30000, {"name": "Asha Verma", "city": "Lucknow"})
    refused(client.get(f"{M}/passport/{order['id']}"), 404, "order_not_found")
    confirmed = artisan.ok("POST", f"/orders/{order['id']}/confirm")
    assert confirmed["status"] == "accepted" and confirmed["due_on"]
    assert client.get(f"{M}/products/{product['id']}").json()["stock"] == 1
    refused(customer("POST", f"/orders/{order['id']}/review", {"rating": 5}), 409, "wrong_status")
    refused(customer("POST", f"/orders/{order['id']}/progress", {"seen_status": "accepted", "status": "ready"}), 404, "order_not_found")
    finish(artisan, order)
    refused(artisan("POST", f"/orders/{order['id']}/review", {"rating": 5}), 404, "order_not_found")
    customer.ok("POST", f"/orders/{order['id']}/review", {"rating": 4, "body": "Good work"})
    done = customer.ok("POST", f"/orders/{order['id']}/review", {"rating": 5, "body": "Very good"})  # changed, not a second one
    assert done["review"]["rating"] == 5 and [e["status"] for e in done["events"]] == ["requested", "accepted", "ready", "completed"]
    shop = client.get(f"{M}/artisans/{artisan.id}").json()
    assert (shop["shop"]["reviews"], shop["shop"]["rating"]) == (1, 5)
    assert shop["reviews"][0] | {"id": 0, "created_at": 0} == {"id": 0, "created_at": 0, "product_id": product["id"], "customer_name": "Asha", "rating": 5, "body": "Very good"}
    assert httpx.get(f"{stack['url']}/rest/v1/reviews?select=customer_id").status_code == 401
    passport = client.get(f"{M}/passport/{order['id']}").json()
    assert passport["artisan"]["name"] == "Test Artisan" and "Asha" not in str(passport) and "15000" not in str(passport)


def test_flow_two_commission_with_negotiation_progress_and_reorder(stack, artisan, customer):
    order = commission(customer, artisan, note="More red please").json()
    path = f"/orders/{order['id']}"
    assert order["chart"]["total_knots"] == 322560 and order["chart_id"] == CHART
    refused(artisan("POST", path + "/confirm"), 400, "quote_needed")
    first = artisan.ok("POST", path + "/quote", {"price_inr": 18000, "days": 30, "seen_version": 0})
    assert first["status"] == "quoted" and first["quote"]["artisan"]["name"] == "Test Artisan"
    customer.ok("POST", path + "/messages", {"client_key": key(), "kind": "change", "body": "थोड़ा कम कीजिए", "price_inr": 16000, "days": 25})
    refused(artisan("POST", path + "/quote", {"price_inr": 1, "days": 1, "seen_version": 0}), 409, "stale_quote")
    second = artisan.ok("POST", path + "/quote", {"price_inr": 16500, "days": 28, "seen_version": 1, "reason": "Less silk"})
    assert [(q["version"], q["price_inr"]) for q in second["quotes"]] == [(1, 18000), (2, 16500)]
    refused(customer("POST", path + "/accept", {"version": 1}), 409, "stale_quote")  # agreed to what was on the screen
    accepted = customer.ok("POST", path + "/accept", {"version": 2})
    assert accepted["status"] == "accepted" and accepted["messages"][0]["from_artisan"] is False
    refused(artisan("POST", path + "/quote", {"price_inr": 99999, "days": 9, "seen_version": 2}), 409, "wrong_status")
    for end in (customer, artisan):
        refused(end("POST", path + "/end", {}), 409, "wrong_status")
    refused(step(artisan, order, "weaving", "accepted"), 409, "wrong_status")  # no step is skipped
    photo = artisan.picture().json()["id"]
    refused(customer("GET", f"/images/{photo}"), 404, "not_found")
    assert step(artisan, order, "materials", "accepted", note="Wool is here", photo_id=photo).status_code == 200
    assert customer("GET", f"/images/{photo}").status_code == 200  # a part of this order now
    refused(client.get(f"{M}/images/{photo}"), 404, "not_found")
    refused(artisan("DELETE", f"/images/{photo}"), 404, "not_found")  # history stays
    refused(step(artisan, order, "weaving", "accepted"), 409, "stale_status")
    refused(step(artisan, order, "accepted", "materials"), 409, "wrong_status")  # never back
    refused(step(artisan, order, "materials", "materials"), 400, "invalid")
    assert step(artisan, order, "materials", "materials", note="More wool").status_code == 200
    refused(customer("POST", "/orders", {"client_key": key(), "reorder_of": order["id"], "budget_inr": 1, "deadline_days": 1}), 400, "cannot_reorder")
    for seen, status in (("materials", "weaving"), ("weaving", "finishing"), ("finishing", "ready"), ("ready", "completed")):
        assert step(artisan, order, status, seen).status_code == 200
    refused(step(artisan, order, "completed", "completed", note="x"), 409, "wrong_status")
    before = customer.ok("GET", path)
    again = customer("POST", "/orders", {"client_key": key(), "reorder_of": order["id"], "budget_inr": 17000, "deadline_days": 35}).json()
    assert again["id"] != order["id"] and again["chart_id"] == CHART and again["reorder_of"] == order["id"]
    assert (again["status"], again["quote"], again["artisan_id"]) == ("requested", None, artisan.id)
    assert customer.ok("GET", path) == before
    assert client.get(f"{M}/passport/{order['id']}").json()["chart"]["total_knots"] == 322560


def test_reorder_of_a_product_uses_todays_price_and_stock(stack, artisan, customer):
    order = completed_order(customer, artisan)
    product = client.get(f"{M}/products/{order['product_id']}").json()
    now = artisan.ok("PUT", f"/my/products/{product['id']}", PRODUCT | {"price_inr": 17000, "stock": 1}, params={"seen": product["updated_at"]})
    again = lambda n=1: customer("POST", "/orders", {"client_key": key(), "reorder_of": order["id"], "quantity": n})
    assert again().json()["budget_inr"] == 17000
    refused(again(2), 409, "no_stock")
    artisan.ok("PUT", f"/my/products/{product['id']}", PRODUCT | {"status": "archived"}, params={"seen": now["updated_at"]})
    refused(again(), 409, "product_unavailable")
    old = customer.ok("GET", f"/orders/{order['id']}")
    assert old["product"]["name"] == "Red carpet" and old["product"]["price_inr"] == 15000  # history stays


def test_order_requests_that_are_refused(stack, artisan, customer):
    product = artisan.ok("POST", "/my/products", PRODUCT | {"custom": False})
    refused(buy(customer, product, quantity=4), 409, "no_stock")
    refused(buy(customer, product, note="In blue"), 400, "no_changes")
    refused(buy(artisan, product), 403, "customers_only")
    refused(commission(customer, artisan, chart_id="b" * 32), 404, "chart_not_found")
    refused(commission(customer, artisan, budget_inr=None), 400, "invalid")
    refused(commission(customer, new_artisan(stack, custom=False)), 400, "no_custom_orders")
    refused(commission(customer, new_artisan(stack, published=False)), 409, "artisan_unavailable")
    past = artisan.ok("POST", "/my/products", PRODUCT | {"kind": "past_work", "stock": None, "price_inr": None})
    refused(buy(customer, past), 409, "product_unavailable")
    bad = make_chart(CHART).model_dump() | {"preview_url": "https://evil.example/x.png"}  # past our backend
    assert customer.direct("POST", "rpc/place_order", {"p_client_key": key(), "p_artisan": artisan.id, "p_chart": bad, "p_budget": 5, "p_days": 5}).json()["message"] == "invalid"
    assert customer.ok("GET", "/orders")["items"] == []


def test_customer_cancels_and_artisan_declines_before_agreement(stack, artisan, customer):
    one, two = commission(customer, artisan).json(), commission(customer, artisan).json()
    assert customer.ok("POST", f"/orders/{one['id']}/end", {})["status"] == "cancelled"
    assert artisan.ok("POST", f"/orders/{two['id']}/end", {"note": "No time"})["status"] == "declined"
    refused(artisan("POST", f"/orders/{one['id']}/quote", {"price_inr": 5, "days": 5, "seen_version": 0}), 409, "wrong_status")
    refused(customer("POST", f"/orders/{two['id']}/messages", {"client_key": key(), "body": "hello"}), 409, "wrong_status")


def test_the_same_tap_twice_counts_once(stack, artisan, customer):
    product = artisan.ok("POST", "/my/products", PRODUCT)
    body = {"client_key": key(), "product_id": product["id"]}
    with ThreadPoolExecutor(6) as pool:
        made = list(pool.map(lambda _: customer("POST", "/orders", body), range(6)))
    assert {r.status_code for r in made} == {201} and len({r.json()["id"] for r in made}) == 1
    order, text = made[0].json(), {"client_key": key(), "body": "Hello"}
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda _: customer("POST", f"/orders/{order['id']}/messages", text), range(4)))
    detail = customer.ok("GET", f"/orders/{order['id']}")
    assert len(detail["messages"]) == 1 and len(detail["events"]) == 1


def test_two_quotes_at_once_only_one_wins(stack, artisan, customer):
    order = commission(customer, artisan).json()
    with ThreadPoolExecutor(5) as pool:
        replies = list(pool.map(lambda n: artisan("POST", f"/orders/{order['id']}/quote", {"price_inr": 1000 + n, "days": 9, "seen_version": 0}), range(5)))
    assert sorted(r.status_code for r in replies) == [200, 409, 409, 409, 409]
    assert len(customer.ok("GET", f"/orders/{order['id']}")["quotes"]) == 1


def test_the_last_piece_is_sold_once(stack, artisan, customer):
    product = artisan.ok("POST", "/my/products", PRODUCT | {"stock": 1})
    orders = [buy(customer, product).json() for _ in range(4)]
    with ThreadPoolExecutor(4) as pool:
        replies = list(pool.map(lambda o: artisan("POST", f"/orders/{o['id']}/confirm"), orders))
    assert sorted(r.status_code for r in replies) == [200, 409, 409, 409]
    assert client.get(f"{M}/products/{product['id']}").json()["stock"] == 0
    # an old form must not put the sold piece back
    refused(artisan("PUT", f"/my/products/{product['id']}", PRODUCT | {"stock": 1}, params={"seen": product["updated_at"]}), 409, "changed_meanwhile")


# ---------- Favourites, workshops ----------
def test_favourites(stack, artisan, customer):
    for _ in range(2):
        customer.ok("PUT", f"/favourites/{artisan.id}")
    assert [a["id"] for a in customer.ok("GET", "/favourites")] == [artisan.id]
    refused(artisan("PUT", f"/favourites/{artisan.id}"), 403, "not_allowed")
    refused(customer("PUT", f"/favourites/{new_artisan(stack, published=False).id}"), 403, "not_allowed")
    artisan.ok("PUT", "/shop", SHOP | {"published": False})
    assert customer.ok("GET", "/favourites") == [{"id": artisan.id, "name": None}]
    customer.ok("DELETE", f"/favourites/{artisan.id}")
    assert customer.ok("GET", "/favourites") == []


def test_flow_three_workshop_booking_and_capacity(stack, artisan):
    shop = artisan.ok("POST", "/my/workshops", WORKSHOP)
    people = [Person(stack, "customer") for _ in range(3)]
    ids = [p.ok("POST", f"/workshops/{shop['id']}/bookings", {"seats": 2})[0]["id"] for p in people]
    refused(people[0]("POST", f"/workshops/{shop['id']}/bookings", {"seats": 1}), 409, "already_booked")
    assert people[0].ok("GET", "/bookings")[0]["status"] == "requested" and len(people[0].ok("GET", "/bookings")) == 1
    refused(people[0]("POST", f"/bookings/{ids[0]}/accept"), 404, "booking_not_found")
    refused(new_artisan(stack)("POST", f"/bookings/{ids[0]}/accept"), 404, "booking_not_found")
    with ThreadPoolExecutor(3) as pool:
        replies = list(pool.map(lambda i: artisan("POST", f"/bookings/{i}/accept"), ids))
    assert sorted(r.status_code for r in replies) == [200, 409, 409]
    live = client.get(f"{M}/workshops/{shop['id']}").json()
    assert live["places_left"] == 1
    refused(artisan("PUT", f"/my/workshops/{shop['id']}", WORKSHOP | {"capacity": 1}, params={"seen": live["updated_at"]}), 409, "no_places")
    refused(Person(stack, "customer")("POST", f"/workshops/{shop['id']}/bookings", {"seats": 2}), 409, "no_places")
    winner = people[[r.status_code for r in replies].index(200)]
    refused(people[(people.index(winner) + 1) % 3]("POST", f"/bookings/{ids[people.index(winner)]}/cancel"), 404, "booking_not_found")
    winner.ok("POST", f"/bookings/{ids[people.index(winner)]}/cancel")
    assert client.get(f"{M}/workshops/{shop['id']}").json()["places_left"] == 3
    past = artisan.ok("POST", "/my/workshops", WORKSHOP | {"starts_on": "2020-01-01", "ends_on": "2020-01-02"})
    refused(winner("POST", f"/workshops/{past['id']}/bookings", {"seats": 1}), 409, "workshop_unavailable")
    assert past["id"] not in [w["id"] for w in client.get(M + "/workshops").json()["items"]]


# ---------- The open demo stays separate ----------
def test_open_demo_never_shows_marketplace_orders(monkeypatch):
    from app.orders import store
    demo = {"id": "d", "chart_id": "c", "budget_inr": 1, "deadline_days": 1, "status": "requested", "created_at": "2026-01-01T00:00:00Z"}
    owned = demo | {"id": "m", "customer_id": "x", "artisan_id": "y", "status": "weaving"}

    class Table:
        def __init__(self, rows): self.rows = rows
        def __getattr__(self, name): return lambda *a, **k: Table([r for r in self.rows if a[1] == r["id"]]) if name == "eq" else self
        def execute(self): return type("R", (), {"data": self.rows})
    monkeypatch.setattr(store, "_supabase_client", lambda: type("C", (), {"table": lambda self, name: Table([demo, owned])})())
    assert [o["id"] for o in client.get("/api/orders").json()] == ["d"]
    assert client.get("/api/orders/m").status_code == 404
    assert client.post("/api/orders/m/accept").status_code == 404


def test_without_supabase_the_marketplace_says_so(monkeypatch):
    monkeypatch.setattr(settings, "supabase_anon_key", "")
    refused(client.get(M + "/artisans"), 503, "not_set_up")
