"""All Sarvam calls for the voice step. Backend only; the key never leaves here.

Model names come from the current Sarvam API docs (checked 30 Dec 2026):
- text to speech: "bulbul:v4-flash"
- speech to text: "saaras:v4"
They can be changed with SARVAM_TTS_MODEL / SARVAM_STT_MODEL in .env.
SARVAM_TTS_SPEAKER picks a voice; when empty, Sarvam uses its default voice.

Any failure (no key, network error, timeout, quota, bad reply) raises
VoiceAIError. The router turns it into a 503 and the screen falls back to the
phone's own voice, or to typing.
"""

import base64
import binascii
import os

import httpx

from app.config import settings

BASE_URL = "https://api.sarvam.ai"
TTS_MODEL = os.getenv("SARVAM_TTS_MODEL", "bulbul:v4-flash")
STT_MODEL = os.getenv("SARVAM_STT_MODEL", "saaras:v4")
TTS_SPEAKER = os.getenv("SARVAM_TTS_SPEAKER", "")

SPEAK_TIMEOUT_S = 12
LISTEN_TIMEOUT_S = 15

LANGUAGE_CODES = {"hi": "hi-IN", "en": "en-IN"}


class VoiceAIError(Exception):
    """A Sarvam step failed. Safe to log; never contains the API key."""


async def _post(path: str, timeout: float, **body) -> dict:
    """The one place that talks to Sarvam. Tests replace this function."""
    if not settings.sarvam_api_key:
        raise VoiceAIError("SARVAM_API_KEY is not set")
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                BASE_URL + path,
                headers={"api-subscription-key": settings.sarvam_api_key},
                **body,
            )
    except Exception as error:  # network, DNS, timeout...
        raise VoiceAIError(f"Sarvam call failed: {type(error).__name__}")
    if response.status_code != 200:
        raise VoiceAIError(f"Sarvam returned HTTP {response.status_code}")
    try:
        data = response.json()
    except ValueError:
        raise VoiceAIError("Sarvam returned something that is not JSON")
    if not isinstance(data, dict):
        raise VoiceAIError("Sarvam returned unexpected JSON")
    return data


async def text_to_speech(text: str, language: str) -> bytes:
    """Return MP3 audio of the text."""
    body = {
        "text": text,
        "language_code": LANGUAGE_CODES[language],
        "model": TTS_MODEL,
        "output_audio_codec": "mp3",
        "enable_preprocessing": True,  # reads "15000" as a number, not digits
    }
    if TTS_SPEAKER:
        body["speaker"] = TTS_SPEAKER

    data = await _post("/text-to-speech", SPEAK_TIMEOUT_S, json=body)
    try:
        audio = b"".join(base64.b64decode(part) for part in data.get("audios") or [])
    except (binascii.Error, TypeError, ValueError):
        raise VoiceAIError("Sarvam returned audio we cannot read")
    if not audio:
        raise VoiceAIError("Sarvam returned no audio")
    return audio


async def speech_to_text(audio: bytes, filename: str, mime: str, language: str) -> str:
    """Return what was said. An empty string means no speech was heard.

    We name the language because spoken Hindi can be detected as Urdu, and then
    the text comes back in a script our number rules do not read.
    """
    data = await _post(
        "/speech-to-text",
        LISTEN_TIMEOUT_S,
        files={"file": (filename, audio, mime)},
        data={"model": STT_MODEL, "mode": "transcribe", "language_code": LANGUAGE_CODES[language]},
    )
    transcript = data.get("transcript")
    if not isinstance(transcript, str):
        raise VoiceAIError("Sarvam returned no transcript")
    return transcript.strip()
