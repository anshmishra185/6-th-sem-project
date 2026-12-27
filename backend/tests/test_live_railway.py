from __future__ import annotations

from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

import httpx
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import app
from app.services.live_railway.providers import RapidApiIrctcProvider, build_railway_provider
from app.services.live_railway.validators import (
    compute_freshness,
    redact_secret,
    sanitize_delay_minutes,
    validate_station_code,
    validate_train_number,
)

client = TestClient(app)


def test_live_health_and_providers_honest_not_configured():
    res = client.get("/api/live/health")
    assert res.status_code == 200
    body = res.json()
    assert body["railway_connected"] is False
    assert body["railway_status"] == "NOT_CONFIGURED"
    assert body["railway_missing_env_vars"]
    assert body["weather_provider"] == "open_meteo"
    assert body["weather_connected"] is True

    pres = client.get("/api/live/providers/status")
    assert pres.status_code == 200
    pdata = pres.json()
    assert pdata["railway_connected"] is False
    assert pdata["railway_status"] == "NOT_CONFIGURED"
    assert pdata["railway_configuration_hint"]
    keys = {p["source_key"] for p in pdata["providers"]}
    assert ("railcore" in keys) or ("railway_unconfigured" in keys)
    assert "weather_open_meteo" in keys
    assert "ntes_official" in keys
    assert "data_gov_in" in keys

    vres = client.post("/api/live/providers/verify")
    assert vres.status_code == 200
    assert vres.json()["railway_status"] == "NOT_CONFIGURED"


def test_provider_all_five_states():
    # 1. NOT_CONFIGURED (missing host)
    s_partial = Settings(railway_provider="rapidapi_irctc", railway_api_key="dummy-key", railway_api_host="")
    p_partial = build_railway_provider(s_partial)
    assert p_partial.status_info().status == "NOT_CONFIGURED"
    assert "RAILWAY_API_HOST" in p_partial.missing_env_vars()

    # Unknown provider name -> NOT_CONFIGURED
    s_unk = Settings(railway_provider="mystery_api")
    p_unk = build_railway_provider(s_unk)
    assert p_unk.status_info().status == "NOT_CONFIGURED"

    # Configured provider (unverified) -> DISCONNECTED until check_connection succeeds
    s_full = Settings(
        railway_provider="rapidapi_irctc",
        railway_api_key="dummy-key",
        railway_api_host="irctc1.p.rapidapi.com",
    )
    prov = RapidApiIrctcProvider(s_full)
    assert prov.status_info().status == "DISCONNECTED"
    assert prov.status_info().connected is False

    # 2. CONNECTED (mocked HTTP 200)
    ok_resp = MagicMock(status_code=200)
    ok_resp.json.return_value = {"data": []}
    ok_client = MagicMock()
    ok_client.__enter__.return_value.get.return_value = ok_resp
    with patch("app.services.live_railway.providers.httpx.Client", return_value=ok_client):
        info = prov.check_connection()
    assert info.status == "CONNECTED"
    assert info.connected is True

    # 3. AUTHENTICATION_FAILED (mocked HTTP 401)
    auth_resp = MagicMock(status_code=401)
    auth_client = MagicMock()
    auth_client.__enter__.return_value.get.return_value = auth_resp
    with patch("app.services.live_railway.providers.httpx.Client", return_value=auth_client):
        info = prov.check_connection()
    assert info.status == "AUTHENTICATION_FAILED"
    assert info.connected is False

    # 4. RATE_LIMITED (mocked HTTP 429)
    rl_resp = MagicMock(status_code=429)
    rl_client = MagicMock()
    rl_client.__enter__.return_value.get.return_value = rl_resp
    with patch("app.services.live_railway.providers.httpx.Client", return_value=rl_client):
        info = prov.check_connection()
    assert info.status == "RATE_LIMITED"
    assert info.connected is False

    # 5. DISCONNECTED (mocked timeout)
    timeout_client = MagicMock()
    timeout_client.__enter__.return_value.get.side_effect = httpx.TimeoutException("timed out")
    with patch("app.services.live_railway.providers.httpx.Client", return_value=timeout_client):
        info = prov.check_connection()
    assert info.status == "DISCONNECTED"
    assert info.connected is False


def test_live_train_endpoints_return_honest_structured_errors_when_unconfigured():
    sr = client.get("/api/live/trains/search", params={"q": "12951"})
    assert sr.status_code == 200
    sbody = sr.json()
    assert sbody["connected"] is False
    assert sbody["provider_status"] == "NOT_CONFIGURED"
    assert sbody["error_code"] == "RAILWAY_PROVIDER_NOT_CONFIGURED"
    assert sbody["is_live"] is False
    assert sbody["results"] == []

    st = client.get("/api/live/trains/12951/status")
    assert st.status_code == 200
    stbody = st.json()
    assert stbody["available"] is False
    assert stbody["provider_status"] == "NOT_CONFIGURED"
    assert stbody["error_code"] == "RAILWAY_PROVIDER_NOT_CONFIGURED"
    assert stbody["status"] is None

    sc = client.get("/api/live/trains/12951/schedule")
    assert sc.status_code == 200
    scbody = sc.json()
    assert scbody["available"] is False
    assert scbody["provider_status"] == "NOT_CONFIGURED"
    assert scbody["error_code"] == "RAILWAY_PROVIDER_NOT_CONFIGURED"


def test_validators_and_staleness_logic():
    assert validate_train_number("12951") == "12951"
    assert validate_station_code("ndls") == "NDLS"
    assert sanitize_delay_minutes("45.5") == 45.5
    assert sanitize_delay_minutes(99999) is None
    assert redact_secret("bad key=abc123", "abc123") == "bad key=[REDACTED]"

    now = datetime.now(timezone.utc)
    fresh_label, age = compute_freshness(now - timedelta(seconds=30), 300, 900, from_cache=True)
    assert fresh_label == "cached_fresh"
    assert age is not None and age >= 25

    stale_label, _ = compute_freshness(now - timedelta(seconds=500), 300, 900, from_cache=True)
    assert stale_label == "stale"

    exp_label, _ = compute_freshness(now - timedelta(seconds=1200), 300, 900, from_cache=True)
    assert exp_label == "expired"

    bad = client.get("/api/live/trains/ABC/status")
    assert bad.status_code == 400


def test_weather_open_meteo_mocked_and_unsupported_station():
    unsup = client.get("/api/live/weather", params={"station": "ZZZZ"})
    assert unsup.status_code == 200
    ubody = unsup.json()
    assert ubody["available"] is False
    assert ubody["latitude"] is None

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.raise_for_status = MagicMock()
    mock_resp.json.return_value = {
        "current": {
            "time": "2026-12-26T16:30",
            "temperature_2m": 18.4,
            "apparent_temperature": 17.1,
            "relative_humidity_2m": 62,
            "precipitation": 0.0,
            "wind_speed_10m": 8.2,
            "weather_code": 2,
            "is_day": 0,
        }
    }
    mock_client = MagicMock()
    mock_client.__enter__.return_value.get.return_value = mock_resp

    with patch("app.services.live_railway.weather_service.httpx.Client", return_value=mock_client):
        res = client.get("/api/live/weather", params={"station": "NDLS", "refresh": True})
    assert res.status_code == 200
    w = res.json()
    assert w["available"] is True
    assert w["provider"] == "open_meteo"
    assert w["station_code"] == "NDLS"
    assert w["temperature_c"] == 18.4
    assert w["condition_label"] == "Partly cloudy"


def test_live_ml_compatibility_refuses_incomplete_features():
    comp = client.post(
        "/api/live/predict/compatibility",
        json={
            "live_context": {"train_number": "12951", "temperature_c": 22.0, "wind_speed_kmh": 10.0},
            "user_supplied_features": {},
        },
    )
    assert comp.status_code == 200
    cb = comp.json()
    assert cb["compatible"] is False
    assert cb["required_feature_count"] == 40
    assert cb["present_feature_count"] == 1
    assert cb["missing_feature_count"] == 39
    assert "temperature_c" in cb["non_model_weather_fields_ignored"]

    clf = client.post(
        "/api/live/predict/classification",
        json={"model": "catboost", "live_context": {"train_number": "12951"}},
    )
    assert clf.status_code == 422
    assert clf.json()["error_code"] == "MISSING_MODEL_FEATURES"

    reg = client.post(
        "/api/live/predict/regression",
        json={"model": "catboost", "live_context": {"train_number": "12951"}},
    )
    assert reg.status_code == 422
    assert reg.json()["error_code"] == "MISSING_MODEL_FEATURES"


def test_live_freshness_and_pdf_report_export():
    fr = client.get("/api/live/data/freshness")
    assert fr.status_code == 200
    assert "railway_status_cache" in fr.json()
    assert "weather_cache" in fr.json()

    pdf_res = client.post("/api/live/report/generate")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")
    assert len(pdf_res.content) > 2000
