"""All Gemini calls for the motif step. Backend only; the key never leaves here.

Model names come from the current Gemini API docs (checked 29 Dec 2026):
- image understanding / object detection: "gemini-helium"
- image generation and editing:           "gemini-nano-banana-3"
They can be changed with GEMINI_VISION_MODEL / GEMINI_IMAGE_MODEL in .env.

Any failure (no key, network error, timeout, bad JSON, no motif found) raises
MotifAIError. The router catches it and returns a saved result instead.
"""

import base64
import os

from pydantic import BaseModel, Field, ValidationError

from app.config import settings

VISION_MODEL = os.getenv("GEMINI_VISION_MODEL", "gemini-helium")
IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL", "gemini-nano-banana-3")

FIND_TIMEOUT_S = 25
CLEAN_TIMEOUT_S = 60
MIN_CONFIDENCE = 0.3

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

    # Do not retry endlessly on 429/zero-quota errors; fail fast to the fallback.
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


def find_motif(photo: bytes, mime: str) -> FoundMotif:
    """Ask Gemini where the main motif is. Blocking; run it in a thread."""
    try:
        interaction = _create_interaction(
            model=VISION_MODEL,
            input=[{"type": "text", "text": FIND_PROMPT}, _image_part(photo, mime)],
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": FoundMotif.model_json_schema(),
            },
            timeout=FIND_TIMEOUT_S,
        )
        found = FoundMotif.model_validate_json(interaction.output_text or "")
    except MotifAIError:
        raise
    except ValidationError as error:
        raise MotifAIError(f"Gemini returned unexpected JSON: {error.error_count()} errors")
    except Exception as error:  # network, auth, quota, timeout...
        raise MotifAIError(f"Gemini find call failed: {type(error).__name__}")

    if len(found.box_2d) != 4:
        raise MotifAIError("Gemini returned a box without 4 numbers")
    if found.confidence < MIN_CONFIDENCE:
        raise MotifAIError(f"No clear motif found (confidence {found.confidence:.2f})")
    return found


def clean_motif(crop_png: bytes) -> bytes:
    """Ask a Gemini image model for a clean, flat motif. Returns image bytes.

    Blocking; run it in a thread. The caller decodes and checks the bytes.
    """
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
            raise MotifAIError("Gemini returned no image")
        return base64.b64decode(data)
    except MotifAIError:
        raise
    except Exception as error:  # network, auth, quota, timeout, bad base64...
        raise MotifAIError(f"Gemini clean call failed: {type(error).__name__}")
