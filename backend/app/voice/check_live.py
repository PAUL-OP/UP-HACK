"""Try the voice step with the real Sarvam service. Costs a few paise of credit.

Run in backend/, with SARVAM_API_KEY in backend/.env:

    python -m app.voice.check_live                 # synthetic: Sarvam speaks, Sarvam listens
    python -m app.voice.check_live recordings/     # human: your own recordings
    python -m app.voice.check_live --backend http://localhost:8000
                                                   # also through the running backend and orders

Name each recording after the right answer: price_days_anything, for example
15000_20_shivam.m4a. Use x for "must ask again": x_20_bhada-alag.webm

Synthetic audio is clean studio speech. It shows that the connection works, not
that a real artisan in a noisy room is understood.
"""

import argparse
import asyncio
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Optional

import httpx

from app.config import settings
from app.voice import sarvam
from app.voice.meaning import parse_quote
from app.voice.validate import AudioError, check_audio

# What Sarvam is asked to say, and the answer we expect.
SENTENCES = [
    ("पंद्रह हज़ार रुपये, बीस दिन", 15000, 20),
    ("साढ़े सत्रह हज़ार रुपये लगेंगे, डेढ़ महीना लगेगा", 17500, 45),
    ("साढ़े पंद्रह हज़ार रुपये, पच्चीस दिन", 15500, 25),
    ("पौने दो लाख रुपये, छह महीने", 175000, 180),
    ("डेढ़ लाख रुपये और तीन महीने", 150000, 90),
    ("कुल सत्रह हज़ार रुपये, भाड़ा मिलाकर, तीन हफ़्ते", 17000, 21),
    ("पंद्रह हज़ार रुपये और भाड़ा दो हज़ार रुपये अलग, बीस दिन", None, 20),
    ("पंद्रह से बीस हज़ार रुपये, एक महीना", None, 30),
]
# The formats phones record: Chrome and Android use WebM, iPhones use MP4.
FORMATS = {"webm": ["-c:a", "libopus"], "mp4": ["-c:a", "aac"]}


def convert(mp3: bytes, kind: str) -> Optional[bytes]:
    """Turn MP3 into what a phone would record. None when ffmpeg is missing."""
    if not shutil.which("ffmpeg"):
        return None
    options = ["-movflags", "frag_keyframe+empty_moov"] if kind == "mp4" else []
    result = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", "pipe:0", *FORMATS[kind], *options, "-f", kind, "pipe:1"],
        input=mp3, capture_output=True, timeout=30)
    return result.stdout if result.returncode == 0 else None


async def listen(name: str, audio: bytes, expected: tuple, backend: Optional[str]) -> bool:
    """Send one recording and print what came back."""
    started = time.perf_counter()
    try:
        if backend:
            async with httpx.AsyncClient(timeout=40) as client:
                reply = await client.post(f"{backend}/api/voice/quote", files={"audio": ("quote", audio)})
            reply.raise_for_status()
            data = reply.json()
            text, found = data["transcript"], (data["price_inr"], data["days"])
        else:
            filename, mime = check_audio(audio)
            text = await sarvam.speech_to_text(audio, filename, mime, "hi")
            found = parse_quote(text)
    except (AudioError, sarvam.VoiceAIError, httpx.HTTPError) as error:
        print(f"ERROR  {name}: {error}")
        return False
    seconds = time.perf_counter() - started
    good = found == expected
    print(f"{'ok   ' if good else 'WRONG'}  {name}: {seconds:.1f} s\n"
          f"       heard: {text}\n       found: {found}  expected: {expected}")
    return good


async def check_order(backend: str) -> bool:
    """A confirmed quote must be stored on its own order."""
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            order = {"chart_id": "voice-live-check", "budget_inr": 18000, "deadline_days": 30}
            order_id = (await client.post(f"{backend}/api/orders", json=order)).json()["id"]
            quote = {"price_inr": 15000, "days": 20}
            await client.post(f"{backend}/api/orders/{order_id}/quote", json=quote)
            stored = (await client.get(f"{backend}/api/orders/{order_id}")).json()
    except (httpx.HTTPError, KeyError, ValueError) as error:
        print(f"ERROR  order API: {type(error).__name__}")
        return False
    good = stored.get("quote") == quote and stored.get("status") == "quoted"
    print(f"{'ok   ' if good else 'WRONG'}  order API stored the quote (test order {order_id})")
    return good


async def synthetic(backend: Optional[str]) -> list[bool]:
    results = []
    for text, price, days in SENTENCES:
        started = time.perf_counter()
        try:
            mp3 = await sarvam.text_to_speech(text, "hi")
        except sarvam.VoiceAIError as error:
            print(f"ERROR  speak: {error}")
            results.append(False)
            continue
        print(f"\nspeak  {time.perf_counter() - started:.1f} s, {len(mp3)} bytes: {text}")
        results.append(await listen("mp3", mp3, (price, days), backend))
        for kind in FORMATS:
            audio = convert(mp3, kind)
            if audio is None:
                print(f"skip   {kind}: ffmpeg is not available")
            else:
                results.append(await listen(kind, audio, (price, days), backend))
    return results


async def human(folder: Path, backend: Optional[str]) -> list[bool]:
    results = []
    for path in sorted(p for p in folder.iterdir() if p.is_file()):
        parts = path.stem.split("_")
        try:
            expected = tuple(None if part == "x" else int(part) for part in parts[:2])
        except ValueError:
            expected = ()
        if len(expected) != 2:
            print(f"skip   {path.name}: name it price_days_anything")
            continue
        results.append(await listen(path.name, path.read_bytes(), expected, backend))
    return results


async def main() -> int:
    options = argparse.ArgumentParser(description="Try the voice step with the real Sarvam service.")
    options.add_argument("recordings", nargs="?", type=Path, help="folder with your own recordings")
    options.add_argument("--backend", help="address of the running backend")
    chosen = options.parse_args()
    if not settings.sarvam_api_key:
        print("NOT TESTED: SARVAM_API_KEY is empty. Put it in backend/.env and run this again.")
        return 2
    print(f"Models: {sarvam.TTS_MODEL}, {sarvam.STT_MODEL}")
    if chosen.recordings:
        print("Kind of test: HUMAN recordings")
        results = await human(chosen.recordings, chosen.backend)
    else:
        print("Kind of test: SYNTHETIC speech")
        results = await synthetic(chosen.backend)
    if chosen.backend:
        results.append(await check_order(chosen.backend))
    print(f"\n{sum(results)} of {len(results)} as expected")
    return 0 if results and all(results) else 1


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(asyncio.run(main()))
