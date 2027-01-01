"""All Gemini calls for the motif step. Backend only; the key never leaves here.

Speed design:
- Sends Gemini a resized copy of at most 1024 px on its longest side.
- Races VISION_MODEL ("gemini-helium") and FAST_VISION_MODEL
  ("gemini-3.5-flash-lite") together using the SAME key, and returns the first
  valid reply.
- Stops waiting after FIND_TIMEOUT_S (20 seconds) in total.
- Logs how long each model took (never photos or keys).
- The AI clean-up image step is optional and OFF by default
  (GEMINI_ENABLE_IMAGE_CLEAN=true to turn it on).
"""

import base64
import logging
import os
import time
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait

import cv2
import numpy as np
from pydantic import BaseModel, Field, ValidationError

from app.config import settings

logger = logging.getLogger(__name__)

VISION_MODEL = os.getenv("GEMINI_VISION_MODEL", "gemini-helium")
FAST_VISION_MODEL = os.getenv("GEMINI_FAST_VISION_MODEL", "gemini-3.5-flash-lite")
IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL", "gemini-nano-banana-3")

# AI image redraw is optional and OFF by default (quota 0 on Free Tier).
ENABLE_AI_CLEAN = os.getenv("GEMINI_ENABLE_IMAGE_CLEAN", "false").lower() in ("1", "true", "yes")

FIND_TIMEOUT_S = 20
CLEAN_TIMEOUT_S = 60
MIN_CONFIDENCE = 0.3
GEMINI_MAX_SIDE = 1024

FIND_PROMPT = (
    "This photo shows a decorative object, such as a temple carving, textile or "
    "wall painting. Find the single main decorative motif that could be woven "
    "into a carpet. Return JSON with: motif_name (a short English name, e.g. "
    "'lotus rosette'), confidence (0 to 1, how sure you are that this is a clear "
    "decorative motif), and box_2d as [ymin, xmin, ymax, xmax] normalized to "
    "0-1000. If there is no clear decorative motif, set confidence to 0."
)

CLEAN_PROMPT = (
    "Redraw this decorative motif as a clean, flat design for a hand-knotted "
    "carpet. Keep the same shapes, symmetry and layout. Use a few solid flat "
    "colours with no shading, texture, cracks, shadows or perspective. Centre "
    "the motif on a plain single-colour background. Do not add text, borders "
    "or new elements."
)


class MotifAIError(Exception):
    """A Gemini step failed. Safe to log; never contains the API key."""


class FoundMotif(BaseModel):
    motif_name: str = Field(description="Short English name of the motif")
    confidence: float = Field(description="0 to 1")
    box_2d: list[int] = Field(
        description="[ymin, xmin, ymax, xmax] normalized to 0-1000"
    )


def _client():
    if not settings.gemini_api_key:
        raise MotifAIError("GEMINI_API_KEY is not set")
    from google import genai  # imported here so tests never need the SDK to connect

    # Do not retry endlessly on 429/zero-quota errors; fail fast.
    return genai.Client(
        api_key=settings.gemini_api_key,
        http_options={"retry_options": {"attempts": 1}},
    )


def _image_part(data: bytes, mime: str) -> dict:
    return {
        "type": "image",
        "data": base64.b64encode(data).decode("ascii"),
        "mime_type": mime,
    }


def _create_interaction(**body):
    """The one place that talks to Gemini. Tests replace this function."""
    # Keep client in a local variable so it is not garbage-collected mid-call.
    client = _client()
    return client.interactions.create(**body)


def resize_for_gemini(photo: bytes, mime: str, max_side: int = GEMINI_MAX_SIDE) -> tuple[bytes, str]:
    """Return a copy at most max_side px on its longest side for faster AI calls."""
    image = cv2.imdecode(np.frombuffer(photo, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return photo, mime
    height, width = image.shape[:2]
    longest = max(height, width)
    if longest <= max_side:
        return photo, mime

    scale = max_side / longest
    resized = cv2.resize(
        image,
        (max(1, int(round(width * scale))), max(1, int(round(height * scale)))),
        interpolation=cv2.INTER_AREA,
    )
    ext = ".jpg" if mime == "image/jpeg" else ".png"
    params = [cv2.IMWRITE_JPEG_QUALITY, 85] if ext == ".jpg" else []
    ok, encoded = cv2.imencode(ext, resized, params)
    if not ok:
        return photo, mime
    return encoded.tobytes(), mime


def _find_with_model(model: str, photo: bytes, mime: str, timeout: float) -> FoundMotif:
    """Call one Gemini model, log elapsed time (no photos or keys), validate reply."""
    started = time.monotonic()
    try:
        interaction = _create_interaction(
            model=model,
            input=[{"type": "text", "text": FIND_PROMPT}, _image_part(photo, mime)],
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": FoundMotif.model_json_schema(),
            },
            timeout=timeout,
        )
        found = FoundMotif.model_validate_json(interaction.output_text or "")
    except MotifAIError as error:
        logger.info("motif: model=%s status=error time=%.2fs detail=%s",
                    model, time.monotonic() - started, error)
        raise
    except ValidationError as error:
        logger.info("motif: model=%s status=bad_json time=%.2fs errors=%d",
                    model, time.monotonic() - started, error.error_count())
        raise MotifAIError(f"{model} returned unexpected JSON: {error.error_count()} errors")
    except Exception as error:  # network, auth, quota, timeout...
        logger.info("motif: model=%s status=failed time=%.2fs error=%s",
                    model, time.monotonic() - started, type(error).__name__)
        raise MotifAIError(f"{model} find call failed: {type(error).__name__}")

    if len(found.box_2d) != 4:
        logger.info("motif: model=%s status=bad_box time=%.2fs",
                    model, time.monotonic() - started)
        raise MotifAIError(f"{model} returned a box without 4 numbers")
    if found.confidence < MIN_CONFIDENCE:
        logger.info("motif: model=%s status=low_confidence time=%.2fs conf=%.2f",
                    model, time.monotonic() - started, found.confidence)
        raise MotifAIError(f"{model}: no clear motif found (confidence {found.confidence:.2f})")

    logger.info("motif: model=%s status=ok time=%.2fs conf=%.2f",
                model, time.monotonic() - started, found.confidence)
    return found


def _is_retryable_server_error(detail: str) -> bool:
    return "InternalServerError" in detail or "ServiceUnavailable" in detail


def find_motif(photo: bytes, mime: str, timeout: float | None = None) -> FoundMotif:
    """Race VISION_MODEL and FAST_VISION_MODEL together; return the first valid reply.

    Stops waiting after `timeout` seconds (default FIND_TIMEOUT_S = 20s) in total.
    If a model fails quickly with a transient 500/503 error and time remains,
    retries that model once after a short 0.5s pause.
    """
    limit = FIND_TIMEOUT_S if timeout is None else timeout
    small_photo, small_mime = resize_for_gemini(photo, mime, GEMINI_MAX_SIDE)

    models = [VISION_MODEL]
    if FAST_VISION_MODEL and FAST_VISION_MODEL != VISION_MODEL:
        models.append(FAST_VISION_MODEL)

    deadline = time.monotonic() + limit
    errors: list[str] = []
    retried: set[str] = set()

    executor = ThreadPoolExecutor(max_workers=len(models))
    try:
        pending = {
            executor.submit(_find_with_model, model, small_photo, small_mime, limit): model
            for model in models
        }
        while pending:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                logger.info("motif: find timed out after %.2fs total", limit)
                break
            done, still_pending = wait(
                pending.keys(), timeout=remaining, return_when=FIRST_COMPLETED
            )
            if not done:
                logger.info("motif: find timed out after %.2fs total", limit)
                break
            for future in done:
                model = pending.pop(future)
                try:
                    return future.result()
                except MotifAIError as error:
                    detail = str(error)
                    errors.append(detail)
                    left = deadline - time.monotonic()
                    if (
                        model not in retried
                        and _is_retryable_server_error(detail)
                        and left > 3.0
                    ):
                        retried.add(model)
                        logger.info("motif: retrying model=%s once (%.1fs left)", model, left)
                        time.sleep(0.5)
                        retry_left = max(1.0, deadline - time.monotonic())
                        pending[
                            executor.submit(
                                _find_with_model, model, small_photo, small_mime, retry_left
                            )
                        ] = model
                except Exception as error:
                    errors.append(f"{model}: {type(error).__name__}")
            if not pending and not still_pending:
                break
    finally:
        # Do not block waiting on a slow losing model.
        executor.shutdown(wait=False, cancel_futures=True)

    detail = "; ".join(errors) if errors else f"timed out after {limit:.0f}s"
    raise MotifAIError(f"All Gemini find calls failed ({detail})")


def clean_motif(crop_png: bytes) -> bytes:
    """Ask a Gemini image model for a clean, flat motif. Returns image bytes.

    Blocking; run it in a thread. Only called when ENABLE_AI_CLEAN is True.
    """
    started = time.monotonic()
    try:
        interaction = _create_interaction(
            model=IMAGE_MODEL,
            input=[{"type": "text", "text": CLEAN_PROMPT},
                   _image_part(crop_png, "image/png")],
            timeout=CLEAN_TIMEOUT_S,
        )
        output = interaction.output_image
        data = getattr(output, "data", None) if output is not None else None
        if not data:
            logger.info("motif: model=%s status=no_image time=%.2fs",
                        IMAGE_MODEL, time.monotonic() - started)
            raise MotifAIError("Gemini returned no image")
        logger.info("motif: model=%s status=ok time=%.2fs",
                    IMAGE_MODEL, time.monotonic() - started)
        return base64.b64decode(data)
    except MotifAIError:
        raise
    except Exception as error:  # network, auth, quota, timeout, bad base64...
        logger.info("motif: model=%s status=failed time=%.2fs error=%s",
                    IMAGE_MODEL, time.monotonic() - started, type(error).__name__)
        raise MotifAIError(f"Gemini clean call failed: {type(error).__name__}")
