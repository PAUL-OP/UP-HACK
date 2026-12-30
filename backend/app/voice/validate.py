"""Check a recording before we spend any AI calls on it."""

MAX_BYTES = 5 * 1024 * 1024  # 5 MB; a 20 second recording is well under 1 MB


class AudioError(ValueError):
    """The upload is not a usable recording. The message is safe to show."""


def detect_audio(data: bytes) -> tuple[str, str]:
    """Return (filename, MIME type) from the first bytes, whatever the name says.

    Chrome and Android record WebM, iPhones record MP4, Firefox can record Ogg.
    """
    if data.startswith(b"\x1a\x45\xdf\xa3"):
        return "quote.webm", "audio/webm"
    if data[4:8] == b"ftyp":
        return "quote.mp4", "audio/mp4"
    if data.startswith(b"OggS"):
        return "quote.ogg", "audio/ogg"
    if data.startswith(b"RIFF") and data[8:12] == b"WAVE":
        return "quote.wav", "audio/wav"
    if data.startswith(b"ID3") or data[:2] in (b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"):
        return "quote.mp3", "audio/mpeg"
    raise AudioError("This is not a recording we can read.")


def check_audio(data: bytes) -> tuple[str, str]:
    """Return (filename, MIME type), or raise AudioError."""
    if not data:
        raise AudioError("The recording is empty.")
    if len(data) > MAX_BYTES:
        raise AudioError("The recording is too long.")
    return detect_audio(data)
