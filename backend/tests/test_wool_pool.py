"""Tests for group wool buying. Run from backend/: python -m pytest tests/test_wool_pool.py"""

import random

import pytest
from fastapi.testclient import TestClient

from app.chart.pool import SAMPLE_PRICES, make_pool
from app.main import app
from app.orders import store
from app.schemas import Order

client = TestClient(app)


def order(number, colours, status="accepted"):
    """An order whose chart has {"Maroon": kg} or {"Maroon": (kg, hex)}."""
    chart = None
    if colours is not None:
        rows = [(n, *(v if isinstance(v, tuple) else (v, "#800000"))) for n, v in colours.items()]
        chart = {
            "chart_id": "c", "preview_url": "", "chart_url": "", "width_ft": 5, "length_ft": 7,
            "grid_width": 480, "grid_height": 672, "total_knots": 322560,
            "wool_kg_per_sqm": 4.0, "is_estimate": True,
            "colours": [
                {"name": n, "wool_kg": kg, "hex": code, "knots": 1, "percent": 1}
                for n, kg, code in rows
            ],
        }
    return Order(
        id=f"order-{number}", chart_id="c", chart=chart, budget_inr=1, deadline_days=1,
        status=status, created_at="2026-12-31T00:00:00Z",
    )


def paise(rupees):
    return round(rupees * 100)


def check_sums(pool):
    """Orders and colours must both add up exactly to the totals."""
    for part in (pool.orders, pool.colours):
        assert sum(round(p.wool_kg * 1000) for p in part) == round(pool.total_wool_kg * 1000)
        for field in ("separate_cost_inr", "cost_inr", "saving_inr"):
            assert sum(paise(getattr(p, field)) for p in part) == paise(getattr(pool, field))
    for row in (pool, *pool.orders, *pool.colours):
        assert paise(row.separate_cost_inr) - paise(row.cost_inr) == paise(row.saving_inr)
        assert row.saving_inr >= 0


def test_no_orders():
    pool = make_pool([])
    assert (pool.total_wool_kg, pool.cost_inr, pool.saving_inr) == (0, 0, 0)
    assert pool.colours == [] and pool.orders == [] and pool.skipped_orders == 0


def test_one_order_saves_nothing():
    pool = make_pool([order(1, {"Cream": 10.644, "Maroon": 1.533})])
    check_sums(pool)
    assert pool.saving_inr == 0
    assert pool.cost_inr == 6667.56  # 10.644 x 540 + 1.533 x 600


def test_three_orders_worked_out_by_hand():
    pool = make_pool([
        order(1, {"Maroon": 4, "Cream": 10}),
        order(2, {"Maroon": 3}),
        order(3, {"Cream": 12, "Blue": 1.5}),
    ])
    check_sums(pool)
    # Maroon 7 kg: 600 -> 540. Cream 22 kg: 540 -> 500. Blue 1.5 kg stays at 600.
    assert pool.total_wool_kg == 30.5
    assert pool.separate_cost_inr == 7 * 600 + 22 * 540 + 1.5 * 600
    assert pool.cost_inr == 7 * 540 + 22 * 500 + 1.5 * 600
    assert [o.saving_inr for o in pool.orders] == [4 * 60 + 10 * 40, 3 * 60, 12 * 40]
    assert [(c.name, c.orders, c.price_inr_per_kg) for c in pool.colours] == [
        ("Cream", 2, 500), ("Maroon", 2, 540), ("Blue", 1, 600)
    ]


def test_only_accepted_orders_count():
    pool = make_pool([
        order(1, {"Maroon": 4}), order(2, {"Maroon": 4}, "requested"), order(3, {"Maroon": 4}, "quoted"),
    ])
    assert [o.order_id for o in pool.orders] == ["order-1"]
    assert pool.total_wool_kg == 4 and pool.skipped_orders == 0


def test_orders_without_a_chart_are_skipped_and_counted():
    pool = make_pool([order(1, None), order(2, {"Maroon": 4}), order(3, None, "requested")])
    assert [o.order_id for o in pool.orders] == ["order-2"]
    assert pool.skipped_orders == 1


def test_different_colours_save_nothing():
    pool = make_pool([order(1, {"Maroon": 4}), order(2, {"Blue": 4})])
    check_sums(pool)
    assert pool.saving_inr == 0


def test_same_name_is_grouped_and_every_shade_is_listed():
    pool = make_pool([
        order(1, {"Maroon": (3, "#800000")}), order(2, {"maroon": (3, "#5c0a14")}),
        order(3, {"Maroon": (1, "#800000"), "Dark maroon": (1, "#300000")}),
    ])
    check_sums(pool)
    assert [(c.name, c.hexes) for c in pool.colours] == [
        ("Maroon", ["#800000", "#5C0A14"]), ("Dark maroon", ["#300000"])
    ]


@pytest.mark.parametrize("kg, price", [
    (0.001, 600), (4.999, 600), (5, 540), (19.999, 540), (20, 500), (49.999, 500), (50, 460), (900, 460),
])
def test_price_steps(kg, price):
    assert make_pool([order(1, {"Maroon": kg})]).colours[0].price_inr_per_kg == price


def test_more_wool_never_has_a_higher_price():
    assert SAMPLE_PRICES[0][0] == 0
    assert [g for g, _ in SAMPLE_PRICES] == sorted(g for g, _ in SAMPLE_PRICES)
    assert [p for _, p in SAMPLE_PRICES] == sorted((p for _, p in SAMPLE_PRICES), reverse=True)


def test_shares_always_add_up_exactly():
    rng = random.Random(7)
    names = ["Cream", "Maroon", "Blue", "Green", "Dark brown"]
    for _ in range(300):
        pool = make_pool([
            order(i, {n: rng.randint(1, 25_000) / 1000 for n in rng.sample(names, rng.randint(1, 5))})
            for i in range(rng.randint(1, 12))
        ])
        check_sums(pool)


# --- The API ----------------------------------------------------------------


@pytest.fixture
def orders_file(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DATA_FILE", tmp_path / "orders.json")
    monkeypatch.setattr(store, "_supabase_client", lambda: None)


def test_api_with_no_orders(orders_file):
    response = client.get("/api/wool-pool")
    assert response.status_code == 200
    reply = response.json()
    assert reply["orders"] == [] and reply["total_wool_kg"] == 0
    assert reply["is_sample_price"] is True and reply["is_estimate"] is True


def test_api_reads_the_saved_orders(orders_file):
    for saved in (order(1, {"Maroon": 3}), order(2, {"Maroon": 3}), order(3, {"Maroon": 3}, "quoted")):
        store.save_order(saved)
    reply = client.get("/api/wool-pool").json()
    assert {o["order_id"] for o in reply["orders"]} == {"order-1", "order-2"}
    assert (reply["separate_cost_inr"], reply["cost_inr"], reply["saving_inr"]) == (3600, 3240, 360)


def test_api_gives_503_when_orders_cannot_be_read(monkeypatch):
    def broken():
        raise store.OrderStoreError("Could not load orders right now. Please try again.")

    monkeypatch.setattr(store, "list_orders", broken)
    response = client.get("/api/wool-pool")
    assert response.status_code == 503
    assert "try again" in response.json()["detail"]
