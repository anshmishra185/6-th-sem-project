from __future__ import annotations

from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.exceptions import AppException
from app.core.timezone_utils import (
    ensure_utc,
    format_ist_date,
    format_ist_datetime,
    format_ist_time,
    parse_calendar_date,
    to_utc_iso,
    validate_date_range,
)
from app.main import create_app


def test_utc_to_ist_midnight_month_year_and_naive_sqlite():
    # Naive SQLite timestamp crossing midnight, month, AND year boundary:
    # 2026-12-31 20:15:00 UTC == 2027-01-01 01:45:00 IST (+05:30)
    naive_sqlite = "2026-12-31 20:15:00.123456"
    utc_dt = ensure_utc(naive_sqlite)
    assert utc_dt is not None and utc_dt.tzinfo == timezone.utc
    assert to_utc_iso(naive_sqlite).endswith("+00:00")
    assert format_ist_date(naive_sqlite) == "01-01-2027"
    assert format_ist_time(naive_sqlite) == "01:45"
    assert format_ist_datetime(naive_sqlite) == "01-01-2027 01:45"

    # Explicit Z timestamp on leap day
    leap_utc = "2024-02-28T20:00:00Z"
    assert format_ist_datetime(leap_utc) == "29-02-2024 01:30"


def test_calendar_date_and_leap_year_validation():
    assert parse_calendar_date("2024-02-29").isoformat() == "2024-02-29"
    assert parse_calendar_date("29-02-2024").isoformat() == "2024-02-29"
    assert parse_calendar_date("25-12-2026").isoformat() == "2026-12-25"

    for bad in ("2025-02-29", "2026-02-30", "31-04-2026", "2026-13-01", "not-a-date"):
        with pytest.raises(AppException) as exc:
            parse_calendar_date(bad)
        assert exc.value.status_code == 400

    # Date range validation
    assert validate_date_range("01-01-2024", "31-12-2024") == ("2024-01-01", "2024-12-31")
    with pytest.raises(AppException) as exc:
        validate_date_range("2024-12-31", "2024-01-01")
    assert exc.value.status_code == 400
    assert exc.value.error_code == "INVALID_DATE_RANGE"


def test_api_analytics_date_filters_and_prediction_timestamps():
    app = create_app()
    with TestClient(app) as tc:
        # Unfiltered analytics exposes real min/max date_range
        base = tc.get("/api/analytics")
        assert base.status_code == 200
        base_summary = base.json()["summary"]
        assert base_summary["date_range"]["min_date"] is not None
        assert base_summary["date_range"]["max_date"] is not None
        total_rows = base_summary["total_historical_journeys"]

        # Valid subset filter reduces record count and accepts DD-MM-YYYY
        filtered = tc.get("/api/analytics", params={"start_date": "01-01-2024", "end_date": "31-03-2024"})
        assert filtered.status_code == 200
        f_summary = filtered.json()["summary"]
        assert 0 < f_summary["total_historical_journeys"] < total_rows
        assert f_summary["applied_filter"] == {"start_date": "2024-01-01", "end_date": "2024-03-31"}

        # Valid empty future range returns 0 records cleanly
        empty = tc.get("/api/analytics", params={"start_date": "2030-01-01", "end_date": "2030-01-31"})
        assert empty.status_code == 200
        assert empty.json()["summary"]["total_historical_journeys"] == 0

        # Invalid range & invalid calendar date return HTTP 400
        assert tc.get("/api/analytics", params={"start_date": "2024-12-01", "end_date": "2024-01-01"}).status_code == 400
        assert tc.get("/api/analytics", params={"start_date": "2025-02-29"}).status_code == 400

        # Prediction with invalid non-leap date returns HTTP 400
        bad_pred = tc.post(
            "/api/predict/classification",
            json={"departure_date": "2025-02-29", "train_number": "12952", "departure_hour": 16},
        )
        assert bad_pred.status_code == 400

        # Valid prediction returns UTC-aware timestamp + exact IST display timestamp
        ok_pred = tc.post(
            "/api/predict/multi-model",
            json={"model": "best", "departure_date": "2024-02-29", "train_number": "12952", "departure_hour": 16},
        )
        assert ok_pred.status_code == 200
        body = ok_pred.json()
        assert body["timestamp"].endswith("+00:00")
        assert body["timezone"] == "Asia/Kolkata"
        assert format_ist_datetime(body["timestamp"]) == body["timestamp_ist"]

        # GET /api/predictions never returns naive timestamps
        hist = tc.get("/api/predictions")
        assert hist.status_code == 200
        rows = hist.json()
        assert len(rows) > 0
        sample = rows[0]
        assert sample["created_at"].endswith("+00:00")
        assert format_ist_datetime(sample["created_at"]) == sample["created_at_ist"]
        assert sample["timezone"] == "Asia/Kolkata"
        # Verify UTC datetime parses cleanly
        assert datetime.fromisoformat(sample["created_at"]).tzinfo is not None
