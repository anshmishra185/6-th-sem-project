from __future__ import annotations

import os
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import List


def _load_dotenv_file(env_path: Path) -> None:
    """Lightweight .env loader (no external dependency required)."""
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_BACKEND_ROOT = Path(__file__).resolve().parents[2]
_load_dotenv_file(_BACKEND_ROOT / ".env")


@dataclass(frozen=True)
class Settings:
    app_name: str = os.getenv("APP_NAME", "RailAI 2.0 Backend API")
    app_version: str = os.getenv("APP_VERSION", "2.0.0")
    environment: str = os.getenv("ENVIRONMENT", "development")
    api_prefix: str = os.getenv("API_PREFIX", "/api").rstrip("/")
    log_level: str = os.getenv("LOG_LEVEL", "INFO").upper()

    database_url: str = os.getenv(
        "DATABASE_URL", f"sqlite:///{(_BACKEND_ROOT / 'railai_dev.db').as_posix()}"
    )

    dataset_dir: Path = Path(
        os.getenv("DATASET_DIR", str(_BACKEND_ROOT / "dataset"))
    )
    fallback_dictionary_path: Path = _BACKEND_ROOT / "dataset" / "ir_data_dictionary.csv"

    max_analytics_rows: int = int(os.getenv("MAX_ANALYTICS_ROWS", "100000"))

    cors_origins: List[str] = field(
        default_factory=lambda: [
            origin.strip()
            for origin in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
            ).split(",")
            if origin.strip()
        ]
    )

    # Phase 5: Live Railway & Weather Data Integration (credentials strictly via env)
    railway_provider: str = os.getenv("RAILWAY_PROVIDER", "none").strip().lower()
    railway_api_key: str = os.getenv("RAILWAY_API_KEY", "").strip()
    railway_api_host: str = os.getenv("RAILWAY_API_HOST", "").strip()
    railway_api_base_url: str = os.getenv("RAILWAY_API_BASE_URL", "").strip().rstrip("/")
    railcore_key: str = os.getenv("RAILCORE_KEY", "").strip()
    railcore_api_base_url: str = (
        os.getenv("RAILCORE_API_BASE_URL", "https://ir.railcore.tech/v1").strip().rstrip("/")
    )
    request_timeout_seconds: float = float(os.getenv("REQUEST_TIMEOUT_SECONDS", "12"))
    live_cache_ttl_seconds: int = int(os.getenv("LIVE_CACHE_TTL_SECONDS", "300"))
    live_stale_after_seconds: int = int(os.getenv("LIVE_STALE_AFTER_SECONDS", "900"))
    weather_provider: str = os.getenv("WEATHER_PROVIDER", "open_meteo").strip().lower()
    openweather_api_key: str = os.getenv("OPENWEATHER_API_KEY", "").strip()
    weather_cache_ttl_seconds: int = int(os.getenv("WEATHER_CACHE_TTL_SECONDS", "600"))

    @property
    def train_csv_path(self) -> Path:
        return self.dataset_dir / "ir_train.csv"

    @property
    def test_csv_path(self) -> Path:
        return self.dataset_dir / "ir_test.csv"

    @property
    def data_dictionary_path(self) -> Path:
        candidate = self.dataset_dir / "ir_data_dictionary.csv"
        if candidate.is_file():
            return candidate
        return self.fallback_dictionary_path

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
