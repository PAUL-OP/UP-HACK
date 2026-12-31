"""Settings read from environment variables (or backend/.env).

Every value may be empty. The app must still start without keys; features that
need a key should check for it and fall back.
"""

import os
from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env if it exists. Real environment variables win.
load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=False)


class Settings:
    def __init__(self) -> None:
        self.gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
        self.sarvam_api_key: str = os.getenv("SARVAM_API_KEY", "")
        self.supabase_url: str = os.getenv("SUPABASE_URL", "")
        self.supabase_key: str = os.getenv("SUPABASE_KEY", "")
        # For the marketplace. This key is public; the user's own login decides what is allowed.
        self.supabase_anon_key: str = os.getenv("SUPABASE_ANON_KEY", "")
        self.frontend_url: str = os.getenv("FRONTEND_URL", "")

    @property
    def cors_origins(self) -> list[str]:
        origins = ["http://localhost:3000"]
        if self.frontend_url:
            origins.append(self.frontend_url.rstrip("/"))
        return origins


settings = Settings()
