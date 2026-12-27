from __future__ import annotations

import re
from datetime import date, datetime, timedelta, timezone, tzinfo
from typing import Optional, Tuple

from app.core.exceptions import AppException

# Use IANA Asia/Kolkata when tzdata is installed; fall back to exact IST fixed offset (+05:30).
# India does not observe Daylight Saving Time, so UTC+05:30 is exact for all modern timestamps.
try:
    from zoneinfo import ZoneInfo

    IST_TZ: tzinfo = ZoneInfo("Asia/Kolkata")
except Exception:
    IST_TZ = timezone(timedelta(hours=5, minutes=30), name="IST")

IST_TIMEZONE_NAME = "Asia/Kolkata"
UTC_TZ = timezone.utc

_ISO_DATE_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
_DMY_DATE_RE = re.compile(r"^(\d{2})-(\d{2})-(\d{4})$")


def utc_now() -> datetime:
    """Return current timezone-aware UTC datetime."""
    return datetime.now(UTC_TZ)


def ensure_utc(dt: Optional[datetime | str]) -> Optional[datetime]:
    """
    Normalize a datetime or ISO string into a timezone-aware UTC datetime.
    Naive datetimes (e.g., returned by SQLite for DateTime(timezone=True) columns)
    are treated explicitly as UTC to prevent the 5h30m IST drift bug.
    """
    if dt is None:
        return None
    if isinstance(dt, str):
        raw = dt.strip()
        if not raw:
            return None
        normalized = raw.replace(" ", "T")
        if normalized.endswith("Z"):
            normalized = normalized[:-1] + "+00:00"
        parsed = datetime.fromisoformat(normalized)
        dt = parsed
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC_TZ)
    return dt.astimezone(UTC_TZ)


def to_utc_iso(dt: Optional[datetime | str]) -> Optional[str]:
    """Serialize any timestamp to timezone-aware UTC ISO-8601 (with +00:00)."""
    utc_dt = ensure_utc(dt)
    return utc_dt.isoformat() if utc_dt is not None else None


def to_ist(dt: Optional[datetime | str]) -> Optional[datetime]:
    """Convert any timestamp (UTC-aware or naive-UTC from SQLite) to Asia/Kolkata."""
    utc_dt = ensure_utc(dt)
    return utc_dt.astimezone(IST_TZ) if utc_dt is not None else None


def format_ist_date(dt: Optional[datetime | str]) -> Optional[str]:
    """Format timestamp as DD-MM-YYYY in Asia/Kolkata."""
    ist_dt = to_ist(dt)
    return ist_dt.strftime("%d-%m-%Y") if ist_dt is not None else None


def format_ist_time(dt: Optional[datetime | str]) -> Optional[str]:
    """Format timestamp as 24-hour HH:MM in Asia/Kolkata."""
    ist_dt = to_ist(dt)
    return ist_dt.strftime("%H:%M") if ist_dt is not None else None


def format_ist_datetime(dt: Optional[datetime | str]) -> Optional[str]:
    """Format timestamp as DD-MM-YYYY HH:MM (24-hour) in Asia/Kolkata."""
    ist_dt = to_ist(dt)
    return ist_dt.strftime("%d-%m-%Y %H:%M") if ist_dt is not None else None


def parse_calendar_date(raw: Optional[str], field_name: str = "date") -> Optional[date]:
    """
    Strictly parse YYYY-MM-DD or DD-MM-YYYY into a Python date.
    Rejects impossible calendar dates (e.g., 2025-02-29, 2026-02-30, 31-04-2026) with HTTP 400.
    """
    if raw is None:
        return None
    text = str(raw).strip()
    if not text:
        return None

    m_iso = _ISO_DATE_RE.match(text)
    if m_iso:
        y, mo, d = int(m_iso.group(1)), int(m_iso.group(2)), int(m_iso.group(3))
    else:
        m_dmy = _DMY_DATE_RE.match(text)
        if m_dmy:
            d, mo, y = int(m_dmy.group(1)), int(m_dmy.group(2)), int(m_dmy.group(3))
        else:
            raise AppException(
                f"Invalid {field_name} '{text}'. Expected DD-MM-YYYY or YYYY-MM-DD.",
                status_code=400,
                error_code="INVALID_DATE_FORMAT",
            )

    try:
        return date(y, mo, d)
    except ValueError as exc:
        raise AppException(
            f"Invalid calendar {field_name} '{text}': {exc}.",
            status_code=400,
            error_code="INVALID_CALENDAR_DATE",
        ) from exc


def validate_date_range(
    start_raw: Optional[str],
    end_raw: Optional[str],
) -> Tuple[Optional[str], Optional[str]]:
    """Validate start/end date filters and return normalized ISO YYYY-MM-DD strings."""
    start_dt = parse_calendar_date(start_raw, field_name="start_date")
    end_dt = parse_calendar_date(end_raw, field_name="end_date")
    if start_dt and end_dt and start_dt > end_dt:
        raise AppException(
            f"Invalid date range: start_date ({start_dt.strftime('%d-%m-%Y')}) cannot be later than end_date ({end_dt.strftime('%d-%m-%Y')}).",
            status_code=400,
            error_code="INVALID_DATE_RANGE",
        )
    return (
        start_dt.isoformat() if start_dt else None,
        end_dt.isoformat() if end_dt else None,
    )
