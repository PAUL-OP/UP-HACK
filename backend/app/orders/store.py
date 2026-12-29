"""Order storage: uses Supabase Postgres when configured, else a local JSON file.

All Supabase calls are wrapped so the app still starts and works in local dev
or when Supabase credentials are empty.
"""

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from app.config import settings
from app.schemas import Order, Quote

logger = logging.getLogger(__name__)

DATA_FILE = Path(__file__).resolve().parents[2] / "data" / "orders.json"
TABLE = "orders"


def _supabase_client():
    """Return a Supabase client if URL and key are set, else None."""
    if not settings.supabase_url or not settings.supabase_key:
        return None
    from supabase import create_client

    return create_client(settings.supabase_url, settings.supabase_key)


def _row_to_order(row: dict) -> Order:
    return Order(
        id=row["id"],
        chart_id=row["chart_id"],
        chart=row.get("chart"),
        budget_inr=int(row["budget_inr"]),
        deadline_days=int(row["deadline_days"]),
        status=row["status"],
        quote=Quote(**row["quote"]) if row.get("quote") else None,
        created_at=datetime.fromisoformat(str(row["created_at"]).replace("Z", "+00:00")),
    )


def _order_to_row(order: Order) -> dict:
    return {
        "id": order.id,
        "chart_id": order.chart_id,
        "chart": order.chart.model_dump() if order.chart else None,
        "budget_inr": order.budget_inr,
        "deadline_days": order.deadline_days,
        "status": order.status,
        "quote": order.quote.model_dump() if order.quote else None,
        "created_at": order.created_at.astimezone(timezone.utc).isoformat(),
    }


def _read_local() -> list[dict]:
    if not DATA_FILE.exists():
        return []
    try:
        return json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []


def _write_local(rows: list[dict]) -> None:
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    DATA_FILE.write_text(json.dumps(rows, indent=2), encoding="utf-8")


def save_order(order: Order) -> Order:
    """Insert or update an order."""
    row = _order_to_row(order)
    client = _supabase_client()
    if client is not None:
        try:
            client.table(TABLE).upsert(row).execute()
            return order
        except Exception as error:
            logger.warning("orders: Supabase save failed (%s), using local file",
                           type(error).__name__)

    rows = [r for r in _read_local() if r.get("id") != order.id]
    rows.insert(0, row)
    _write_local(rows)
    return order


def list_orders() -> list[Order]:
    """Return all orders, newest first."""
    client = _supabase_client()
    if client is not None:
        try:
            res = client.table(TABLE).select("*").order("created_at", desc=True).execute()
            return [_row_to_order(r) for r in (res.data or [])]
        except Exception as error:
            logger.warning("orders: Supabase list failed (%s), using local file",
                           type(error).__name__)

    rows = _read_local()
    rows.sort(key=lambda r: r.get("created_at", ""), reverse=True)
    return [_row_to_order(r) for r in rows]


def get_order(order_id: str) -> Optional[Order]:
    """Return one order by id, or None if not found."""
    client = _supabase_client()
    if client is not None:
        try:
            res = client.table(TABLE).select("*").eq("id", order_id).limit(1).execute()
            if res.data:
                return _row_to_order(res.data[0])
            return None
        except Exception as error:
            logger.warning("orders: Supabase get failed (%s), using local file",
                           type(error).__name__)

    for row in _read_local():
        if row.get("id") == order_id:
            return _row_to_order(row)
    return None
