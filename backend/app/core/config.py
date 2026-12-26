from __future__ import annotations

import os
from pathlib import Path
from typing import List

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BASE_DIR.parent

load_dotenv(ROOT_DIR / ".env")
load_dotenv(BASE_DIR / ".env")


class Settings:
    APP_NAME: str = "CoverTrace AI"
    APP_VERSION: str = os.getenv("APP_VERSION", "1.0.0")
    APP_ENV: str = os.getenv("APP_ENV", "development")

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    SUPABASE_PUBLISHABLE_KEY: str = os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()
    SUPABASE_SECRET_KEY: str = os.getenv("SUPABASE_SECRET_KEY", "").strip()

    AUTH_REQUIRE_AAL2: bool = os.getenv("AUTH_REQUIRE_AAL2", "true").lower() == "true"
    AUTH_REQUIRE_EMAIL_VERIFIED: bool = os.getenv("AUTH_REQUIRE_EMAIL_VERIFIED", "true").lower() == "true"

    REDIS_URL: str = os.getenv("REDIS_URL", "").strip()

    GEMINI_USER_RPM_LIMIT: int = int(os.getenv("GEMINI_USER_RPM_LIMIT", "20"))
    GEMINI_USER_RPD_LIMIT: int = int(os.getenv("GEMINI_USER_RPD_LIMIT", "150"))
    GEMINI_GUEST_RPM_LIMIT: int = int(os.getenv("GEMINI_GUEST_RPM_LIMIT", "15"))
    GEMINI_GUEST_RPD_LIMIT: int = int(os.getenv("GEMINI_GUEST_RPD_LIMIT", "60"))
    GEMINI_DEMO_RPM_LIMIT: int = int(os.getenv("GEMINI_DEMO_RPM_LIMIT", "20"))
    GEMINI_MAX_CONCURRENT_PER_USER: int = int(os.getenv("GEMINI_MAX_CONCURRENT_PER_USER", "2"))
    GEMINI_MAX_CONCURRENT_PER_CASE: int = int(os.getenv("GEMINI_MAX_CONCURRENT_PER_CASE", "1"))
    GEMINI_MAX_CONCURRENT_GLOBAL: int = int(os.getenv("GEMINI_MAX_CONCURRENT_GLOBAL", "3"))
    GEMINI_MAX_TOOL_CALLS_PER_AUDIT: int = int(os.getenv("GEMINI_MAX_TOOL_CALLS_PER_AUDIT", "10"))
    GEMINI_GLOBAL_RPM_LIMIT: int = int(os.getenv("GEMINI_GLOBAL_RPM_LIMIT", "60"))
    GEMINI_GLOBAL_RPD_LIMIT: int = int(os.getenv("GEMINI_GLOBAL_RPD_LIMIT", "500"))
    GEMINI_USER_DAILY_TOKEN_BUDGET: int = int(os.getenv("GEMINI_USER_DAILY_TOKEN_BUDGET", "100000"))

    CORS_ORIGINS: List[str] = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000",
        ).split(",")
        if o.strip()
    ]

    MAX_UPLOAD_MB: int = int(os.getenv("MAX_UPLOAD_MB", "20"))
    MAX_UPLOAD_BYTES: int = MAX_UPLOAD_MB * 1024 * 1024
    MAX_PDF_PAGES: int = int(os.getenv("MAX_PDF_PAGES", "60"))
    MAX_TOOL_CALLS: int = int(os.getenv("MAX_TOOL_CALLS", "10"))
    AGENT_TIMEOUT_SECONDS: int = int(os.getenv("AGENT_TIMEOUT_SECONDS", "180"))
    MAX_MODEL_RETRIES: int = int(os.getenv("MAX_MODEL_RETRIES", "2"))

    DATA_DIR: Path = Path(os.getenv("DATA_DIR", str(BASE_DIR / "data")))
    UPLOAD_DIR: Path = DATA_DIR / "uploads"
    CASES_FILE: Path = DATA_DIR / "cases_store.json"
    SAMPLE_DATA_DIR: Path = ROOT_DIR / "sample_data"
    SAMPLE_PDFS_DIR: Path = SAMPLE_DATA_DIR / "pdfs"

    @property
    def has_gemini_key(self) -> bool:
        return bool(self.GEMINI_API_KEY and self.GEMINI_API_KEY != "your_gemini_api_key_here")


settings = Settings()
settings.DATA_DIR.mkdir(parents=True, exist_ok=True)
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
