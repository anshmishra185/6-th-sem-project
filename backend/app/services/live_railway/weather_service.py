from __future__ import annotations

from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.logging import logger
from app.core.timezone_utils import ensure_utc, format_ist_datetime, to_utc_iso, utc_now
from app.database.models import RailwayDataSource, WeatherObservation
from app.services.live_railway.schemas import ProviderStatusInfo, StationWeatherPayload
from app.services.live_railway.validators import compute_freshness, redact_secret

# Verified geographic coordinates for major Indian Railways junction stations
MAJOR_STATIONS: Dict[str, Dict[str, Any]] = {
    "NDLS": {"name": "New Delhi", "lat": 28.6429, "lon": 77.2191, "zone": "NR"},
    "MMCT": {"name": "Mumbai Central", "lat": 18.9690, "lon": 72.8194, "zone": "WR"},
    "CSMT": {"name": "Chhatrapati Shivaji Maharaj Terminus", "lat": 18.9398, "lon": 72.8355, "zone": "CR"},
    "HWH": {"name": "Howrah Junction", "lat": 22.5839, "lon": 88.3426, "zone": "ER"},
    "CNB": {"name": "Kanpur Central", "lat": 26.4539, "lon": 80.3512, "zone": "NCR"},
    "PNBE": {"name": "Patna Junction", "lat": 25.6032, "lon": 85.1376, "zone": "ECR"},
    "MAS": {"name": "MGR Chennai Central", "lat": 13.0827, "lon": 80.2750, "zone": "SR"},
    "SBC": {"name": "KSR Bengaluru City", "lat": 12.9781, "lon": 77.5696, "zone": "SWR"},
    "SC": {"name": "Secunderabad Junction", "lat": 17.4344, "lon": 78.5013, "zone": "SCR"},
    "ADI": {"name": "Ahmedabad Junction", "lat": 23.0268, "lon": 72.6009, "zone": "WR"},
    "JP": {"name": "Jaipur Junction", "lat": 26.9196, "lon": 75.7878, "zone": "NWR"},
    "LKO": {"name": "Lucknow Charbagh", "lat": 26.8318, "lon": 80.9191, "zone": "NR"},
    "BPL": {"name": "Bhopal Junction", "lat": 23.2673, "lon": 77.4126, "zone": "WCR"},
    "NGP": {"name": "Nagpur Junction", "lat": 21.1520, "lon": 79.0889, "zone": "CR"},
    "PUNE": {"name": "Pune Junction", "lat": 18.5289, "lon": 73.8744, "zone": "CR"},
    "GHY": {"name": "Guwahati", "lat": 26.1819, "lon": 91.7510, "zone": "NFR"},
}

# WMO weather interpretation codes returned by Open-Meteo
WMO_LABELS: Dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail",
}


class LiveWeatherService:
    """Real live station weather integration via keyless Open-Meteo (default) or OpenWeatherMap."""

    OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
    OPENWEATHER_URL = "https://api.openweathermap.org/data/2.5/weather"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @staticmethod
    def list_supported_stations() -> List[Dict[str, object]]:
        return [
            {
                "station_code": code,
                "station_name": meta["name"],
                "zone": meta["zone"],
                "latitude": meta["lat"],
                "longitude": meta["lon"],
            }
            for code, meta in MAJOR_STATIONS.items()
        ]

    def provider_status(self, db: Optional[Session] = None) -> ProviderStatusInfo:
        provider = self.settings.weather_provider
        now = utc_now()
        last_success_iso = None
        last_success_ist = None
        last_error = None
        if db is not None:
            row = db.execute(
                select(RailwayDataSource).where(RailwayDataSource.source_key == f"weather_{provider}")
            ).scalar_one_or_none()
            if row:
                last_success_iso = to_utc_iso(row.last_success_at)
                last_success_ist = format_ist_datetime(row.last_success_at)
                last_error = row.last_error

        if provider == "none":
            return ProviderStatusInfo(
                source_key="weather_none",
                display_name="Live Weather Service (Disabled)",
                source_type="weather",
                is_configured=False,
                connected=False,
                status="disabled",
                auth_required=False,
                message="Weather integration disabled via WEATHER_PROVIDER=none.",
                last_checked_at_utc=to_utc_iso(now),
                last_checked_at_ist=format_ist_datetime(now),
            )
        if provider == "openweather":
            configured = bool(self.settings.openweather_api_key)
            return ProviderStatusInfo(
                source_key="weather_openweather",
                display_name="OpenWeatherMap Current Weather",
                source_type="weather",
                is_configured=configured,
                connected=configured,
                status="connected" if configured else "not_configured",
                base_url=self.OPENWEATHER_URL,
                docs_url="https://openweathermap.org/current",
                auth_required=True,
                free_tier_note="Free tier available with API key registration.",
                rate_limit_note="60 requests/min on free plan.",
                message=(
                    "OpenWeatherMap API key configured."
                    if configured
                    else "WEATHER_PROVIDER=openweather requires OPENWEATHER_API_KEY."
                ),
                last_checked_at_utc=to_utc_iso(now),
                last_checked_at_ist=format_ist_datetime(now),
                last_success_at_utc=last_success_iso,
                last_success_at_ist=last_success_ist,
                last_error=last_error,
            )
        return ProviderStatusInfo(
            source_key="weather_open_meteo",
            display_name="Open-Meteo Weather API (Keyless Live)",
            source_type="weather",
            is_configured=True,
            connected=True,
            status="connected",
            base_url=self.OPEN_METEO_URL,
            docs_url="https://open-meteo.com/en/docs",
            auth_required=False,
            free_tier_note="Free keyless REST API for non-commercial use (CC-BY 4.0 attribution).",
            rate_limit_note="600/min, 5,000/hr, 10,000/day per IP.",
            message="Active keyless live weather connector using verified major station coordinates.",
            last_checked_at_utc=to_utc_iso(now),
            last_checked_at_ist=format_ist_datetime(now),
            last_success_at_utc=last_success_iso,
            last_success_at_ist=last_success_ist,
            last_error=last_error,
        )

    def _sync_source_state(self, db: Session, success: bool, error_msg: Optional[str] = None) -> None:
        provider = self.settings.weather_provider
        key = f"weather_{provider}"
        now = utc_now()
        row = db.execute(select(RailwayDataSource).where(RailwayDataSource.source_key == key)).scalar_one_or_none()
        if not row:
            info = self.provider_status()
            row = RailwayDataSource(
                source_key=key,
                display_name=info.display_name,
                source_type="weather",
                is_configured=info.is_configured,
                status="connected" if success else "error",
                base_url=info.base_url,
                docs_url=info.docs_url,
            )
            db.add(row)
        row.last_checked_at = now
        if success:
            row.status = "connected"
            row.last_success_at = now
            row.last_error = None
        else:
            row.status = "error"
            row.last_error = error_msg
        db.commit()

    def _from_row(self, row: WeatherObservation, from_cache: bool) -> StationWeatherPayload:
        freshness, age = compute_freshness(
            row.retrieved_at,
            ttl_seconds=self.settings.weather_cache_ttl_seconds,
            stale_after_seconds=self.settings.weather_cache_ttl_seconds * 3,
            from_cache=from_cache,
        )
        return StationWeatherPayload(
            available=True,
            station_code=row.station_code,
            station_name=row.station_name,
            latitude=row.latitude,
            longitude=row.longitude,
            temperature_c=row.temperature_c,
            apparent_temperature_c=row.apparent_temperature_c,
            relative_humidity_pct=row.relative_humidity_pct,
            precipitation_mm=row.precipitation_mm,
            wind_speed_kmh=row.wind_speed_kmh,
            visibility_m=row.visibility_m,
            weather_code=row.weather_code,
            condition_label=row.condition_label,
            is_day=row.is_day,
            provider=row.provider,
            attribution="Weather data by Open-Meteo.com (CC-BY 4.0)" if row.provider == "open_meteo" else "OpenWeatherMap",
            is_live=(freshness in ("fresh", "cached_fresh")),
            freshness_status=freshness,  # type: ignore[arg-type]
            observed_at_utc=to_utc_iso(row.observed_at),
            observed_at_ist=format_ist_datetime(row.observed_at),
            retrieved_at_utc=to_utc_iso(row.retrieved_at),
            retrieved_at_ist=format_ist_datetime(row.retrieved_at),
            age_seconds=age,
        )

    def get_station_weather(self, db: Session, station_code: str, force_refresh: bool = False) -> StationWeatherPayload:
        code = station_code.upper()
        meta = MAJOR_STATIONS.get(code)
        if not meta:
            return StationWeatherPayload(
                available=False,
                station_code=code,
                station_name=code,
                provider=self.settings.weather_provider,
                is_live=False,
                freshness_status="unavailable",
                message=(
                    f"Station '{code}' does not have verified coordinates in the local registry. "
                    "Coordinates are never fabricated. Supported: " + ", ".join(sorted(MAJOR_STATIONS.keys()))
                ),
            )

        if self.settings.weather_provider == "none":
            return StationWeatherPayload(
                available=False,
                station_code=code,
                station_name=meta["name"],
                latitude=meta["lat"],
                longitude=meta["lon"],
                provider="none",
                is_live=False,
                freshness_status="unavailable",
                message="Weather integration disabled via WEATHER_PROVIDER=none.",
            )

        cached = db.execute(
            select(WeatherObservation)
            .where(WeatherObservation.station_code == code)
            .order_by(desc(WeatherObservation.retrieved_at))
            .limit(1)
        ).scalar_one_or_none()

        if cached and not force_refresh:
            freshness, _ = compute_freshness(
                cached.retrieved_at,
                ttl_seconds=self.settings.weather_cache_ttl_seconds,
                stale_after_seconds=self.settings.weather_cache_ttl_seconds * 3,
                from_cache=True,
            )
            if freshness in ("fresh", "cached_fresh"):
                return self._from_row(cached, from_cache=True)

        # Fetch fresh live observation from configured provider
        try:
            obs = (
                self._fetch_openweather(code, meta)
                if self.settings.weather_provider == "openweather"
                else self._fetch_open_meteo(code, meta)
            )
            db.add(obs)
            db.commit()
            db.refresh(obs)
            self._sync_source_state(db, success=True)
            return self._from_row(obs, from_cache=False)
        except Exception as exc:
            safe_err = redact_secret(str(exc), self.settings.openweather_api_key)
            logger.warning("Live weather fetch failed for %s: %s", code, safe_err)
            self._sync_source_state(db, success=False, error_msg=safe_err)
            # Honest fallback: return cached row CLEARLY marked stale/expired if present
            if cached:
                payload = self._from_row(cached, from_cache=True)
                payload.is_live = False
                if payload.freshness_status in ("fresh", "cached_fresh"):
                    payload.freshness_status = "stale"
                payload.message = f"Live weather refresh failed ({safe_err}). Showing last cached observation."
                return payload
            return StationWeatherPayload(
                available=False,
                station_code=code,
                station_name=meta["name"],
                latitude=meta["lat"],
                longitude=meta["lon"],
                provider=self.settings.weather_provider,
                is_live=False,
                freshness_status="unavailable",
                message=f"Live weather unavailable: {safe_err}",
            )

    def _fetch_open_meteo(self, code: str, meta: Dict[str, Any]) -> WeatherObservation:
        params = {
            "latitude": meta["lat"],
            "longitude": meta["lon"],
            "current": "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
            "timezone": "UTC",
        }
        with httpx.Client(timeout=self.settings.request_timeout_seconds) as client:
            res = client.get(self.OPEN_METEO_URL, params=params)
        if res.status_code == 429:
            raise RuntimeError("Open-Meteo rate limit exceeded (HTTP 429).")
        res.raise_for_status()
        data = res.json()
        cur = data.get("current")
        if not isinstance(cur, dict):
            raise RuntimeError("Open-Meteo response missing 'current' weather block.")
        wmo = cur.get("weather_code")
        observed = ensure_utc(cur.get("time")) if cur.get("time") else None
        return WeatherObservation(
            station_code=code,
            station_name=meta["name"],
            latitude=meta["lat"],
            longitude=meta["lon"],
            temperature_c=cur.get("temperature_2m"),
            apparent_temperature_c=cur.get("apparent_temperature"),
            relative_humidity_pct=cur.get("relative_humidity_2m"),
            precipitation_mm=cur.get("precipitation"),
            wind_speed_kmh=cur.get("wind_speed_10m"),
            visibility_m=None,  # Not requested in current block — never fabricated
            weather_code=int(wmo) if wmo is not None else None,
            condition_label=WMO_LABELS.get(int(wmo), f"WMO code {wmo}") if wmo is not None else None,
            is_day=bool(cur["is_day"]) if cur.get("is_day") is not None else None,
            provider="open_meteo",
            observed_at=observed,
            retrieved_at=utc_now(),
        )

    def _fetch_openweather(self, code: str, meta: Dict[str, Any]) -> WeatherObservation:
        if not self.settings.openweather_api_key:
            raise RuntimeError("OPENWEATHER_API_KEY is not configured.")
        params = {
            "lat": meta["lat"],
            "lon": meta["lon"],
            "appid": self.settings.openweather_api_key,
            "units": "metric",
        }
        with httpx.Client(timeout=self.settings.request_timeout_seconds) as client:
            res = client.get(self.OPENWEATHER_URL, params=params)
        if res.status_code == 429:
            raise RuntimeError("OpenWeatherMap rate limit exceeded (HTTP 429).")
        if res.status_code in (401, 403):
            raise RuntimeError("OpenWeatherMap rejected API key (HTTP 401/403).")
        res.raise_for_status()
        data = res.json()
        main = data.get("main") or {}
        wind = data.get("wind") or {}
        rain = data.get("rain") or {}
        weather0 = (data.get("weather") or [{}])[0]
        return WeatherObservation(
            station_code=code,
            station_name=meta["name"],
            latitude=meta["lat"],
            longitude=meta["lon"],
            temperature_c=main.get("temp"),
            apparent_temperature_c=main.get("feels_like"),
            relative_humidity_pct=main.get("humidity"),
            precipitation_mm=rain.get("1h"),
            wind_speed_kmh=round(float(wind["speed"]) * 3.6, 2) if wind.get("speed") is not None else None,
            visibility_m=float(data["visibility"]) if data.get("visibility") is not None else None,
            weather_code=int(weather0["id"]) if weather0.get("id") is not None else None,
            condition_label=weather0.get("description"),
            is_day=None,
            provider="openweather",
            observed_at=utc_now(),
            retrieved_at=utc_now(),
        )
