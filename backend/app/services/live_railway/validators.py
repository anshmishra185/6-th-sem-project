from __future__ import annotations

import re
from datetime import datetime
from typing import Optional, Tuple

from app.core.exceptions import AppException
from app.core.timezone_utils import ensure_utc, parse_calendar_date, utc_now

_TRAIN_NO_RE = re.compile(r"^\d{4,5}$")
_STATION_CODE_RE = re.compile(r"^[A-Za-z]{2,6}$")


def validate_train_number(raw: str) -> str:
    value = str(raw or "").strip()
    if not _TRAIN_NO_RE.match(value):
        raise AppException(
            f"Invalid train number '{value}'. Expected a 4- or 5-digit Indian Railways train number.",
            status_code=400,
            error_code="INVALID_TRAIN_NUMBER",
        )
    return value


def validate_station_code(raw: str) -> str:
    value = str(raw or "").strip().upper()
    if not _STATION_CODE_RE.match(value):
        raise AppException(
            f"Invalid station code '{value}'. Expected 2 to 6 letters (e.g., NDLS, CSMT, HWH).",
            status_code=400,
            error_code="INVALID_STATION_CODE",
        )
    return value


def validate_journey_date(raw: Optional[str]) -> Optional[str]:
    parsed = parse_calendar_date(raw, field_name="journey_date")
    return parsed.isoformat() if parsed else None


def sanitize_delay_minutes(value: object) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None
    # Guard against corrupt provider values (e.g., -5000 or 100000 minutes)
    if num < -120.0 or num > 4320.0:
        return None
    return round(num, 2)


def compute_freshness(
    retrieved_at: Optional[datetime | str],
    ttl_seconds: int,
    stale_after_seconds: int,
    from_cache: bool = False,
) -> Tuple[str, Optional[int]]:
    dt = ensure_utc(retrieved_at)
    if dt is None:
        return "unavailable", None
    age = max(0, int((utc_now() - dt).total_seconds()))
    if age <= ttl_seconds:
        return ("cached_fresh" if from_cache else "fresh"), age
    if age <= stale_after_seconds:
        return "stale", age
    return "expired", age


def redact_secret(text: str, secret: str) -> str:
    if not secret:
        return text
    return text.replace(secret, "[REDACTED]")
