"""Orders API matching the contract in AGENTS.md.

POST /api/orders               {chart_id, budget_inr, deadline_days} -> Order
GET  /api/orders               -> Order[]
GET  /api/orders/{id}          -> Order
POST /api/orders/{id}/quote    {price_inr, days} -> Order
POST /api/orders/{id}/accept   -> Order
"""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from app.orders import store
from app.schemas import Order, OrderCreate, Quote

router = APIRouter(tags=["orders"])


@router.post("/orders", response_model=Order, status_code=201)
def create_order(body: OrderCreate) -> Order:
    if not body.chart_id.strip():
        raise HTTPException(status_code=400, detail="chart_id is required")
    if body.budget_inr <= 0:
        raise HTTPException(status_code=400, detail="budget_inr must be positive")
    if body.deadline_days <= 0:
        raise HTTPException(status_code=400, detail="deadline_days must be positive")

    order = Order(
        id=uuid.uuid4().hex,
        chart_id=body.chart_id.strip(),
        chart=None,
        budget_inr=body.budget_inr,
        deadline_days=body.deadline_days,
        status="requested",
        quote=None,
        created_at=datetime.now(timezone.utc),
    )
    return store.save_order(order)


@router.get("/orders", response_model=list[Order])
def list_orders() -> list[Order]:
    return store.list_orders()


@router.get("/orders/{order_id}", response_model=Order)
def get_order(order_id: str) -> Order:
    order = store.get_order(order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.post("/orders/{order_id}/quote", response_model=Order)
def quote_order(order_id: str, body: Quote) -> Order:
    if body.price_inr <= 0:
        raise HTTPException(status_code=400, detail="price_inr must be positive")
    if body.days <= 0:
        raise HTTPException(status_code=400, detail="days must be positive")

    order = store.get_order(order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status == "accepted":
        raise HTTPException(status_code=400, detail="Order is already accepted")

    updated = order.model_copy(update={"status": "quoted", "quote": body})
    return store.save_order(updated)


@router.post("/orders/{order_id}/accept", response_model=Order)
def accept_order(order_id: str) -> Order:
    order = store.get_order(order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != "quoted" or order.quote is None:
        raise HTTPException(status_code=400, detail="Order has no quote to accept")

    updated = order.model_copy(update={"status": "accepted"})
    return store.save_order(updated)
