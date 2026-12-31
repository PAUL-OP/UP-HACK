"""Calls to Supabase with the rights of the person who is signed in.

The browser signs in with Supabase and sends its token to us. We pass the same token
on, so Postgres itself checks who is asking (database/002_marketplace.sql). No key
with special rights is used here: a bug in this folder cannot open other people's data.
"""

import logging

import httpx
from fastapi import Header, HTTPException

from app.config import settings

logger = logging.getLogger(__name__)
_client = httpx.Client(timeout=15)

BUCKET = "market-images"
NOT_FOUND = {"order_not_found", "booking_not_found"}
CONFLICT = {"stale_quote", "stale_status", "wrong_status", "no_stock", "no_places", "already_booked",
            "profile_exists", "product_unavailable", "artisan_unavailable", "workshop_unavailable",
            "too_many_images", "review_closed"}
FORBIDDEN = {"not_allowed", "customers_only"}


def fail(status: int, code: str) -> HTTPException:
    """Every error is a short code. The frontend has the sentence in both languages."""
    return HTTPException(status_code=status, detail=code)


def token_or_none(authorization: str = Header(default="")) -> str | None:
    kind, _, token = authorization.partition(" ")
    return token if kind.lower() == "bearer" and token else None


def token_needed(authorization: str = Header(default="")) -> str:
    token = token_or_none(authorization)
    if token is None:
        raise fail(401, "signed_out")
    return token


def _send(method: str, path: str, token: str | None, headers: dict | None = None, **rest) -> httpx.Response:
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise fail(503, "not_set_up")
    key = settings.supabase_anon_key
    try:
        return _client.request(method, settings.supabase_url.rstrip("/") + path,
                               headers={"apikey": key, "Authorization": f"Bearer {token or key}"} | (headers or {}), **rest)
    except httpx.HTTPError as error:
        logger.error("market: Supabase did not answer (%s)", type(error).__name__)
        raise fail(503, "unavailable") from error


def _problem(reply: httpx.Response) -> HTTPException:
    try:
        error = reply.json()
    except ValueError:
        error = {}
    code, text = str(error.get("code", "")), error.get("message", "")
    if reply.status_code == 401 or code.startswith("PGRST30"):
        return fail(401, "signed_out")
    if code == "P0001":  # refused by one of our own functions
        status = 404 if text in NOT_FOUND else 409 if text in CONFLICT else 403 if text in FORBIDDEN else 400
        return fail(status, text)
    if code == "42501":
        return fail(403, "not_allowed")
    if code == "23505":
        return fail(409, "duplicate")
    if code[:2] in ("22", "23"):  # a value the tables do not accept
        return fail(400, "invalid")
    logger.error("market: Supabase answered %s %s", reply.status_code, code)
    return fail(503, "unavailable")


def query(token: str | None, table: str, params: dict | list) -> list[dict]:
    reply = _send("GET", f"/rest/v1/{table}", token, params=params)
    if reply.is_error:
        raise _problem(reply)
    return reply.json()


def one(token: str | None, table: str, row_id: str, select: str = "*") -> dict:
    rows = query(token, table, {"id": f"eq.{row_id}", "select": select, "limit": "1"})
    if not rows:
        raise fail(404, "not_found")
    return rows[0]


def write(token: str, method: str, table: str, params: dict | None = None, body: dict | None = None) -> list[dict]:
    reply = _send(method, f"/rest/v1/{table}", token, {"Prefer": "return=representation"}, params=params, json=body)
    if reply.is_error:
        raise _problem(reply)
    return reply.json()


def run(token: str | None, function: str, **values):
    reply = _send("POST", f"/rest/v1/rpc/{function}", token, json={f"p_{k}": v for k, v in values.items()})
    if reply.is_error:
        raise _problem(reply)
    return reply.json() if reply.content else None


def put_file(token: str, name: str, data: bytes) -> None:
    reply = _send("POST", f"/storage/v1/object/{BUCKET}/{name}", token, {"Content-Type": "image/jpeg"}, content=data)
    if reply.is_error:
        logger.error("market: Storage refused a picture (%s)", reply.status_code)
        raise fail(503, "unavailable")


def get_file(token: str | None, name: str) -> bytes:
    reply = _send("GET", f"/storage/v1/object/authenticated/{BUCKET}/{name}", token)
    if reply.is_error:
        raise fail(404, "not_found")
    return reply.content


def remove_file(token: str, name: str) -> None:
    _send("DELETE", f"/storage/v1/object/{BUCKET}/{name}", token)
