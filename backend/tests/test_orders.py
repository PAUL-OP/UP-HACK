"""Tests for the Orders API using the local JSON store (no Supabase needed)."""

from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.orders import router as orders_router, store
from app.schemas import ChartResponse, ColourInfo

client = TestClient(app)


def make_chart(chart_id: str) -> ChartResponse:
    return ChartResponse(
        chart_id=chart_id,
        preview_url=f"/api/chart/{chart_id}/preview",
        chart_url=f"/api/chart/{chart_id}/image",
        width_ft=5.0,
        length_ft=7.0,
        grid_width=480,
        grid_height=672,
        total_knots=322560,
        colours=[
            ColourInfo(hex="#8b1e24", name="maroon", knots=200000, percent=62.0, wool_kg=8.07),
            ColourInfo(hex="#f2e6cf", name="cream", knots=122560, percent=38.0, wool_kg=4.94),
        ],
        wool_kg_per_sqm=4.0,
        is_estimate=True,
    )


@pytest.fixture(autouse=True)
def temp_orders_file(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DATA_FILE", tmp_path / "orders.json")
    monkeypatch.setattr(store, "_supabase_client", lambda: None)
    monkeypatch.setattr(
        orders_router,
        "load_chart",
        lambda chart_id: make_chart(chart_id) if chart_id.startswith("chart-") else None,
    )


def create_sample_order(chart_id: str = "chart-1", budget: int = 15000, days: int = 30):
    return client.post(
        "/api/orders",
        json={"chart_id": chart_id, "budget_inr": budget, "deadline_days": days},
    )


def test_full_order_flow_request_quote_accept_keeps_chart():
    # 1. Customer creates an order request
    res = create_sample_order()
    assert res.status_code == 201
    order = res.json()
    assert set(order) == {
        "id", "chart_id", "chart", "budget_inr",
        "deadline_days", "customer", "status", "quote", "created_at",
    }
    assert order["status"] == "requested"
    assert order["quote"] is None
    assert order["customer"] is None
    expected_chart = make_chart("chart-1").model_dump()
    assert order["chart"] == expected_chart

    order_id = order["id"]

    # 2. Artisan lists orders and sees it with the chart
    listed = client.get("/api/orders").json()
    assert [o["id"] for o in listed] == [order_id]
    assert listed[0]["chart"] == expected_chart

    # 3. Artisan submits a quote — chart is preserved
    res = client.post(f"/api/orders/{order_id}/quote", json={"price_inr": 14000, "days": 25})
    assert res.status_code == 200
    quoted = res.json()
    assert quoted["status"] == "quoted"
    assert quoted["quote"] == {"price_inr": 14000, "days": 25, "artisan": None}
    assert quoted["chart"] == expected_chart

    # 4. Customer accepts the quote — chart is preserved
    res = client.post(f"/api/orders/{order_id}/accept")
    assert res.status_code == 200
    accepted = res.json()
    assert accepted["status"] == "accepted"
    assert accepted["chart"] == expected_chart

    # 5. Accepted order persists on GET with the chart
    fetched = client.get(f"/api/orders/{order_id}").json()
    assert fetched["status"] == "accepted"
    assert fetched["quote"] == {"price_inr": 14000, "days": 25, "artisan": None}
    assert fetched["chart"] == expected_chart


def test_create_order_missing_chart_returns_404():
    res = create_sample_order(chart_id="missing-chart")
    assert res.status_code == 404
    assert "Chart not found" in res.json()["detail"]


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
    {"chart_id": "chart-1", "budget_inr": 0, "deadline_days": 10},
    {"chart_id": "chart-1", "budget_inr": 1000, "deadline_days": -1},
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


def test_supabase_saves_and_preserves_chart_through_quote_and_accept(monkeypatch):
    rows = {}

    class FakeResult:
        def __init__(self, data):
            self.data = data

    class FakeQuery:
        def __init__(self, op, value=None):
            self.op = op
            self.value = value
            self.filter_id = None

        def eq(self, key, val):
            self.filter_id = val
            return self

        def limit(self, n):
            return self

        def order(self, key, desc=False):
            return self

        def execute(self):
            if self.op == "upsert":
                rows[self.value["id"]] = self.value
                return FakeResult([self.value])
            if self.filter_id is not None:
                return FakeResult([rows[self.filter_id]] if self.filter_id in rows else [])
            return FakeResult(list(rows.values()))

    class FakeTable:
        def upsert(self, row):
            return FakeQuery("upsert", row)

        def select(self, cols):
            return FakeQuery("select")

    class FakeClient:
        def table(self, name):
            assert name == store.TABLE
            return FakeTable()

    monkeypatch.setattr(store, "_supabase_client", lambda: FakeClient())
    expected_chart = make_chart("chart-supa").model_dump()

    created = create_sample_order(chart_id="chart-supa")
    assert created.status_code == 201
    order_id = created.json()["id"]
    assert rows[order_id]["chart"] == expected_chart

    quoted = client.post(f"/api/orders/{order_id}/quote", json={"price_inr": 16000, "days": 28})
    assert quoted.status_code == 200
    assert rows[order_id]["chart"] == expected_chart
    assert quoted.json()["chart"] == expected_chart

    accepted = client.post(f"/api/orders/{order_id}/accept")
    assert accepted.status_code == 200
    assert rows[order_id]["chart"] == expected_chart
    assert accepted.json()["chart"] == expected_chart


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


def test_optional_customer_and_artisan_fields_persist():
    customer = {"name": "Asha Verma", "city": "Lucknow"}
    artisan = {"name": "Ramesh Kumar", "place": "Bhadohi", "experience_years": 18}

    created = client.post(
        "/api/orders",
        json={
            "chart_id": "chart-people",
            "budget_inr": 20000,
            "deadline_days": 30,
            "customer": customer,
        },
    )
    assert created.status_code == 201
    order = created.json()
    assert order["customer"] == customer
    order_id = order["id"]

    quoted = client.post(
        f"/api/orders/{order_id}/quote",
        json={"price_inr": 18500, "days": 28, "artisan": artisan},
    )
    assert quoted.status_code == 200
    assert quoted.json()["customer"] == customer
    assert quoted.json()["quote"]["artisan"] == artisan

    accepted = client.post(f"/api/orders/{order_id}/accept")
    assert accepted.status_code == 200
    assert accepted.json()["customer"] == customer
    assert accepted.json()["quote"]["artisan"] == artisan


@pytest.mark.parametrize("bad_customer", [
    {"name": "   ", "city": "Lucknow"},
    {"name": "A" * 81, "city": "Lucknow"},
    {"name": "Asha", "city": "B" * 81},
])
def test_customer_rejects_empty_or_too_long_text(bad_customer):
    res = client.post(
        "/api/orders",
        json={
            "chart_id": "chart-1",
            "budget_inr": 10000,
            "deadline_days": 20,
            "customer": bad_customer,
        },
    )
    assert res.status_code == 422


@pytest.mark.parametrize("bad_artisan", [
    {"name": "", "place": "Bhadohi", "experience_years": 10},
    {"name": "R" * 81, "place": "Bhadohi", "experience_years": 10},
    {"name": "Ramesh", "place": "P" * 81, "experience_years": 10},
    {"name": "Ramesh", "place": "Bhadohi", "experience_years": -1},
    {"name": "Ramesh", "place": "Bhadohi", "experience_years": 81},
])
def test_artisan_rejects_bad_text_or_experience(bad_artisan):
    order_id = create_sample_order().json()["id"]
    res = client.post(
        f"/api/orders/{order_id}/quote",
        json={"price_inr": 12000, "days": 20, "artisan": bad_artisan},
    )
    assert res.status_code == 422
