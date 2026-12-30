"""Save and restore motif/chart files in Supabase Storage.

Render wipes local disk on every restart or redeploy. Whenever SUPABASE_URL
and SUPABASE_KEY are set, we also mirror files to the public bucket
`kalasetu-images` and download them back on demand if missing locally.
"""

import logging
import os

from app.config import settings

logger = logging.getLogger(__name__)

BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "kalasetu-images")


def _client():
    if not settings.supabase_url or not settings.supabase_key:
        return None
    from supabase import create_client

    return create_client(settings.supabase_url, settings.supabase_key)


def upload_bytes(remote_path: str, data: bytes, content_type: str = "image/png") -> bool:
    """Upload bytes to Supabase Storage. Returns False if not configured or on error."""
    client = _client()
    if client is None:
        return False
    try:
        client.storage.from_(BUCKET).upload(
            remote_path,
            data,
            {"content-type": content_type, "upsert": "true"},
        )
        return True
    except Exception as error:
        logger.warning("storage: upload failed for %s (%s)", remote_path, type(error).__name__)
        return False


def download_bytes(remote_path: str) -> bytes | None:
    """Download bytes from Supabase Storage, or None if missing/unavailable."""
    client = _client()
    if client is None:
        return None
    try:
        data = client.storage.from_(BUCKET).download(remote_path)
        return data if isinstance(data, (bytes, bytearray)) and data else None
    except Exception as error:
        logger.warning("storage: download failed for %s (%s)", remote_path, type(error).__name__)
        return None
