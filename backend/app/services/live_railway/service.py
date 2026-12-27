from __future__ import annotations

from typing import Any, Dict, List, Optional

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.logging import logger
from app.core.timezone_utils import format_ist_datetime, to_utc_iso, utc_now
from app.database.models import (
    LiveStationEvent,
    LiveTrainSchedule,
    LiveTrainStatus,
    RailwayDataSource,
    WeatherObservation,
)
from app.services.live_railway.compatibility_service import LiveMLCompatibilityService
from app.services.live_railway.providers import ProviderError, build_railway_provider
from app.services.live_railway.schemas import (
    NormalisedRunningStatus,
    NormalisedSchedule,
    ProviderStatusInfo,
    ScheduleStop,
)
from app.services.live_railway.validators import (
    compute_freshness,
    validate_journey_date,
    validate_station_code,
    validate_train_number,
)
from app.services.live_railway.weather_service import LiveWeatherService, MAJOR_STATIONS


class LiveRailwayService:
    """Unified coordinator for Phase 5 live railway providers, caching, freshness, and weather."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self.provider = build_railway_provider(self.settings)
        self.weather = LiveWeatherService(self.settings)
        self.compat = LiveMLCompatibilityService()

    def _sync_railway_source(
        self,
        db: Session,
        info: ProviderStatusInfo,
        error_msg: Optional[str] = None,
        override_status: Optional[str] = None,
        succeeded: bool = False,
    ) -> RailwayDataSource:
        row = db.execute(
            select(RailwayDataSource).where(RailwayDataSource.source_key == info.source_key)
        ).scalar_one_or_none()
        now = utc_now()
        if not row:
            row = RailwayDataSource(
                source_key=info.source_key,
                display_name=info.display_name,
                source_type="railway",
                is_configured=info.is_configured,
                status=info.status,
                base_url=info.base_url,
                docs_url=info.docs_url,
            )
            db.add(row)
        row.is_configured = info.is_configured
        row.base_url = info.base_url
        if succeeded:
            row.status = "CONNECTED"
            row.last_success_at = now
            row.last_error = None
            row.last_checked_at = now
        elif override_status:
            row.status = override_status
            row.last_error = error_msg
            row.last_checked_at = now
        elif not info.is_configured:
            row.status = "NOT_CONFIGURED"
            row.last_checked_at = now
        elif row.status not in ("CONNECTED", "AUTHENTICATION_FAILED", "RATE_LIMITED", "CONNECTION_FAILED", "INVALID_RESPONSE", "PROVIDER_UNAVAILABLE", "DISCONNECTED"):
            row.status = info.status
            row.last_checked_at = now
        db.commit()
        db.refresh(row)
        return row

    def _hydrate_railway_status(self, db: Session, info: ProviderStatusInfo) -> ProviderStatusInfo:
        row = self._sync_railway_source(db, info)
        if info.is_configured and row.status in ("CONNECTED", "AUTHENTICATION_FAILED", "RATE_LIMITED", "CONNECTION_FAILED", "INVALID_RESPONSE", "PROVIDER_UNAVAILABLE", "DISCONNECTED"):
            info.status = row.status  # type: ignore[assignment]
            info.connected = (row.status == "CONNECTED")
            info.last_error = row.last_error
            info.last_success_at_utc = to_utc_iso(row.last_success_at)
            info.last_success_at_ist = format_ist_datetime(row.last_success_at)
            if row.last_error and row.status != "CONNECTED":
                info.message = row.last_error
            elif row.status == "CONNECTED":
                info.message = f"{info.display_name} authenticated and CONNECTED."
        return info

    def verify_provider_connection(self, db: Session) -> Dict[str, Any]:
        info = self.provider.check_connection()
        self._sync_railway_source(
            db,
            info,
            error_msg=info.last_error,
            override_status=info.status,
            succeeded=(info.status == "CONNECTED"),
        )
        logger.info("Railway provider verification completed: source=%s status=%s", info.source_key, info.status)
        payload = self.get_providers_status(db, verify=False)
        for idx, p in enumerate(payload["providers"]):
            if p.get("source_key") == info.source_key:
                payload["providers"][idx] = info.model_dump()
                break
        payload["railway_connected"] = info.connected
        payload["railway_status"] = info.status
        return payload

    def get_providers_status(self, db: Session, verify: bool = False) -> Dict[str, Any]:
        if verify:
            rail_info = self.provider.check_connection()
            self._sync_railway_source(
                db,
                rail_info,
                error_msg=rail_info.last_error,
                override_status=rail_info.status,
                succeeded=(rail_info.status == "CONNECTED"),
            )
        else:
            rail_info = self._hydrate_railway_status(db, self.provider.status_info())
        weather_info = self.weather.provider_status(db)

        # Include informational catalogue entry for official CRIS/NTES & data.gov.in
        catalogue = [
            rail_info.model_dump(),
            weather_info.model_dump(),
            {
                "source_key": "ntes_official",
                "display_name": "Official NTES / CRIS (Reference Only)",
                "source_type": "railway",
                "is_configured": False,
                "connected": False,
                "status": "NOT_CONFIGURED",
                "missing_env_vars": [],
                "base_url": None,
                "docs_url": "https://enquiry.indianrail.gov.in/",
                "auth_required": True,
                "free_tier_note": "No public self-serve REST API; institutional MoU required.",
                "rate_limit_note": "Automated scraping strictly prohibited.",
                "message": "Listed for transparency only. RailAI 2.0 does NOT scrape NTES.",
            },
            {
                "source_key": "data_gov_in",
                "display_name": "data.gov.in (OGD Platform India — Static)",
                "source_type": "railway",
                "is_configured": False,
                "connected": False,
                "status": "NOT_CONFIGURED",
                "missing_env_vars": [],
                "base_url": "https://data.gov.in/",
                "docs_url": "https://data.gov.in/",
                "auth_required": True,
                "free_tier_note": "Free key for static CSV/JSON snapshots (no live running status).",
                "rate_limit_note": "Portal-enforced per API key.",
                "message": "Suitable for static reference tables only, not real-time running status.",
            },
        ]
        now = utc_now()
        return {
            "railway_connected": rail_info.connected,
            "railway_status": rail_info.status,
            "railway_missing_env_vars": rail_info.missing_env_vars,
            "railway_configuration_hint": rail_info.configuration_hint,
            "weather_connected": weather_info.connected,
            "weather_status": weather_info.status,
            "providers": catalogue,
            "checked_at_utc": to_utc_iso(now),
            "checked_at_ist": format_ist_datetime(now),
        }

    def health(self, db: Session, verify: bool = False) -> Dict[str, Any]:
        status = self.get_providers_status(db, verify=verify)
        return {
            "status": "ok" if (status["railway_connected"] or status["weather_connected"]) else "DISCONNECTED",
            "railway_provider": self.provider.source_key,
            "railway_connected": status["railway_connected"],
            "railway_status": status["railway_status"],
            "railway_missing_env_vars": status["railway_missing_env_vars"],
            "weather_provider": self.settings.weather_provider,
            "weather_connected": status["weather_connected"],
            "weather_status": status["weather_status"],
            "cache_ttl_seconds": self.settings.live_cache_ttl_seconds,
            "stale_after_seconds": self.settings.live_stale_after_seconds,
            "checked_at_utc": status["checked_at_utc"],
            "checked_at_ist": status["checked_at_ist"],
        }

    def search_trains(self, db: Session, query: str, journey_date: Optional[str] = None) -> Dict[str, Any]:
        clean_q = (query or "").strip()
        if len(clean_q) < 2:
            return {
                "connected": self.provider.is_configured(),
                "provider_status": self.provider.status_info().status,
                "data_source": self.provider.source_key,
                "results": [],
                "message": "Enter at least 2 characters (train number or name).",
            }
        norm_date = validate_journey_date(journey_date)
        if not self.provider.is_configured():
            info = self.provider.status_info()
            return {
                "connected": False,
                "provider_status": "NOT_CONFIGURED",
                "error_code": "RAILWAY_PROVIDER_NOT_CONFIGURED",
                "data_source": self.provider.source_key,
                "missing_env_vars": info.missing_env_vars,
                "configuration_hint": info.configuration_hint,
                "is_live": False,
                "results": [],
                "message": info.message,
            }
        try:
            items = self.provider.search_trains(clean_q, journey_date=norm_date)
            self._sync_railway_source(db, self.provider.status_info(), succeeded=True)
            return {
                "connected": True,
                "provider_status": "CONNECTED",
                "data_source": self.provider.source_key,
                "is_live": True,
                "results": [it.model_dump() for it in items],
                "count": len(items),
            }
        except ProviderError as exc:
            self._sync_railway_source(db, self.provider.status_info(), error_msg=str(exc), override_status=exc.status_code)
            return {
                "connected": False,
                "provider_status": exc.status_code,
                "error_code": exc.error_code,
                "request_id": exc.request_id,
                "data_source": self.provider.source_key,
                "configuration_hint": self.provider.status_info().configuration_hint,
                "is_live": False,
                "results": [],
                "message": str(exc),
            }

    def _status_from_row(self, row: LiveTrainStatus, from_cache: bool) -> NormalisedRunningStatus:
        freshness, age = compute_freshness(
            row.retrieved_at,
            ttl_seconds=self.settings.live_cache_ttl_seconds,
            stale_after_seconds=self.settings.live_stale_after_seconds,
            from_cache=from_cache,
        )
        summary = row.raw_summary_json if isinstance(row.raw_summary_json, dict) else {}
        return NormalisedRunningStatus(
            train_number=row.train_number,
            train_name=row.train_name,
            journey_date=row.journey_date,
            current_station_code=row.current_station_code,
            current_station_name=row.current_station_name,
            last_reported_station=row.last_reported_station,
            next_station=row.next_station,
            running_status=row.running_status,
            reported_delay_minutes=row.reported_delay_minutes,
            scheduled_departure=row.scheduled_departure,
            actual_departure=row.actual_departure,
            scheduled_arrival=row.scheduled_arrival,
            actual_arrival=row.actual_arrival,
            estimated_arrival=row.estimated_arrival,
            data_source=row.data_source,
            is_live=(freshness in ("fresh", "cached_fresh")),
            freshness_status=freshness,  # type: ignore[arg-type]
            observed_at_utc=to_utc_iso(row.observed_at),
            observed_at_ist=format_ist_datetime(row.observed_at),
            retrieved_at_utc=to_utc_iso(row.retrieved_at),
            retrieved_at_ist=format_ist_datetime(row.retrieved_at),
            age_seconds=age,
            request_id=summary.get("request_id"),
            credits_remaining=summary.get("credits_remaining"),
            provider_freshness=summary.get("provider_freshness"),
            progress_percent=summary.get("progress_percent"),
            speed_kmph=summary.get("speed_kmph"),
            latitude=summary.get("latitude"),
            longitude=summary.get("longitude"),
            confidence=summary.get("confidence"),
            stations=summary.get("stations"),
        )

    def get_train_status(
        self,
        db: Session,
        train_number: str,
        journey_date: Optional[str] = None,
        force_refresh: bool = False,
    ) -> Dict[str, Any]:
        num = validate_train_number(train_number)
        norm_date = validate_journey_date(journey_date)
        cached = db.execute(
            select(LiveTrainStatus)
            .where(LiveTrainStatus.train_number == num)
            .order_by(desc(LiveTrainStatus.retrieved_at))
            .limit(1)
        ).scalar_one_or_none()

        if cached and not force_refresh:
            freshness, _ = compute_freshness(
                cached.retrieved_at,
                self.settings.live_cache_ttl_seconds,
                self.settings.live_stale_after_seconds,
                from_cache=True,
            )
            if freshness in ("fresh", "cached_fresh"):
                return {
                    "available": True,
                    "connected": self.provider.is_configured(),
                    "provider_status": self.provider.status_info().status,
                    "status": self._status_from_row(cached, from_cache=True).model_dump(),
                }

        if not self.provider.is_configured():
            info = self.provider.status_info()
            if cached:
                st = self._status_from_row(cached, from_cache=True)
                st.is_live = False
                return {
                    "available": True,
                    "connected": False,
                    "provider_status": "NOT_CONFIGURED",
                    "error_code": "RAILWAY_PROVIDER_NOT_CONFIGURED",
                    "missing_env_vars": info.missing_env_vars,
                    "configuration_hint": info.configuration_hint,
                    "status": st.model_dump(),
                    "message": "Provider is NOT_CONFIGURED. Showing last stored snapshot (NOT live).",
                }
            return {
                "available": False,
                "connected": False,
                "provider_status": "NOT_CONFIGURED",
                "error_code": "RAILWAY_PROVIDER_NOT_CONFIGURED",
                "missing_env_vars": info.missing_env_vars,
                "configuration_hint": info.configuration_hint,
                "data_source": self.provider.source_key,
                "status": None,
                "message": (
                    f"Live running status for train {num} is unavailable: {info.message}"
                ),
            }

        try:
            live = self.provider.get_running_status(num, journey_date=norm_date)
            if live is None:
                return {
                    "available": False,
                    "connected": True,
                    "provider_status": "CONNECTED",
                    "status": None,
                    "message": f"Provider returned no active running status for train {num}.",
                }
            row = LiveTrainStatus(
                train_number=live.train_number,
                train_name=live.train_name,
                journey_date=live.journey_date,
                current_station_code=live.current_station_code,
                current_station_name=live.current_station_name,
                last_reported_station=live.last_reported_station,
                next_station=live.next_station,
                running_status=live.running_status,
                reported_delay_minutes=live.reported_delay_minutes,
                scheduled_departure=live.scheduled_departure,
                actual_departure=live.actual_departure,
                scheduled_arrival=live.scheduled_arrival,
                actual_arrival=live.actual_arrival,
                estimated_arrival=live.estimated_arrival,
                data_source=live.data_source,
                raw_summary_json={
                    "request_id": live.request_id,
                    "credits_remaining": live.credits_remaining,
                    "provider_freshness": live.provider_freshness,
                    "progress_percent": live.progress_percent,
                    "speed_kmph": live.speed_kmph,
                    "latitude": live.latitude,
                    "longitude": live.longitude,
                    "confidence": live.confidence,
                    "stations": live.stations,
                },
                observed_at=utc_now(),
                retrieved_at=utc_now(),
            )
            db.add(row)
            db.commit()
            db.refresh(row)
            self._sync_railway_source(db, self.provider.status_info(), succeeded=True)
            return {
                "available": True,
                "connected": True,
                "provider_status": "CONNECTED",
                "status": self._status_from_row(row, from_cache=False).model_dump(),
            }
        except ProviderError as exc:
            logger.warning("Live status fetch failed for %s (%s): %s", num, exc.status_code, exc)
            self._sync_railway_source(db, self.provider.status_info(), error_msg=str(exc), override_status=exc.status_code)
            if cached:
                st = self._status_from_row(cached, from_cache=True)
                st.is_live = False
                return {
                    "available": True,
                    "connected": False,
                    "provider_status": exc.status_code,
                    "error_code": exc.error_code,
                    "request_id": exc.request_id,
                    "configuration_hint": self.provider.status_info().configuration_hint,
                    "status": st.model_dump(),
                    "message": f"Refresh failed ({exc}). Showing last cached snapshot (NOT live).",
                }
            return {
                "available": False,
                "connected": False,
                "provider_status": exc.status_code,
                "error_code": exc.error_code,
                "request_id": exc.request_id,
                "configuration_hint": self.provider.status_info().configuration_hint,
                "status": None,
                "message": str(exc),
            }

    def search_stations(self, query: str) -> Dict[str, Any]:
        q = (query or "").strip().lower()
        stations = LiveWeatherService.list_supported_stations()
        if q:
            stations = [
                s for s in stations
                if q in str(s["station_code"]).lower() or q in str(s["station_name"]).lower()
            ]
        return {
            "count": len(stations),
            "source": "verified_major_station_registry",
            "note": "Verified major Indian Railways stations with coordinates for real live Open-Meteo weather.",
            "stations": stations,
        }

    def get_station_info(self, db: Session, station_code: str) -> Dict[str, Any]:
        code = validate_station_code(station_code)
        meta = MAJOR_STATIONS.get(code)
        weather = self.weather.get_station_weather(db, code)
        events: List[Dict[str, Any]] = []
        provider_msg: Optional[str] = None

        if self.provider.is_configured():
            try:
                live_events = self.provider.get_station_board(code)
                for ev in live_events:
                    db.add(
                        LiveStationEvent(
                            station_code=ev.station_code,
                            station_name=ev.station_name,
                            train_number=ev.train_number,
                            train_name=ev.train_name,
                            scheduled_arrival=ev.scheduled_arrival,
                            actual_arrival=ev.actual_arrival,
                            scheduled_departure=ev.scheduled_departure,
                            actual_departure=ev.actual_departure,
                            reported_delay_minutes=ev.reported_delay_minutes,
                            platform=ev.platform,
                            data_source=ev.data_source,
                            observed_at=utc_now(),
                            retrieved_at=utc_now(),
                        )
                    )
                if live_events:
                    db.commit()
                events = [ev.model_dump() for ev in live_events]
                self._sync_railway_source(db, self.provider.status_info(), succeeded=True)
            except ProviderError as exc:
                provider_msg = str(exc)
                self._sync_railway_source(db, self.provider.status_info(), error_msg=str(exc), override_status=exc.status_code)
        else:
            provider_msg = (
                "Live station board is disconnected (no authorised railway API configured). "
                "Real live station weather is served independently via Open-Meteo when coordinates exist."
            )

        return {
            "station_code": code,
            "station_name": meta["name"] if meta else code,
            "zone": meta["zone"] if meta else None,
            "coordinates": {"latitude": meta["lat"], "longitude": meta["lon"]} if meta else None,
            "railway_connected": self.provider.is_configured(),
            "live_board_events": events,
            "live_board_message": provider_msg,
            "weather": weather.model_dump(),
        }

    def get_schedule(self, db: Session, train_number: str) -> Dict[str, Any]:
        num = validate_train_number(train_number)
        cached = db.execute(
            select(LiveTrainSchedule)
            .where(LiveTrainSchedule.train_number == num)
            .order_by(desc(LiveTrainSchedule.retrieved_at))
            .limit(1)
        ).scalar_one_or_none()
        if not self.provider.is_configured():
            info = self.provider.status_info()
            if cached:
                freshness, _ = compute_freshness(
                    cached.retrieved_at,
                    self.settings.live_cache_ttl_seconds,
                    self.settings.live_stale_after_seconds,
                    from_cache=True,
                )
                return {
                    "available": True,
                    "connected": False,
                    "provider_status": "NOT_CONFIGURED",
                    "error_code": "RAILWAY_PROVIDER_NOT_CONFIGURED",
                    "missing_env_vars": info.missing_env_vars,
                    "configuration_hint": info.configuration_hint,
                    "schedule": NormalisedSchedule(
                        train_number=cached.train_number,
                        train_name=cached.train_name,
                        source_station=cached.source_station,
                        destination_station=cached.destination_station,
                        stops=[ScheduleStop(**s) for s in (cached.stops_json or {}).get("stops", [])],
                        data_source=cached.data_source,
                        is_live=False,
                        freshness_status=freshness,  # type: ignore[arg-type]
                        retrieved_at_utc=to_utc_iso(cached.retrieved_at),
                        retrieved_at_ist=format_ist_datetime(cached.retrieved_at),
                    ).model_dump(),
                    "message": "Showing last cached schedule (provider is NOT_CONFIGURED).",
                }
            return {
                "available": False,
                "connected": False,
                "provider_status": "NOT_CONFIGURED",
                "error_code": "RAILWAY_PROVIDER_NOT_CONFIGURED",
                "missing_env_vars": info.missing_env_vars,
                "configuration_hint": info.configuration_hint,
                "schedule": None,
                "message": (
                    f"Live schedule for train {num} is unavailable: {info.message}"
                ),
            }
        try:
            sched = self.provider.get_schedule(num)
            if not sched:
                return {
                    "available": False,
                    "connected": True,
                    "provider_status": "CONNECTED",
                    "schedule": None,
                    "message": f"No schedule returned for {num}.",
                }
            db.add(
                LiveTrainSchedule(
                    train_number=sched.train_number,
                    train_name=sched.train_name,
                    source_station=sched.source_station,
                    destination_station=sched.destination_station,
                    stops_json={"stops": [s.model_dump() for s in sched.stops]},
                    data_source=sched.data_source,
                    retrieved_at=utc_now(),
                )
            )
            db.commit()
            self._sync_railway_source(db, self.provider.status_info(), succeeded=True)
            return {"available": True, "connected": True, "provider_status": "CONNECTED", "schedule": sched.model_dump()}
        except ProviderError as exc:
            self._sync_railway_source(db, self.provider.status_info(), error_msg=str(exc), override_status=exc.status_code)
            return {
                "available": False,
                "connected": False,
                "provider_status": exc.status_code,
                "error_code": exc.error_code,
                "request_id": exc.request_id,
                "configuration_hint": self.provider.status_info().configuration_hint,
                "schedule": None,
                "message": str(exc),
            }

    def get_freshness_summary(self, db: Session) -> Dict[str, Any]:
        status_count = db.execute(select(func.count(LiveTrainStatus.id))).scalar_one() or 0
        events_count = db.execute(select(func.count(LiveStationEvent.id))).scalar_one() or 0
        sched_count = db.execute(select(func.count(LiveTrainSchedule.id))).scalar_one() or 0
        weather_count = db.execute(select(func.count(WeatherObservation.id))).scalar_one() or 0

        latest_rail = db.execute(
            select(LiveTrainStatus).order_by(desc(LiveTrainStatus.retrieved_at)).limit(1)
        ).scalar_one_or_none()
        latest_weather = db.execute(
            select(WeatherObservation).order_by(desc(WeatherObservation.retrieved_at)).limit(1)
        ).scalar_one_or_none()

        rail_fresh, rail_age = compute_freshness(
            latest_rail.retrieved_at if latest_rail else None,
            self.settings.live_cache_ttl_seconds,
            self.settings.live_stale_after_seconds,
            from_cache=True,
        )
        w_fresh, w_age = compute_freshness(
            latest_weather.retrieved_at if latest_weather else None,
            self.settings.weather_cache_ttl_seconds,
            self.settings.weather_cache_ttl_seconds * 3,
            from_cache=True,
        )

        now = utc_now()
        return {
            "checked_at_utc": to_utc_iso(now),
            "checked_at_ist": format_ist_datetime(now),
            "policies": {
                "railway_cache_ttl_seconds": self.settings.live_cache_ttl_seconds,
                "railway_stale_after_seconds": self.settings.live_stale_after_seconds,
                "weather_cache_ttl_seconds": self.settings.weather_cache_ttl_seconds,
            },
            "railway_status_cache": {
                "stored_records": status_count,
                "stored_station_events": events_count,
                "stored_schedules": sched_count,
                "freshness_status": rail_fresh,
                "latest_retrieved_at_utc": to_utc_iso(latest_rail.retrieved_at) if latest_rail else None,
                "latest_retrieved_at_ist": format_ist_datetime(latest_rail.retrieved_at) if latest_rail else None,
                "age_seconds": rail_age,
            },
            "weather_cache": {
                "stored_observations": weather_count,
                "freshness_status": w_fresh,
                "latest_station_code": latest_weather.station_code if latest_weather else None,
                "latest_retrieved_at_utc": to_utc_iso(latest_weather.retrieved_at) if latest_weather else None,
                "latest_retrieved_at_ist": format_ist_datetime(latest_weather.retrieved_at) if latest_weather else None,
                "age_seconds": w_age,
            },
        }
