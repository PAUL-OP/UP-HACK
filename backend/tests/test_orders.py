"""Tests for the Orders API using the local JSON store (no Supabase needed)."""

from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.orders import store

client = TestClient(app)


@pytest.fixture(autouse=True)
def temp_orders_file(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DATA_FILE", tmp_path / "orders.json")
    monkeypatch.setattr(store, "_supabase_client", lambda: None)


def create_sample_order(chart_id: str = "chart-1", budget: int = 15000, days: int = 30):
    return client.post(
        "/api/orders",
        json={"chart_id": chart_id, "budget_inr": budget, "deadline_days": days},
    )


def test_full_order_flow_request_quote_accept():
    # 1. Customer creates an order request
    res = create_sample_order()
    assert res.status_code == 201
    order = res.json()
    assert set(order) == {
        "id", "chart_id", "chart", "budget_inr",
        "deadline_days", "status", "quote", "created_at",
    }
    assert order["status"] == "requested"
    assert order["quote"] is None

    order_id = order["id"]

    # 2. Artisan lists orders and sees it
    listed = client.get("/api/orders").json()
    assert [o["id"] for o in listed] == [order_id]

    # 3. Artisan submits a quote
    res = client.post(f"/api/orders/{order_id}/quote", json={"price_inr": 14000, "days": 25})
    assert res.status_code == 200
    quoted = res.json()
    assert quoted["status"] == "quoted"
    assert quoted["quote"] == {"price_inr": 14000, "days": 25}

    # 4. Customer accepts the quote
    res = client.post(f"/api/orders/{order_id}/accept")
    assert res.status_code == 200
    accepted = res.json()
    assert accepted["status"] == "accepted"

    # 5. Accepted order persists on GET
    fetched = client.get(f"/api/orders/{order_id}").json()
    assert fetched["status"] == "accepted"
    assert fetched["quote"] == {"price_inr": 14000, "days": 25}


def test_cannot_accept_without_quote():
    order_id = create_sample_order().json()["id"]
    res = client.post(f"/api/orders/{order_id}/accept")
    assert res.status_code == 400


def test_cannot_requote_accepted_order():
    order_id = create_sample_order().json()["id"]
    client.post(f"/api/orders/{order_id}/quote", json={"price_inr": 12000, "days": 20})
    client.post(f"/api/orders/{order_id}/accept")
    res = client.post(f"/api/orders/{order_id}/quote", json={"price_inr": 13000, "days": 22})
    assert res.status_code == 400


def test_unknown_order_returns_404():
    assert client.get("/api/orders/does-not-exist").status_code == 404
    assert client.post("/api/orders/does-not-exist/quote", json={"price_inr": 1000, "days": 5}).status_code == 404
    assert client.post("/api/orders/does-not-exist/accept").status_code == 404


@pytest.mark.parametrize("payload", [
    {"chart_id": "", "budget_inr": 1000, "deadline_days": 10},
    {"chart_id": "c1", "budget_inr": 0, "deadline_days": 10},
    {"chart_id": "c1", "budget_inr": 1000, "deadline_days": -1},
])
def test_create_order_rejects_bad_input(payload):
    assert client.post("/api/orders", json=payload).status_code == 400


def test_returns_503_when_supabase_fails(monkeypatch):
    class BrokenClient:
        def table(self, name):
            raise RuntimeError("supabase unreachable")

    monkeypatch.setattr(store, "_supabase_client", lambda: BrokenClient())
    res = create_sample_order(chart_id="chart-broken")
    assert res.status_code == 503
    assert client.get("/api/orders").status_code == 503
    assert client.get("/api/orders/any-id").status_code == 503
    assert client.post("/api/orders/any-id/quote", json={"price_inr": 1000, "days": 5}).status_code == 503
    assert client.post("/api/orders/any-id/accept").status_code == 503


def test_twenty_concurrent_orders_all_saved():
    def send_one(i: int):
        res = create_sample_order(chart_id=f"chart-{i}", budget=10000 + i, days=10 + i)
        assert res.status_code == 201
        return res.json()["id"]

    with ThreadPoolExecutor(max_workers=5) as pool:
        created_ids = list(pool.map(send_one, range(20)))

    assert len(set(created_ids)) == 20
    listed = client.get("/api/orders").json()
    assert len(listed) == 20
    assert {o["id"] for o in listed} == set(created_ids)
