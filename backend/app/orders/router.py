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

from app.chart.storage import load_chart
from app.orders import store
from app.orders.store import OrderStoreError
from app.schemas import Order, OrderCreate, Quote

router = APIRouter(tags=["orders"])


def _store_error(error: OrderStoreError) -> HTTPException:
    return HTTPException(status_code=503, detail=str(error))


@router.post("/orders", response_model=Order, status_code=201)
def create_order(body: OrderCreate) -> Order:
    if not body.chart_id.strip():
        raise HTTPException(status_code=400, detail="chart_id is required")
    if body.budget_inr <= 0:
        raise HTTPException(status_code=400, detail="budget_inr must be positive")
    if body.deadline_days <= 0:
        raise HTTPException(status_code=400, detail="deadline_days must be positive")

    chart_id = body.chart_id.strip()
    chart = load_chart(chart_id)
    if chart is None:
        raise HTTPException(
            status_code=404,
            detail="Chart not found. Please generate the chart first.",
        )

    order = Order(
        id=uuid.uuid4().hex,
        chart_id=chart_id,
        chart=chart,
        budget_inr=body.budget_inr,
        deadline_days=body.deadline_days,
        customer=body.customer,
        status="requested",
        quote=None,
        created_at=datetime.now(timezone.utc),
    )
    try:
        return store.save_order(order)
    except OrderStoreError as error:
        raise _store_error(error)


@router.get("/orders", response_model=list[Order])
def list_orders() -> list[Order]:
    try:
        return store.list_orders()
    except OrderStoreError as error:
        raise _store_error(error)


@router.get("/orders/{order_id}", response_model=Order)
def get_order(order_id: str) -> Order:
    try:
        order = store.get_order(order_id)
    except OrderStoreError as error:
        raise _store_error(error)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.post("/orders/{order_id}/quote", response_model=Order)
def quote_order(order_id: str, body: Quote) -> Order:
    if body.price_inr <= 0:
        raise HTTPException(status_code=400, detail="price_inr must be positive")
    if body.days <= 0:
        raise HTTPException(status_code=400, detail="days must be positive")

    try:
        order = store.get_order(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail="Order not found")
        if order.status == "accepted":
            raise HTTPException(status_code=400, detail="Order is already accepted")

        updated = order.model_copy(update={"status": "quoted", "quote": body})
        return store.save_order(updated)
    except OrderStoreError as error:
        raise _store_error(error)


@router.post("/orders/{order_id}/accept", response_model=Order)
def accept_order(order_id: str) -> Order:
    try:
        order = store.get_order(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail="Order not found")
        if order.status != "quoted" or order.quote is None:
            raise HTTPException(status_code=400, detail="Order has no quote to accept")

        updated = order.model_copy(update={"status": "accepted"})
        return store.save_order(updated)
    except OrderStoreError as error:
        raise _store_error(error)
