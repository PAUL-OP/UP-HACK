"""Voice API matching the contract in AGENTS.md.

POST /api/voice/speak   {text, language} -> audio (MP3)
POST /api/voice/quote   audio file -> {transcript, price_inr, days}
                        optional form field asked_for: "price" or "days", when
                        the screen asked only for that one
POST /api/voice/answer  audio file, asked_for: "name", "place", "years" or "story",
                        language -> {transcript, text}. For the artisan's
                        profile. text is null when the answer is not clear.

If Sarvam is not available we answer 503. We never return a made-up quote: the
screen uses the phone's own voice, or lets the artisan type.
"""

import asyncio
import logging
from collections import OrderedDict
from typing import Literal, Optional

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile

from pydantic import BaseModel

from app.schemas import SpeakRequest, VoiceQuoteResponse
from app.voice import sarvam
from app.voice.answers import Question, clean_answer
from app.voice.meaning import heard_a_number, parse_quote
from app.voice.validate import MAX_BYTES, AudioError, check_audio

logger = logging.getLogger(__name__)

router = APIRouter(tags=["voice"])

MAX_TEXT = 1000

# Hard limit on each call, in addition to the HTTP client's own timeout.
SPEAK_LIMIT_S = sarvam.SPEAK_TIMEOUT_S + 3
LISTEN_LIMIT_S = sarvam.LISTEN_TIMEOUT_S + 3
ENGLISH_LIMIT_S = 8  # second try; the phone gives up after 30 s in total

# Remember recent audio, so tapping Listen again is instant and costs nothing.
CACHE_SIZE = 50
_audio_cache: OrderedDict[tuple[str, str], bytes] = OrderedDict()


@router.post("/voice/speak", response_class=Response,
             responses={200: {"content": {"audio/mpeg": {}}}})
async def speak(body: SpeakRequest) -> Response:
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="text is required")
    if len(text) > MAX_TEXT:
        raise HTTPException(status_code=400, detail=f"text is too long (limit {MAX_TEXT})")

    key = (body.language, text)
    audio = _audio_cache.get(key)
    if audio is None:
        try:
            audio = await asyncio.wait_for(
                sarvam.text_to_speech(text, body.language), timeout=SPEAK_LIMIT_S
            )
        except (sarvam.VoiceAIError, asyncio.TimeoutError) as error:
            logger.warning("voice: speak failed (%s)", error or "timeout")
            raise HTTPException(status_code=503, detail="Voice is not available right now.")
        _audio_cache[key] = audio
        if len(_audio_cache) > CACHE_SIZE:
            _audio_cache.popitem(last=False)
    else:
        _audio_cache.move_to_end(key)
    return Response(content=audio, media_type="audio/mpeg")


async def _read_recording(audio: UploadFile) -> tuple[bytes, str, str]:
    """Return (bytes, filename, MIME type), or answer 400."""
    # Read one byte more than the limit so we can tell if the file is too big.
    recording = await audio.read(MAX_BYTES + 1)
    try:
        return recording, *check_audio(recording)
    except AudioError as error:
        raise HTTPException(status_code=400, detail=str(error))


async def _listen(recording: bytes, filename: str, mime: str, language: str) -> str:
    """Return what was said, or answer 503."""
    try:
        return await asyncio.wait_for(
            sarvam.speech_to_text(recording, filename, mime, language), timeout=LISTEN_LIMIT_S
        )
    except (sarvam.VoiceAIError, asyncio.TimeoutError) as error:
        logger.warning("voice: listening failed (%s)", error or "timeout")
        raise HTTPException(status_code=503, detail="Voice is not available right now.")


class VoiceAnswerResponse(BaseModel):
    transcript: str
    text: Optional[str] = None


@router.post("/voice/answer", response_model=VoiceAnswerResponse)
async def voice_answer(
    audio: UploadFile = File(...),
    asked_for: Question = Form(...),
    language: Literal["hi", "en"] = Form("hi"),
) -> VoiceAnswerResponse:
    transcript = await _listen(*await _read_recording(audio), language)
    return VoiceAnswerResponse(transcript=transcript, text=clean_answer(transcript, asked_for))


@router.post("/voice/quote", response_model=VoiceQuoteResponse)
async def voice_quote(
    audio: UploadFile = File(...),
    asked_for: Optional[Literal["price", "days"]] = Form(None),
) -> VoiceQuoteResponse:
    recording, filename, mime = await _read_recording(audio)
    transcript = await _listen(recording, filename, mime, "hi")

    price_inr, days = parse_quote(transcript, asked_for)
    if transcript and not heard_a_number(transcript):
        # No number in the Hindi text. Maybe the artisan spoke English.
        try:
            english = await asyncio.wait_for(
                sarvam.speech_to_text(recording, filename, mime, "en"), timeout=ENGLISH_LIMIT_S
            )
        except (sarvam.VoiceAIError, asyncio.TimeoutError) as error:
            logger.warning("voice: English try failed (%s)", error or "timeout")
        else:
            price_inr, days = parse_quote(english, asked_for)
            if price_inr is not None or days is not None:
                transcript = english
    return VoiceQuoteResponse(transcript=transcript, price_inr=price_inr, days=days)
