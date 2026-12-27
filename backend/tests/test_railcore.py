from __future__ import annotations

from unittest.mock import MagicMock, patch

import httpx

from app.core.config import Settings
from app.services.live_railway.providers import RailCoreProvider, build_railway_provider


def _rc(key: str = "rc_test_dummy_key") -> RailCoreProvider:
    return RailCoreProvider(
        Settings(
            railway_provider="railcore",
            railcore_key=key,
            railcore_api_base_url="https://ir.railcore.tech/v1",
        )
    )


def _mock_response(status: int, json_body: dict, headers: dict | None = None) -> MagicMock:
    r = MagicMock()
    r.status_code = status
    r.json.return_value = json_body
    r.headers = httpx.Headers(headers or {})
    return r


def test_railcore_missing_key_is_not_configured():
    prov = build_railway_provider(Settings(railway_provider="railcore", railcore_key=""))
    info = prov.status_info()
    assert info.status == "NOT_CONFIGURED"
    assert info.connected is False
    assert "RAILCORE_KEY" in info.missing_env_vars


def test_railcore_auth_header_and_check_connection():
    prov = _rc()
    assert prov.status_info().status == "DISCONNECTED"

    resp = _mock_response(
        200,
        {"success": True, "data": {"train_number": "12951", "stations": []}},
        {
            "X-RailCore-Request-ID": "req_verify_001",
            "X-RailCore-Credits-Remaining": "499",
            "X-RailCore-RateLimit-Limit": "60",
            "X-RailCore-RateLimit-Remaining": "59",
            "X-RailCore-RateLimit-Day-Remaining": "99",
        },
    )
    mock_client = MagicMock()
    mock_client.__enter__.return_value.get.return_value = resp
    with patch("app.services.live_railway.providers.httpx.Client", return_value=mock_client):
        info = prov.check_connection()

    assert info.status == "CONNECTED"
    assert info.connected is True
    assert info.last_request_id == "req_verify_001"
    assert info.credits_remaining == 499
    assert info.rate_limit_remaining == 59
    sent_headers = mock_client.__enter__.return_value.get.call_args.kwargs["headers"]
    assert sent_headers["X-RailCore-Key"] == "rc_test_dummy_key"


def test_railcore_live_status_and_schedule_mapping():
    prov = _rc()
    live_resp = _mock_response(
        200,
        {
            "success": True,
            "data": {
                "train_number": "12951",
                "train_name": "Tejas Rajdhani Express",
                "journey_date": "2026-12-27",
                "status": "RUNNING",
                "status_text": "Running 18 minutes late",
                "delay_minutes": 18,
                "current_station_code": "RTM",
                "current_station_name": "Ratlam Junction",
                "next_station_name": "Kota Junction",
                "freshness": {"state": "fresh", "age_seconds": 45},
                "stations": [
                    {"station_code": "MMCT", "scheduled_departure": "17:00", "actual_departure": "17:05"},
                    {"station_code": "NDLS", "scheduled_arrival": "08:32", "eta": "08:50"},
                ],
            },
            "meta": {"request_id": "req_live_12951"},
        },
        {"X-RailCore-Request-ID": "req_live_12951", "X-RailCore-Credits-Remaining": "498"},
    )
    sched_resp = _mock_response(
        200,
        {
            "success": True,
            "data": {
                "train_number": "12951",
                "train_name": "Tejas Rajdhani Express",
                "source_station_name": "Mumbai Central",
                "destination_station_name": "New Delhi",
                "stations": [
                    {"station_code": "MMCT", "station_name": "Mumbai Central", "arrival_time": None, "departure_time": "17:00:00", "day_count": 1, "distance_km": 0},
                    {"station_code": "NDLS", "station_name": "New Delhi", "arrival_time": "08:32:00", "departure_time": None, "day_count": 2, "distance_km": 1388},
                ],
            },
        },
        {"X-RailCore-Request-ID": "req_sched_12951", "X-RailCore-Credits-Remaining": "497"},
    )
    c1 = MagicMock()
    c1.__enter__.return_value.get.return_value = live_resp
    with patch("app.services.live_railway.providers.httpx.Client", return_value=c1):
        st = prov.get_running_status("12951", journey_date="2026-12-27")
    assert st is not None
    assert st.train_number == "12951"
    assert st.reported_delay_minutes == 18.0
    assert st.request_id == "req_live_12951"
    assert st.credits_remaining == 498
    assert st.age_seconds == 45

    c2 = MagicMock()
    c2.__enter__.return_value.get.return_value = sched_resp
    with patch("app.services.live_railway.providers.httpx.Client", return_value=c2):
        sc = prov.get_schedule("12951")
    assert sc is not None
    assert len(sc.stops) == 2
    assert sc.stops[0].station_code == "MMCT"
    assert sc.stops[1].distance_km == 1388.0


def test_railcore_error_handling_401_402_429_404_timeout():
    prov = _rc()

    # 401 INVALID_API_KEY
    c401 = MagicMock()
    c401.__enter__.return_value.get.return_value = _mock_response(
        401, {"error": {"code": "INVALID_API_KEY", "message": "Invalid key"}}, {"X-RailCore-Request-ID": "req_401"}
    )
    with patch("app.services.live_railway.providers.httpx.Client", return_value=c401):
        info = prov.check_connection()
    assert info.status == "AUTHENTICATION_FAILED"
    assert info.last_request_id == "req_401"

    # 402 CREDITS_EXHAUSTED
    c402 = MagicMock()
    c402.__enter__.return_value.get.return_value = _mock_response(
        402, {"error": {"code": "CREDITS_EXHAUSTED", "message": "Out of credits"}}
    )
    with patch("app.services.live_railway.providers.httpx.Client", return_value=c402):
        info = prov.check_connection()
    assert info.status == "RATE_LIMITED"

    # 429 RATE_LIMITED
    c429 = MagicMock()
    c429.__enter__.return_value.get.return_value = _mock_response(
        429, {"error": {"code": "RATE_LIMITED", "message": "Slow down"}}, {"Retry-After": "30"}
    )
    with patch("app.services.live_railway.providers.httpx.Client", return_value=c429):
        info = prov.check_connection()
    assert info.status == "RATE_LIMITED"

    # 404 NOT_FOUND returns None cleanly
    c404 = MagicMock()
    c404.__enter__.return_value.get.return_value = _mock_response(404, {"error": {"code": "NOT_FOUND"}})
    with patch("app.services.live_railway.providers.httpx.Client", return_value=c404):
        assert prov.get_running_status("99999", "2026-12-27") is None

    # Timeout -> CONNECTION_FAILED
    cto = MagicMock()
    cto.__enter__.return_value.get.side_effect = httpx.TimeoutException("timeout")
    with patch("app.services.live_railway.providers.httpx.Client", return_value=cto):
        info = prov.check_connection()
    assert info.status == "CONNECTION_FAILED"
