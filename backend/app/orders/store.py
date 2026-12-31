"""Order storage: uses Supabase Postgres when configured, else a local JSON file.

If Supabase is configured and a call fails, we raise OrderStoreError so the
router returns HTTP 503 instead of pretending the save worked.
When Supabase is not configured, local reads and writes are serialized with a
single lock and saved atomically via a temp file + os.replace.
"""

import json
import logging
import os
import tempfile
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from app.config import settings
from app.schemas import CustomerInfo, Order, Quote

logger = logging.getLogger(__name__)

DATA_FILE = Path(__file__).resolve().parents[2] / "data" / "orders.json"
TABLE = "orders"

# One lock around every local read-change-save so concurrent requests never lose orders.
_LOCAL_LOCK = threading.Lock()


class OrderStoreError(Exception):
    """Supabase is configured, but the database call failed."""


def _supabase_client():
    """Return a Supabase client if URL and key are set, else None."""
    if not settings.supabase_url or not settings.supabase_key:
        return None
    from supabase import create_client

    return create_client(settings.supabase_url, settings.supabase_key)


def _is_demo(row: dict) -> bool:
    """These open endpoints are for the demo without login. Orders with an owner are
    private and only reachable through /api/market."""
    return not row.get("customer_id") and not row.get("artisan_id")


def _row_to_order(row: dict) -> Order:
    return Order(
        id=row["id"],
        chart_id=row["chart_id"],
        chart=row.get("chart"),
        budget_inr=int(row["budget_inr"]),
        deadline_days=int(row["deadline_days"]),
        customer=CustomerInfo(**row["customer"]) if row.get("customer") else None,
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
        "customer": order.customer.model_dump() if order.customer else None,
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
    fd, tmp_name = tempfile.mkstemp(
        dir=DATA_FILE.parent, prefix=f".{DATA_FILE.name}.", suffix=".tmp"
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as tmp_file:
            json.dump(rows, tmp_file, indent=2)
            tmp_file.flush()
            os.fsync(tmp_file.fileno())
        os.replace(tmp_name, DATA_FILE)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def save_order(order: Order) -> Order:
    """Insert or update an order."""
    row = _order_to_row(order)
    client = _supabase_client()
    if client is not None:
        try:
            client.table(TABLE).upsert(row).execute()
            return order
        except Exception as error:
            logger.error("orders: Supabase save failed (%s)", type(error).__name__)
            raise OrderStoreError("Could not save the order right now. Please try again.") from error

    with _LOCAL_LOCK:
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
            return [_row_to_order(r) for r in (res.data or []) if _is_demo(r)]
        except Exception as error:
            logger.error("orders: Supabase list failed (%s)", type(error).__name__)
            raise OrderStoreError("Could not load orders right now. Please try again.") from error

    with _LOCAL_LOCK:
        rows = _read_local()
    rows.sort(key=lambda r: r.get("created_at", ""), reverse=True)
    return [_row_to_order(r) for r in rows]


def get_order(order_id: str) -> Optional[Order]:
    """Return one order by id, or None if not found."""
    client = _supabase_client()
    if client is not None:
        try:
            res = client.table(TABLE).select("*").eq("id", order_id).limit(1).execute()
            if res.data and _is_demo(res.data[0]):
                return _row_to_order(res.data[0])
            return None
        except Exception as error:
            logger.error("orders: Supabase get failed (%s)", type(error).__name__)
            raise OrderStoreError("Could not load the order right now. Please try again.") from error

    with _LOCAL_LOCK:
        rows = _read_local()
    for row in rows:
        if row.get("id") == order_id:
            return _row_to_order(row)
    return None
