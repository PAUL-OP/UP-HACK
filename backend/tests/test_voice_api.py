"""Tests for the voice API. Sarvam is faked, so no key or network is needed."""

import asyncio
import base64

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.voice import router as voice_router
from app.voice import sarvam

client = TestClient(app)

WEBM = b"\x1a\x45\xdf\xa3" + b"0" * 100
MP3 = b"ID3 fake mp3 bytes"


@pytest.fixture(autouse=True)
def fresh_state(monkeypatch):
    voice_router._audio_cache.clear()
    monkeypatch.setattr(settings, "sarvam_api_key", "test-key")


@pytest.fixture
def fake_sarvam(monkeypatch):
    """Replace the HTTP layer. Set fake.reply; read fake.requests."""

    class Fake:
        requests: list[httpx.Request] = []
        reply = httpx.Response(200, json={})
        error = None

    fake = Fake()
    fake.requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        fake.requests.append(request)
        if fake.error:
            raise fake.error
        return fake.reply

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        sarvam.httpx, "AsyncClient",
        lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw),
    )
    return fake


def speak(text="नमस्ते", language="hi"):
    return client.post("/api/voice/speak", json={"text": text, "language": language})


def send_audio(data=WEBM, name="quote.webm", mime="audio/webm"):
    return client.post("/api/voice/quote", files={"audio": (name, data, mime)})


# ---------- speak ----------

def test_speak_returns_mp3(fake_sarvam):
    fake_sarvam.reply = httpx.Response(200, json={"audios": [base64.b64encode(MP3).decode()]})
    response = speak()
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/mpeg"
    assert response.content == MP3

    request = fake_sarvam.requests[0]
    assert str(request.url) == "https://api.sarvam.ai/text-to-speech"
    assert request.headers["api-subscription-key"] == "test-key"
    assert b'"hi-IN"' in request.content


def test_speak_same_text_twice_calls_sarvam_once(fake_sarvam):
    fake_sarvam.reply = httpx.Response(200, json={"audios": [base64.b64encode(MP3).decode()]})
    assert speak().content == speak().content == MP3
    assert len(fake_sarvam.requests) == 1
    speak(language="en")  # another language is another recording
    assert len(fake_sarvam.requests) == 2


def test_speak_cache_does_not_grow_forever(fake_sarvam):
    fake_sarvam.reply = httpx.Response(200, json={"audios": [base64.b64encode(MP3).decode()]})
    for i in range(voice_router.CACHE_SIZE + 5):
        speak(f"text {i}")
    assert len(voice_router._audio_cache) == voice_router.CACHE_SIZE


@pytest.mark.parametrize("text", ["", "   ", "a" * 1001])
def test_speak_rejects_bad_text(text):
    assert speak(text).status_code == 400


def test_speak_rejects_other_languages():
    assert speak(language="ta").status_code == 422


# ---------- quote ----------

def test_quote_returns_price_and_days(fake_sarvam):
    fake_sarvam.reply = httpx.Response(200, json={"transcript": "पंद्रह हज़ार रुपये, बीस दिन"})
    response = send_audio()
    assert response.status_code == 200
    assert response.json() == {
        "transcript": "पंद्रह हज़ार रुपये, बीस दिन", "price_inr": 15000, "days": 20,
    }
    request = fake_sarvam.requests[0]
    assert str(request.url) == "https://api.sarvam.ai/speech-to-text"
    assert b'name="file"; filename="quote.webm"' in request.content
    assert b"saaras:v4" in request.content


@pytest.mark.parametrize("transcript,price,days", [
    ("पंद्रह हज़ार रुपये", 15000, None),
    ("बीस दिन", None, 20),
    ("नमस्ते", None, None),
    ("", None, None),
])
def test_quote_leaves_missing_parts_empty(fake_sarvam, transcript, price, days):
    fake_sarvam.reply = httpx.Response(200, json={"transcript": transcript})
    body = send_audio().json()
    assert (body["price_inr"], body["days"]) == (price, days)


@pytest.mark.parametrize("data,filename", [
    (WEBM, "quote.webm"),
    (b"\x00\x00\x00\x20ftypisom" + b"0" * 50, "quote.mp4"),  # iPhone
    (b"OggS" + b"0" * 50, "quote.ogg"),
    (b"RIFF\x00\x00\x00\x00WAVE" + b"0" * 50, "quote.wav"),
    (b"\xff\xfb" + b"0" * 50, "quote.mp3"),
])
def test_quote_accepts_what_phones_record(fake_sarvam, data, filename):
    fake_sarvam.reply = httpx.Response(200, json={"transcript": "बीस दिन"})
    assert send_audio(data, "blob", "application/octet-stream").status_code == 200
    assert f'filename="{filename}"'.encode() in fake_sarvam.requests[0].content


@pytest.mark.parametrize("data", [
    b"", b"hello, this is text", b"\xff\xd8\xff a photo",
    b"\x1a\x45\xdf\xa3" + b"0" * (5 * 1024 * 1024),
], ids=["empty", "text", "photo", "too-big"])
def test_quote_rejects_bad_files(fake_sarvam, data):
    assert send_audio(data).status_code == 400
    assert fake_sarvam.requests == []  # no AI call spent on them


def test_english_is_tried_when_hindi_finds_nothing(monkeypatch):
    asked = []

    async def fake(audio, filename, mime, language):
        asked.append(language)
        return {"hi": "ग्लब ब्लग", "en": "fifteen thousand rupees, twenty days"}[language]

    monkeypatch.setattr(sarvam, "speech_to_text", fake)
    assert send_audio().json() == {
        "transcript": "fifteen thousand rupees, twenty days", "price_inr": 15000, "days": 20,
    }
    assert asked == ["hi", "en"]


def test_hindi_text_is_kept_when_the_english_try_fails(monkeypatch):
    async def fake(audio, filename, mime, language):
        if language == "en":
            raise sarvam.VoiceAIError("quota")
        return "नमस्ते"

    monkeypatch.setattr(sarvam, "speech_to_text", fake)
    response = send_audio()
    assert response.status_code == 200
    assert response.json() == {"transcript": "नमस्ते", "price_inr": None, "days": None}


# ---------- failures: always a clear 503, never a made-up quote ----------

def both():
    return [speak(), send_audio()]


def test_no_key_gives_503(monkeypatch):
    monkeypatch.setattr(settings, "sarvam_api_key", "")
    for response in both():
        assert response.status_code == 503
        assert response.json() == {"detail": "Voice is not available right now."}


@pytest.mark.parametrize("reply", [
    httpx.Response(402, json={"error": {"message": "quota"}}),
    httpx.Response(403), httpx.Response(429), httpx.Response(500),
    httpx.Response(200, text="not json"),
    httpx.Response(200, json=[]),
    httpx.Response(200, json={}),
    httpx.Response(200, json={"audios": ["%%%"], "transcript": None}),
    httpx.Response(200, json={"audios": [None], "transcript": 5}),
])
def test_bad_reply_gives_503(fake_sarvam, reply):
    fake_sarvam.reply = reply
    assert [r.status_code for r in both()] == [503, 503]


def test_network_errors_give_503(fake_sarvam):
    fake_sarvam.error = httpx.ConnectTimeout("too slow")
    assert [r.status_code for r in both()] == [503, 503]


def test_slow_sarvam_is_cut_off(monkeypatch):
    async def never(*args):
        await asyncio.sleep(30)

    monkeypatch.setattr(sarvam, "text_to_speech", never)
    monkeypatch.setattr(sarvam, "speech_to_text", never)
    monkeypatch.setattr(voice_router, "SPEAK_LIMIT_S", 0.05)
    monkeypatch.setattr(voice_router, "LISTEN_LIMIT_S", 0.05)
    assert [r.status_code for r in both()] == [503, 503]


def test_failed_audio_is_not_remembered(fake_sarvam):
    fake_sarvam.reply = httpx.Response(500)
    assert speak().status_code == 503
    fake_sarvam.reply = httpx.Response(200, json={"audios": [base64.b64encode(MP3).decode()]})
    assert speak().status_code == 200


def test_key_is_never_logged(fake_sarvam, caplog):
    fake_sarvam.error = httpx.ConnectError("boom")
    both()
    assert caplog.records
    assert "test-key" not in caplog.text
