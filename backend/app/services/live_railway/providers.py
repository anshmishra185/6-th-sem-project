from __future__ import annotations

import time
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional

import httpx

from app.core.config import Settings
from app.core.logging import logger
from app.core.timezone_utils import format_ist_datetime, to_utc_iso, utc_now
from app.services.live_railway.schemas import (
    NormalisedRunningStatus,
    NormalisedSchedule,
    NormalisedStationEvent,
    NormalisedTrainSummary,
    ProviderStatusInfo,
    ScheduleStop,
)
from app.services.live_railway.validators import redact_secret, sanitize_delay_minutes

CONFIG_HINT_RAPIDAPI = (
    "Set RAILWAY_PROVIDER=rapidapi_irctc, RAILWAY_API_KEY=<your_key>, and "
    "RAILWAY_API_HOST=<your_subscribed_host> in backend/.env, then restart FastAPI."
)
CONFIG_HINT_CUSTOM = (
    "Set RAILWAY_PROVIDER=custom_http, RAILWAY_API_BASE_URL=<provider_base_url>, and "
    "RAILWAY_API_KEY=<bearer_token> in backend/.env, then restart FastAPI."
)
CONFIG_HINT_RAILCORE = (
    "Set RAILWAY_PROVIDER=railcore, RAILCORE_KEY=<your_regenerated_key>, and "
    "RAILCORE_API_BASE_URL=https://ir.railcore.tech/v1 in backend/.env, then restart FastAPI."
)
CONFIG_HINT_GENERAL = (
    "Choose RAILWAY_PROVIDER=railcore (recommended), rapidapi_irctc, or custom_http in backend/.env "
    "and supply authorised provider credentials. See RAILCORE_INTEGRATION_REPORT.md."
)


class ProviderError(Exception):
    def __init__(
        self,
        message: str,
        status_code: str = "DISCONNECTED",
        error_code: Optional[str] = None,
        request_id: Optional[str] = None,
        http_status: Optional[int] = None,
        retry_after: Optional[str] = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code or f"RAILWAY_PROVIDER_{status_code}"
        self.request_id = request_id
        self.http_status = http_status
        self.retry_after = retry_after


class BaseRailwayProvider(ABC):
    source_key: str
    display_name: str
    docs_url: Optional[str] = None
    free_tier_note: Optional[str] = None
    rate_limit_note: Optional[str] = None

    @abstractmethod
    def is_configured(self) -> bool:
        ...

    @abstractmethod
    def missing_env_vars(self) -> List[str]:
        ...

    @abstractmethod
    def status_info(self) -> ProviderStatusInfo:
        ...

    @abstractmethod
    def check_connection(self) -> ProviderStatusInfo:
        """Perform an active health/authentication probe against the configured provider."""
        ...

    @abstractmethod
    def search_trains(self, query: str, journey_date: Optional[str] = None) -> List[NormalisedTrainSummary]:
        ...

    @abstractmethod
    def get_running_status(self, train_number: str, journey_date: Optional[str] = None) -> Optional[NormalisedRunningStatus]:
        ...

    @abstractmethod
    def get_station_board(self, station_code: str) -> List[NormalisedStationEvent]:
        ...

    @abstractmethod
    def get_schedule(self, train_number: str) -> Optional[NormalisedSchedule]:
        ...


class UnconfiguredRailwayProvider(BaseRailwayProvider):
    """Honest default adapter when no authorised railway API credentials are configured."""

    source_key = "railway_unconfigured"
    display_name = "Indian Railways Live Feed (Not Configured)"
    docs_url = "https://enquiry.indianrail.gov.in/"
    free_tier_note = "Official NTES/CRIS/IRCTC do not offer a free public self-serve REST API."
    rate_limit_note = "N/A — configure RAILWAY_PROVIDER and RAILWAY_API_KEY in backend/.env."

    def __init__(self, configured_provider_name: str = "none") -> None:
        self.configured_provider_name = (configured_provider_name or "none").strip()

    def is_configured(self) -> bool:
        return False

    def missing_env_vars(self) -> List[str]:
        if self.configured_provider_name not in ("", "none"):
            return ["RAILWAY_PROVIDER (valid: none | rapidapi_irctc | custom_http)"]
        return ["RAILWAY_PROVIDER", "RAILWAY_API_KEY", "RAILWAY_API_HOST (or RAILWAY_API_BASE_URL)"]

    def status_info(self) -> ProviderStatusInfo:
        now = utc_now()
        unknown_provider = self.configured_provider_name not in ("", "none")
        msg = (
            f"Unsupported RAILWAY_PROVIDER='{self.configured_provider_name}'. "
            "Use 'rapidapi_irctc', 'custom_http', or 'none'."
            if unknown_provider
            else (
                "No authorised live railway API is configured in backend/.env. "
                "RailAI 2.0 does NOT scrape NTES/IRCTC or display fabricated live train statuses."
            )
        )
        return ProviderStatusInfo(
            source_key=self.source_key,
            display_name=self.display_name,
            source_type="railway",
            is_configured=False,
            connected=False,
            status="NOT_CONFIGURED",
            missing_env_vars=self.missing_env_vars(),
            configuration_hint=CONFIG_HINT_GENERAL,
            base_url=None,
            docs_url=self.docs_url,
            auth_required=True,
            free_tier_note=self.free_tier_note,
            rate_limit_note=self.rate_limit_note,
            message=msg,
            last_checked_at_utc=to_utc_iso(now),
            last_checked_at_ist=format_ist_datetime(now),
        )

    def check_connection(self) -> ProviderStatusInfo:
        return self.status_info()

    def search_trains(self, query: str, journey_date: Optional[str] = None) -> List[NormalisedTrainSummary]:
        raise ProviderError(
            "Live railway provider is NOT_CONFIGURED. Set RAILWAY_PROVIDER and API credentials in backend/.env.",
            status_code="NOT_CONFIGURED",
        )

    def get_running_status(self, train_number: str, journey_date: Optional[str] = None) -> Optional[NormalisedRunningStatus]:
        raise ProviderError(
            "Live railway provider is NOT_CONFIGURED. Set RAILWAY_PROVIDER and API credentials in backend/.env.",
            status_code="NOT_CONFIGURED",
        )

    def get_station_board(self, station_code: str) -> List[NormalisedStationEvent]:
        raise ProviderError(
            "Live railway provider is NOT_CONFIGURED. Set RAILWAY_PROVIDER and API credentials in backend/.env.",
            status_code="NOT_CONFIGURED",
        )

    def get_schedule(self, train_number: str) -> Optional[NormalisedSchedule]:
        raise ProviderError(
            "Live railway provider is NOT_CONFIGURED. Set RAILWAY_PROVIDER and API credentials in backend/.env.",
            status_code="NOT_CONFIGURED",
        )


class RapidApiIrctcProvider(BaseRailwayProvider):
    """
    Adapter for RapidAPI third-party IRCTC / Indian Railways APIs.
    Requires RAILWAY_PROVIDER=rapidapi_irctc, RAILWAY_API_KEY, and RAILWAY_API_HOST.
    NOT affiliated with CRIS, NTES, or IRCTC.
    Endpoint paths vary per RapidAPI publisher — confirm against your subscribed API playground.
    """

    source_key = "rapidapi_irctc"
    display_name = "RapidAPI Indian Railways Aggregator (3rd-Party)"
    docs_url = "https://rapidapi.com/"
    free_tier_note = "Plan-dependent (typically limited free requests/month on RapidAPI Hub)."
    rate_limit_note = "Enforced by RapidAPI subscription tier (HTTP 429 on quota exceeded)."

    def __init__(self, settings: Settings) -> None:
        self.api_key = settings.railway_api_key
        self.api_host = settings.railway_api_host
        self.timeout = settings.request_timeout_seconds
        self.base_url = f"https://{self.api_host}" if self.api_host else ""

    def missing_env_vars(self) -> List[str]:
        missing: List[str] = []
        if not self.api_key:
            missing.append("RAILWAY_API_KEY")
        if not self.api_host:
            missing.append("RAILWAY_API_HOST")
        return missing

    def is_configured(self) -> bool:
        return len(self.missing_env_vars()) == 0

    def _headers(self) -> Dict[str, str]:
        return {
            "X-RapidAPI-Key": self.api_key,
            "X-RapidAPI-Host": self.api_host,
        }

    def _get(self, path: str, params: Dict[str, Any]) -> Dict[str, Any]:
        missing = self.missing_env_vars()
        if missing:
            raise ProviderError(
                f"RapidAPI provider missing required environment variables: {', '.join(missing)}.",
                status_code="NOT_CONFIGURED",
            )
        try:
            with httpx.Client(timeout=self.timeout) as client:
                res = client.get(f"{self.base_url}{path}", headers=self._headers(), params=params)
        except httpx.TimeoutException as exc:
            logger.warning("RapidAPI provider timeout on %s", path)
            raise ProviderError(
                "Railway provider request timed out. Check network connectivity or retry.",
                status_code="DISCONNECTED",
            ) from exc
        except httpx.HTTPError as exc:
            safe = redact_secret(str(exc), self.api_key)
            logger.warning("RapidAPI network error on %s: %s", path, safe)
            raise ProviderError(
                f"Unable to reach RapidAPI host '{self.api_host}': {safe}",
                status_code="DISCONNECTED",
            ) from exc

        if res.status_code == 429:
            logger.warning("RapidAPI rate limit reached (HTTP 429) on %s", path)
            raise ProviderError(
                "Railway provider rate limit reached (HTTP 429). Wait for quota reset or upgrade plan.",
                status_code="RATE_LIMITED",
            )
        if res.status_code in (401, 403):
            logger.warning("RapidAPI authentication failed (HTTP %s) on %s", res.status_code, path)
            raise ProviderError(
                f"Railway provider rejected credentials (HTTP {res.status_code}). Verify RAILWAY_API_KEY and RapidAPI subscription.",
                status_code="AUTHENTICATION_FAILED",
            )
        if res.status_code >= 400:
            logger.warning("RapidAPI HTTP %s on %s", res.status_code, path)
            raise ProviderError(
                f"Railway provider returned HTTP {res.status_code} on {path}. Verify endpoint paths match your subscribed RapidAPI package.",
                status_code="DISCONNECTED",
            )
        try:
            return res.json()
        except ValueError as exc:
            raise ProviderError("Railway provider returned invalid JSON.", status_code="DISCONNECTED") from exc

    def status_info(self) -> ProviderStatusInfo:
        now = utc_now()
        missing = self.missing_env_vars()
        if missing:
            return ProviderStatusInfo(
                source_key=self.source_key,
                display_name=self.display_name,
                source_type="railway",
                is_configured=False,
                connected=False,
                status="NOT_CONFIGURED",
                missing_env_vars=missing,
                configuration_hint=CONFIG_HINT_RAPIDAPI,
                base_url=self.base_url or None,
                docs_url=self.docs_url,
                auth_required=True,
                free_tier_note=self.free_tier_note,
                rate_limit_note=self.rate_limit_note,
                message=f"Incomplete RapidAPI config. Missing: {', '.join(missing)}.",
                last_checked_at_utc=to_utc_iso(now),
                last_checked_at_ist=format_ist_datetime(now),
            )
        return ProviderStatusInfo(
            source_key=self.source_key,
            display_name=self.display_name,
            source_type="railway",
            is_configured=True,
            connected=False,
            status="DISCONNECTED",
            missing_env_vars=[],
            configuration_hint=CONFIG_HINT_RAPIDAPI,
            base_url=self.base_url or None,
            docs_url=self.docs_url,
            auth_required=True,
            free_tier_note=self.free_tier_note,
            rate_limit_note=self.rate_limit_note,
            message="Credentials loaded in environment; click 'Verify Connection' or call /api/live/providers/verify to test authentication.",
            last_checked_at_utc=to_utc_iso(now),
            last_checked_at_ist=format_ist_datetime(now),
        )

    def check_connection(self) -> ProviderStatusInfo:
        base = self.status_info()
        if not self.is_configured():
            return base
        now = utc_now()
        try:
            self._get("/api/v1/searchTrain", {"query": "12951"})
            base.connected = True
            base.status = "CONNECTED"
            base.message = "RapidAPI connection and credentials verified (3rd-party aggregator, not official CRIS/IRCTC)."
            base.last_success_at_utc = to_utc_iso(now)
            base.last_success_at_ist = format_ist_datetime(now)
            base.last_error = None
        except ProviderError as exc:
            base.connected = False
            base.status = exc.status_code  # type: ignore[assignment]
            base.message = str(exc)
            base.last_error = str(exc)
        base.last_checked_at_utc = to_utc_iso(now)
        base.last_checked_at_ist = format_ist_datetime(now)
        return base

    def search_trains(self, query: str, journey_date: Optional[str] = None) -> List[NormalisedTrainSummary]:
        payload = self._get("/api/v1/searchTrain", {"query": query})
        items = payload.get("data") or []
        now = utc_now()
        out: List[NormalisedTrainSummary] = []
        for item in items if isinstance(items, list) else []:
            num = str(item.get("train_number") or "").strip()
            if not num:
                continue
            out.append(
                NormalisedTrainSummary(
                    train_number=num,
                    train_name=item.get("train_name"),
                    source_station=item.get("from_station_name") or item.get("src"),
                    destination_station=item.get("to_station_name") or item.get("dstn"),
                    scheduled_departure=item.get("from_std"),
                    scheduled_arrival=item.get("to_sta"),
                    journey_date=journey_date,
                    data_source=self.source_key,
                    is_live=True,
                    freshness_status="fresh",
                    retrieved_at_utc=to_utc_iso(now),
                    retrieved_at_ist=format_ist_datetime(now),
                )
            )
        return out

    def get_running_status(self, train_number: str, journey_date: Optional[str] = None) -> Optional[NormalisedRunningStatus]:
        params: Dict[str, Any] = {"trainNo": train_number, "startDay": 0}
        payload = self._get("/api/v1/liveTrainStatus", params)
        data = payload.get("data")
        if not isinstance(data, dict) or not data:
            return None
        now = utc_now()
        return NormalisedRunningStatus(
            train_number=train_number,
            train_name=data.get("train_name"),
            journey_date=journey_date or data.get("train_start_date"),
            current_station_code=data.get("current_station_code"),
            current_station_name=data.get("current_station_name"),
            last_reported_station=data.get("current_station_name"),
            next_station=(data.get("upcoming_stations") or [{}])[0].get("station_name")
            if isinstance(data.get("upcoming_stations"), list) and data.get("upcoming_stations")
            else None,
            running_status=data.get("status_as_of") or data.get("current_state"),
            reported_delay_minutes=sanitize_delay_minutes(data.get("delay")),
            scheduled_departure=data.get("std"),
            actual_departure=data.get("etd"),
            scheduled_arrival=data.get("sta"),
            actual_arrival=data.get("ata"),
            estimated_arrival=data.get("eta"),
            data_source=self.source_key,
            is_live=True,
            freshness_status="fresh",
            observed_at_utc=to_utc_iso(now),
            observed_at_ist=format_ist_datetime(now),
            retrieved_at_utc=to_utc_iso(now),
            retrieved_at_ist=format_ist_datetime(now),
            age_seconds=0,
        )

    def get_station_board(self, station_code: str) -> List[NormalisedStationEvent]:
        payload = self._get("/api/v3/getLiveStation", {"fromStationCode": station_code, "hours": 4})
        items = payload.get("data") or []
        now = utc_now()
        out: List[NormalisedStationEvent] = []
        for item in items if isinstance(items, list) else []:
            num = str(item.get("train_number") or "").strip()
            if not num:
                continue
            out.append(
                NormalisedStationEvent(
                    station_code=station_code,
                    station_name=item.get("station_name"),
                    train_number=num,
                    train_name=item.get("train_name"),
                    scheduled_arrival=item.get("sta"),
                    actual_arrival=item.get("eta"),
                    scheduled_departure=item.get("std"),
                    actual_departure=item.get("etd"),
                    reported_delay_minutes=sanitize_delay_minutes(item.get("delay")),
                    platform=str(item.get("platform_number")) if item.get("platform_number") else None,
                    data_source=self.source_key,
                    is_live=True,
                    freshness_status="fresh",
                    observed_at_utc=to_utc_iso(now),
                    retrieved_at_utc=to_utc_iso(now),
                )
            )
        return out

    def get_schedule(self, train_number: str) -> Optional[NormalisedSchedule]:
        payload = self._get("/api/v1/getTrainSchedule", {"trainNo": train_number})
        data = payload.get("data")
        if not isinstance(data, dict) or not data.get("route"):
            return None
        now = utc_now()
        stops: List[ScheduleStop] = []
        for idx, s in enumerate(data.get("route") or [], start=1):
            stops.append(
                ScheduleStop(
                    stop_sequence=idx,
                    station_code=str(s.get("station_code") or "").upper(),
                    station_name=s.get("station_name"),
                    scheduled_arrival=s.get("sta"),
                    scheduled_departure=s.get("std"),
                    halt_minutes=int(s["stop"]) if str(s.get("stop", "")).isdigit() else None,
                    day_number=int(s["day"]) if str(s.get("day", "")).isdigit() else None,
                    distance_km=float(s["distance_from_source"]) if s.get("distance_from_source") is not None else None,
                )
            )
        return NormalisedSchedule(
            train_number=train_number,
            train_name=data.get("train_name"),
            source_station=stops[0].station_name if stops else None,
            destination_station=stops[-1].station_name if stops else None,
            stops=stops,
            data_source=self.source_key,
            is_live=True,
            freshness_status="fresh",
            retrieved_at_utc=to_utc_iso(now),
            retrieved_at_ist=format_ist_datetime(now),
        )


class CustomAuthorizedProvider(BaseRailwayProvider):
    """Generic adapter for an authorised institutional or licensed railway REST endpoint."""

    source_key = "custom_http"
    display_name = "Custom Authorised Railway REST Provider"
    docs_url = None
    free_tier_note = "Defined by your licensed provider or institutional agreement."
    rate_limit_note = "Provider-defined."

    def __init__(self, settings: Settings) -> None:
        self.base_url = settings.railway_api_base_url
        self.api_key = settings.railway_api_key
        self.timeout = settings.request_timeout_seconds

    def missing_env_vars(self) -> List[str]:
        missing: List[str] = []
        if not self.base_url:
            missing.append("RAILWAY_API_BASE_URL")
        if not self.api_key:
            missing.append("RAILWAY_API_KEY")
        return missing

    def is_configured(self) -> bool:
        return len(self.missing_env_vars()) == 0

    def _get(self, path: str, params: Dict[str, Any]) -> Dict[str, Any]:
        missing = self.missing_env_vars()
        if missing:
            raise ProviderError(
                f"Custom railway provider missing required environment variables: {', '.join(missing)}.",
                status_code="NOT_CONFIGURED",
            )
        try:
            with httpx.Client(timeout=self.timeout) as client:
                res = client.get(
                    f"{self.base_url}{path}",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    params=params,
                )
        except httpx.TimeoutException as exc:
            logger.warning("Custom railway provider timeout on %s", path)
            raise ProviderError("Custom railway provider request timed out.", status_code="DISCONNECTED") from exc
        except httpx.HTTPError as exc:
            safe = redact_secret(str(exc), self.api_key)
            logger.warning("Custom railway provider network error on %s: %s", path, safe)
            raise ProviderError(f"Network error contacting provider: {safe}", status_code="DISCONNECTED") from exc
        if res.status_code == 429:
            logger.warning("Custom railway provider rate limit (HTTP 429) on %s", path)
            raise ProviderError("Custom railway provider rate limit reached (HTTP 429).", status_code="RATE_LIMITED")
        if res.status_code in (401, 403):
            logger.warning("Custom railway provider auth failure (HTTP %s) on %s", res.status_code, path)
            raise ProviderError(
                f"Custom railway provider rejected credentials (HTTP {res.status_code}). Verify RAILWAY_API_KEY.",
                status_code="AUTHENTICATION_FAILED",
            )
        if res.status_code >= 400:
            logger.warning("Custom railway provider HTTP %s on %s", res.status_code, path)
            raise ProviderError(f"Custom railway provider returned HTTP {res.status_code}.", status_code="DISCONNECTED")
        try:
            return res.json()
        except ValueError as exc:
            raise ProviderError("Custom railway provider returned invalid JSON.", status_code="DISCONNECTED") from exc

    def status_info(self) -> ProviderStatusInfo:
        now = utc_now()
        missing = self.missing_env_vars()
        if missing:
            return ProviderStatusInfo(
                source_key=self.source_key,
                display_name=self.display_name,
                source_type="railway",
                is_configured=False,
                connected=False,
                status="NOT_CONFIGURED",
                missing_env_vars=missing,
                configuration_hint=CONFIG_HINT_CUSTOM,
                base_url=self.base_url or None,
                docs_url=self.docs_url,
                auth_required=True,
                free_tier_note=self.free_tier_note,
                rate_limit_note=self.rate_limit_note,
                message=f"Incomplete custom provider config. Missing: {', '.join(missing)}.",
                last_checked_at_utc=to_utc_iso(now),
                last_checked_at_ist=format_ist_datetime(now),
            )
        return ProviderStatusInfo(
            source_key=self.source_key,
            display_name=self.display_name,
            source_type="railway",
            is_configured=True,
            connected=False,
            status="DISCONNECTED",
            missing_env_vars=[],
            configuration_hint=CONFIG_HINT_CUSTOM,
            base_url=self.base_url or None,
            docs_url=self.docs_url,
            auth_required=True,
            free_tier_note=self.free_tier_note,
            rate_limit_note=self.rate_limit_note,
            message="Credentials loaded in environment; click 'Verify Connection' or call /api/live/providers/verify to test authentication.",
            last_checked_at_utc=to_utc_iso(now),
            last_checked_at_ist=format_ist_datetime(now),
        )

    def check_connection(self) -> ProviderStatusInfo:
        base = self.status_info()
        if not self.is_configured():
            return base
        now = utc_now()
        try:
            self._get("/health", {})
            base.connected = True
            base.status = "CONNECTED"
            base.message = "Custom authorised railway provider verified and connected."
            base.last_success_at_utc = to_utc_iso(now)
            base.last_success_at_ist = format_ist_datetime(now)
            base.last_error = None
        except ProviderError as exc:
            base.connected = False
            base.status = exc.status_code  # type: ignore[assignment]
            base.message = str(exc)
            base.last_error = str(exc)
        base.last_checked_at_utc = to_utc_iso(now)
        base.last_checked_at_ist = format_ist_datetime(now)
        return base

    def search_trains(self, query: str, journey_date: Optional[str] = None) -> List[NormalisedTrainSummary]:
        data = self._get("/trains/search", {"q": query, "date": journey_date} if journey_date else {"q": query})
        items = data.get("trains") or data.get("data") or []
        now = utc_now()
        return [
            NormalisedTrainSummary(
                train_number=str(it["train_number"]),
                train_name=it.get("train_name"),
                source_station=it.get("source_station"),
                destination_station=it.get("destination_station"),
                scheduled_departure=it.get("scheduled_departure"),
                scheduled_arrival=it.get("scheduled_arrival"),
                journey_date=journey_date,
                data_source=self.source_key,
                is_live=True,
                freshness_status="fresh",
                retrieved_at_utc=to_utc_iso(now),
                retrieved_at_ist=format_ist_datetime(now),
            )
            for it in items
            if isinstance(it, dict) and it.get("train_number")
        ]

    def get_running_status(self, train_number: str, journey_date: Optional[str] = None) -> Optional[NormalisedRunningStatus]:
        params = {"date": journey_date} if journey_date else {}
        data = self._get(f"/trains/{train_number}/status", params)
        if not isinstance(data, dict) or not data.get("train_number"):
            return None
        now = utc_now()
        return NormalisedRunningStatus(
            train_number=str(data["train_number"]),
            train_name=data.get("train_name"),
            journey_date=journey_date or data.get("journey_date"),
            current_station_code=data.get("current_station_code"),
            current_station_name=data.get("current_station_name"),
            last_reported_station=data.get("last_reported_station"),
            next_station=data.get("next_station"),
            running_status=data.get("running_status"),
            reported_delay_minutes=sanitize_delay_minutes(data.get("reported_delay_minutes")),
            scheduled_departure=data.get("scheduled_departure"),
            actual_departure=data.get("actual_departure"),
            scheduled_arrival=data.get("scheduled_arrival"),
            actual_arrival=data.get("actual_arrival"),
            estimated_arrival=data.get("estimated_arrival"),
            data_source=self.source_key,
            is_live=True,
            freshness_status="fresh",
            observed_at_utc=to_utc_iso(now),
            observed_at_ist=format_ist_datetime(now),
            retrieved_at_utc=to_utc_iso(now),
            retrieved_at_ist=format_ist_datetime(now),
            age_seconds=0,
        )

    def get_station_board(self, station_code: str) -> List[NormalisedStationEvent]:
        data = self._get(f"/stations/{station_code}/events", {})
        items = data.get("events") or data.get("data") or []
        now = utc_now()
        return [
            NormalisedStationEvent(
                station_code=station_code,
                station_name=it.get("station_name"),
                train_number=str(it["train_number"]),
                train_name=it.get("train_name"),
                scheduled_arrival=it.get("scheduled_arrival"),
                actual_arrival=it.get("actual_arrival"),
                scheduled_departure=it.get("scheduled_departure"),
                actual_departure=it.get("actual_departure"),
                reported_delay_minutes=sanitize_delay_minutes(it.get("reported_delay_minutes")),
                platform=it.get("platform"),
                data_source=self.source_key,
                is_live=True,
                freshness_status="fresh",
                observed_at_utc=to_utc_iso(now),
                retrieved_at_utc=to_utc_iso(now),
            )
            for it in items
            if isinstance(it, dict) and it.get("train_number")
        ]

    def get_schedule(self, train_number: str) -> Optional[NormalisedSchedule]:
        data = self._get(f"/trains/{train_number}/schedule", {})
        stops_raw = data.get("stops") or []
        if not stops_raw:
            return None
        now = utc_now()
        stops = [
            ScheduleStop(
                stop_sequence=int(s.get("stop_sequence", idx)),
                station_code=str(s.get("station_code", "")).upper(),
                station_name=s.get("station_name"),
                scheduled_arrival=s.get("scheduled_arrival"),
                scheduled_departure=s.get("scheduled_departure"),
                halt_minutes=s.get("halt_minutes"),
                day_number=s.get("day_number"),
                distance_km=s.get("distance_km"),
            )
            for idx, s in enumerate(stops_raw, start=1)
        ]
        return NormalisedSchedule(
            train_number=train_number,
            train_name=data.get("train_name"),
            source_station=data.get("source_station"),
            destination_station=data.get("destination_station"),
            stops=stops,
            data_source=self.source_key,
            is_live=True,
            freshness_status="fresh",
            retrieved_at_utc=to_utc_iso(now),
            retrieved_at_ist=format_ist_datetime(now),
        )


def _safe_int(value: Optional[str]) -> Optional[int]:
    if value is None or str(value).strip() == "":
        return None
    try:
        return int(float(str(value).strip()))
    except (TypeError, ValueError):
        return None


def _extract_time_str(value: Any) -> Optional[str]:
    if value is None or value == "":
        return None
    return str(value)


class RailCoreProvider(BaseRailwayProvider):
    """
    Official-contract adapter for RailCore Indian Railways API v1 (https://railcore.tech/docs/quickstart).
    Uses X-RailCore-Key header (no HMAC signing required on Free plan).
    Captures X-RailCore-Request-ID, credit usage, and rate-limit headers safely.
    """

    source_key = "railcore"
    display_name = "RailCore Indian Railways API v1"
    docs_url = "https://railcore.tech/docs/quickstart"
    free_tier_note = "Free plan: 500 req/month (only 2xx responses consume credits; 4xx/5xx are free)."
    rate_limit_note = "Free plan: 60 req/min, 100 req/day (HTTP 429 on limit, HTTP 402 on credit exhaustion)."

    def __init__(self, settings: Settings) -> None:
        self.api_key = settings.railcore_key
        self.base_url = (settings.railcore_api_base_url or "https://ir.railcore.tech/v1").rstrip("/")
        self.timeout = settings.request_timeout_seconds
        self.last_request_id: Optional[str] = None
        self.last_latency_ms: Optional[int] = None
        self.plan: Optional[str] = None
        self.credits_remaining: Optional[int] = None
        self.rate_limit_limit: Optional[int] = None
        self.rate_limit_remaining: Optional[int] = None
        self.rate_limit_day_remaining: Optional[int] = None
        self.rate_limit_reset: Optional[str] = None

    def missing_env_vars(self) -> List[str]:
        missing: List[str] = []
        if not self.api_key:
            missing.append("RAILCORE_KEY")
        if not self.base_url:
            missing.append("RAILCORE_API_BASE_URL")
        return missing

    def is_configured(self) -> bool:
        return len(self.missing_env_vars()) == 0

    def _headers(self) -> Dict[str, str]:
        return {
            "X-RailCore-Key": self.api_key,
            "Accept": "application/json",
        }

    def _capture_headers(self, headers: httpx.Headers, body: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        req_id = headers.get("x-railcore-request-id") or (
            (body.get("meta") or {}).get("request_id") if isinstance(body, dict) and isinstance(body.get("meta"), dict) else None
        )
        credits_cost = _safe_int(headers.get("x-railcore-credits-cost"))
        credits_rem = _safe_int(headers.get("x-railcore-credits-remaining"))
        rl_limit = _safe_int(headers.get("x-railcore-ratelimit-limit"))
        rl_rem = _safe_int(headers.get("x-railcore-ratelimit-remaining"))
        rl_day_rem = _safe_int(headers.get("x-railcore-ratelimit-day-remaining"))
        rl_reset = headers.get("x-railcore-ratelimit-reset")
        plan_name = headers.get("x-railcore-plan")

        if req_id:
            self.last_request_id = req_id
        if plan_name:
            self.plan = plan_name
        if credits_rem is not None:
            self.credits_remaining = credits_rem
        if rl_limit is not None:
            self.rate_limit_limit = rl_limit
        if rl_rem is not None:
            self.rate_limit_remaining = rl_rem
        if rl_day_rem is not None:
            self.rate_limit_day_remaining = rl_day_rem
        if rl_reset:
            self.rate_limit_reset = rl_reset

        return {
            "request_id": req_id,
            "plan": plan_name,
            "credits_cost": credits_cost,
            "credits_remaining": credits_rem,
            "rate_limit_limit": rl_limit,
            "rate_limit_remaining": rl_rem,
            "rate_limit_day_remaining": rl_day_rem,
            "rate_limit_reset": rl_reset,
        }

    def _parse_error_body(self, res: httpx.Response) -> tuple[Optional[str], Optional[str]]:
        try:
            body = res.json()
        except ValueError:
            return None, None
        if not isinstance(body, dict):
            return None, None
        err = body.get("error")
        if isinstance(err, dict):
            return (
                str(err.get("code")) if err.get("code") else None,
                str(err.get("message")) if err.get("message") else None,
            )
        return None, str(body.get("message")) if body.get("message") else None

    def _get(self, path: str, params: Optional[Dict[str, Any]] = None) -> tuple[Optional[Dict[str, Any]], Dict[str, Any]]:
        missing = self.missing_env_vars()
        if missing:
            raise ProviderError(
                f"RailCore provider missing required environment variable(s): {', '.join(missing)}.",
                status_code="NOT_CONFIGURED",
                error_code="RAILCORE_NOT_CONFIGURED",
            )
        url = f"{self.base_url}{path}"
        t0 = time.perf_counter()
        try:
            with httpx.Client(timeout=self.timeout) as client:
                res = client.get(url, headers=self._headers(), params=params or {})
        except httpx.TimeoutException as exc:
            self.last_latency_ms = int((time.perf_counter() - t0) * 1000)
            logger.warning("RailCore request timeout on %s", path)
            raise ProviderError(
                f"RailCore API request timed out after {self.timeout}s on {path}.",
                status_code="CONNECTION_FAILED",
                error_code="RAILCORE_TIMEOUT",
            ) from exc
        except httpx.HTTPError as exc:
            self.last_latency_ms = int((time.perf_counter() - t0) * 1000)
            safe = redact_secret(str(exc), self.api_key)
            logger.warning("RailCore network error on %s: %s", path, safe)
            raise ProviderError(
                f"Unable to reach RailCore API ({self.base_url}): {safe}",
                status_code="CONNECTION_FAILED",
                error_code="RAILCORE_NETWORK_ERROR",
            ) from exc

        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        self.last_latency_ms = elapsed_ms
        meta_headers = self._capture_headers(res.headers)
        meta_headers["latency_ms"] = elapsed_ms
        req_id = meta_headers.get("request_id")

        if res.status_code == 404:
            err_code, err_msg = self._parse_error_body(res)
            logger.info("RailCore 404 on %s (request_id=%s, code=%s)", path, req_id, err_code)
            return None, meta_headers

        if res.status_code == 401:
            err_code, err_msg = self._parse_error_body(res)
            logger.warning("RailCore auth failed HTTP 401 on %s (code=%s, request_id=%s)", path, err_code, req_id)
            raise ProviderError(
                err_msg or f"RailCore rejected API key (HTTP 401, {err_code or 'INVALID_API_KEY'}). Check RAILCORE_KEY in backend/.env.",
                status_code="AUTHENTICATION_FAILED",
                error_code=err_code or "INVALID_API_KEY",
                request_id=req_id,
                http_status=401,
            )

        if res.status_code == 403:
            err_code, err_msg = self._parse_error_body(res)
            logger.warning("RailCore forbidden HTTP 403 on %s (code=%s, request_id=%s)", path, err_code, req_id)
            raise ProviderError(
                err_msg or f"RailCore denied access to {path} (HTTP 403, {err_code or 'SCOPE_MISSING'}). Check key scopes & plan.",
                status_code="AUTHENTICATION_FAILED",
                error_code=err_code or "SCOPE_MISSING",
                request_id=req_id,
                http_status=403,
            )

        if res.status_code == 402:
            err_code, err_msg = self._parse_error_body(res)
            logger.warning("RailCore credits exhausted HTTP 402 on %s (request_id=%s)", path, req_id)
            raise ProviderError(
                err_msg or "RailCore credits exhausted (HTTP 402, CREDITS_EXHAUSTED). Upgrade plan or wait for monthly reset.",
                status_code="RATE_LIMITED",
                error_code=err_code or "CREDITS_EXHAUSTED",
                request_id=req_id,
                http_status=402,
            )

        if res.status_code == 429:
            err_code, err_msg = self._parse_error_body(res)
            retry_after = res.headers.get("retry-after")
            logger.warning("RailCore rate limit HTTP 429 on %s (retry_after=%s, request_id=%s)", path, retry_after, req_id)
            raise ProviderError(
                err_msg or f"RailCore rate limit reached (HTTP 429). Retry after {retry_after or 'backoff'}s.",
                status_code="RATE_LIMITED",
                error_code=err_code or "RATE_LIMITED",
                request_id=req_id,
                http_status=429,
                retry_after=retry_after,
            )

        if res.status_code >= 500:
            err_code, err_msg = self._parse_error_body(res)
            logger.warning("RailCore HTTP %s on %s (code=%s, request_id=%s)", res.status_code, path, err_code, req_id)
            raise ProviderError(
                err_msg or f"RailCore API unavailable (HTTP {res.status_code}).",
                status_code="PROVIDER_UNAVAILABLE",
                error_code=err_code or f"HTTP_{res.status_code}",
                request_id=req_id,
                http_status=res.status_code,
            )

        if res.status_code >= 400:
            err_code, err_msg = self._parse_error_body(res)
            logger.warning("RailCore HTTP %s on %s (code=%s, request_id=%s)", res.status_code, path, err_code, req_id)
            raise ProviderError(
                err_msg or f"RailCore API returned HTTP {res.status_code} ({err_code or 'API_ERROR'}).",
                status_code="CONNECTION_FAILED",
                error_code=err_code or f"HTTP_{res.status_code}",
                request_id=req_id,
                http_status=res.status_code,
            )

        try:
            body = res.json()
        except ValueError as exc:
            raise ProviderError(
                "RailCore API returned invalid JSON.",
                status_code="INVALID_RESPONSE",
                error_code="RAILCORE_INVALID_JSON",
                request_id=req_id,
            ) from exc

        meta_headers = self._capture_headers(res.headers, body)
        meta_headers["latency_ms"] = elapsed_ms
        logger.info(
            "RailCore 200 on %s (request_id=%s, credits_remaining=%s, rl_remaining=%s)",
            path,
            meta_headers.get("request_id"),
            meta_headers.get("credits_remaining"),
            meta_headers.get("rate_limit_remaining"),
        )
        return body, meta_headers

    def status_info(self) -> ProviderStatusInfo:
        now = utc_now()
        missing = self.missing_env_vars()
        if missing:
            return ProviderStatusInfo(
                source_key=self.source_key,
                display_name=self.display_name,
                source_type="railway",
                is_configured=False,
                connected=False,
                status="NOT_CONFIGURED",
                missing_env_vars=missing,
                configuration_hint=CONFIG_HINT_RAILCORE,
                base_url=self.base_url or None,
                docs_url=self.docs_url,
                auth_required=True,
                free_tier_note=self.free_tier_note,
                rate_limit_note=self.rate_limit_note,
                message=f"RailCore requires {', '.join(missing)} in backend/.env. Paste your regenerated API key and restart FastAPI.",
                last_checked_at_utc=to_utc_iso(now),
                last_checked_at_ist=format_ist_datetime(now),
            )
        return ProviderStatusInfo(
            source_key=self.source_key,
            display_name=self.display_name,
            source_type="railway",
            is_configured=True,
            connected=False,
            status="DISCONNECTED",
            missing_env_vars=[],
            configuration_hint=CONFIG_HINT_RAILCORE,
            base_url=self.base_url,
            docs_url=self.docs_url,
            auth_required=True,
            free_tier_note=self.free_tier_note,
            rate_limit_note=self.rate_limit_note,
            message="RAILCORE_KEY is loaded; click 'Verify Connection' (or POST /api/live/providers/verify) to authenticate against RailCore.",
            last_checked_at_utc=to_utc_iso(now),
            last_checked_at_ist=format_ist_datetime(now),
            last_request_id=self.last_request_id,
            credits_remaining=self.credits_remaining,
            rate_limit_limit=self.rate_limit_limit,
            rate_limit_remaining=self.rate_limit_remaining,
            rate_limit_day_remaining=self.rate_limit_day_remaining,
            rate_limit_reset=self.rate_limit_reset,
        )

    def check_connection(self) -> ProviderStatusInfo:
        base = self.status_info()
        if not self.is_configured():
            return base
        now = utc_now()
        try:
            body, meta = self._get("/trains/12951/schedule")
            base.connected = True
            base.status = "CONNECTED"
            base.last_request_id = meta.get("request_id")
            base.last_latency_ms = meta.get("latency_ms")
            base.plan = meta.get("plan")
            base.credits_remaining = meta.get("credits_remaining")
            base.rate_limit_limit = meta.get("rate_limit_limit")
            base.rate_limit_remaining = meta.get("rate_limit_remaining")
            base.rate_limit_day_remaining = meta.get("rate_limit_day_remaining")
            base.rate_limit_reset = meta.get("rate_limit_reset")
            rem = meta.get("credits_remaining")
            base.message = (
                f"RailCore API authenticated & CONNECTED (request_id={meta.get('request_id') or 'n/a'}"
                + (f", credits_remaining={rem}" if rem is not None else "")
                + ")."
            )
            base.last_success_at_utc = to_utc_iso(now)
            base.last_success_at_ist = format_ist_datetime(now)
            base.last_error = None
        except ProviderError as exc:
            base.connected = False
            base.status = exc.status_code  # type: ignore[assignment]
            base.message = str(exc)
            base.last_error = str(exc)
            base.last_request_id = exc.request_id
        base.last_checked_at_utc = to_utc_iso(now)
        base.last_checked_at_ist = format_ist_datetime(now)
        return base

    def search_trains(self, query: str, journey_date: Optional[str] = None) -> List[NormalisedTrainSummary]:
        body, meta = self._get("/trains/search", {"q": query})
        if not body:
            return []
        data = body.get("data")
        items = (
            data.get("results")
            or data.get("trains")
            if isinstance(data, dict)
            else (data if isinstance(data, list) else [])
        ) or []
        now = utc_now()
        out: List[NormalisedTrainSummary] = []
        for item in items if isinstance(items, list) else []:
            num = str(item.get("train_number") or item.get("number") or "").strip()
            if not num:
                continue
            out.append(
                NormalisedTrainSummary(
                    train_number=num,
                    train_name=item.get("train_name") or item.get("name"),
                    source_station=item.get("source_station_name") or item.get("source_station_code") or item.get("from"),
                    destination_station=item.get("destination_station_name") or item.get("destination_station_code") or item.get("to"),
                    scheduled_departure=_extract_time_str(item.get("scheduled_departure") or item.get("departure_time")),
                    scheduled_arrival=_extract_time_str(item.get("scheduled_arrival") or item.get("arrival_time")),
                    journey_date=journey_date,
                    data_source=self.source_key,
                    is_live=True,
                    freshness_status="fresh",
                    retrieved_at_utc=to_utc_iso(now),
                    retrieved_at_ist=format_ist_datetime(now),
                    request_id=meta.get("request_id"),
                    credits_remaining=meta.get("credits_remaining"),
                )
            )
        return out

    def get_running_status(self, train_number: str, journey_date: Optional[str] = None) -> Optional[NormalisedRunningStatus]:
        from app.core.timezone_utils import to_ist

        run_date = journey_date or to_ist(utc_now()).date().isoformat()
        body, meta = self._get(f"/trains/{train_number}/live", {"date": run_date})
        if not body:
            return None
        data = body.get("data") if isinstance(body.get("data"), dict) else {}
        if not data:
            return None
        now = utc_now()
        freshness_obj = data.get("freshness") or (body.get("meta") or {}).get("freshness")
        stations_list = data.get("stations") if isinstance(data.get("stations"), list) else []
        origin_stop = stations_list[0] if stations_list else {}
        dest_stop = stations_list[-1] if stations_list else {}
        delay_val = data.get("delay_minutes")
        if delay_val is None and isinstance(data.get("delay"), (int, float, str)):
            delay_val = data.get("delay")
        return NormalisedRunningStatus(
            train_number=str(data.get("train_number") or train_number),
            train_name=data.get("train_name"),
            journey_date=data.get("journey_date") or data.get("start_date") or run_date,
            current_station_code=data.get("current_station_code"),
            current_station_name=data.get("current_station_name"),
            last_reported_station=data.get("previous_station_name") or data.get("previous_station_code") or data.get("current_station_name"),
            next_station=(data.get("next_stop") or {}).get("station_name") if isinstance(data.get("next_stop"), dict) else (data.get("next_station_name") or data.get("approaching_station_name") or data.get("next_station_code")),
            running_status=data.get("status_text") or data.get("status"),
            reported_delay_minutes=sanitize_delay_minutes(delay_val),
            scheduled_departure=_extract_time_str(origin_stop.get("scheduled_departure") or data.get("started_at")),
            actual_departure=_extract_time_str(origin_stop.get("actual_departure") or data.get("started_at")),
            scheduled_arrival=_extract_time_str(dest_stop.get("scheduled_arrival")),
            actual_arrival=_extract_time_str(dest_stop.get("actual_arrival")),
            estimated_arrival=_extract_time_str(data.get("eta_destination_at") or dest_stop.get("eta") or dest_stop.get("estimated_arrival")),
            data_source=self.source_key,
            is_live=True,
            freshness_status="fresh",
            observed_at_utc=to_utc_iso(data.get("last_reported_at")) or to_utc_iso(now),
            observed_at_ist=format_ist_datetime(data.get("last_reported_at")) or format_ist_datetime(now),
            retrieved_at_utc=to_utc_iso(now),
            retrieved_at_ist=format_ist_datetime(now),
            age_seconds=int(freshness_obj.get("age_seconds")) if isinstance(freshness_obj, dict) and freshness_obj.get("age_seconds") is not None else 0,
            request_id=meta.get("request_id"),
            credits_remaining=meta.get("credits_remaining"),
            provider_freshness=freshness_obj if isinstance(freshness_obj, dict) else None,
            progress_percent=float(data["progress_percent"]) if data.get("progress_percent") is not None else None,
            speed_kmph=float(data["speed_kmph"]) if data.get("speed_kmph") is not None else None,
            latitude=float(data["latitude"]) if data.get("latitude") is not None else None,
            longitude=float(data["longitude"]) if data.get("longitude") is not None else None,
            confidence=data.get("confidence"),
            stations=stations_list if stations_list else None,
        )

    def get_station_board(self, station_code: str) -> List[NormalisedStationEvent]:
        body, meta = self._get(f"/stations/{station_code}/live", {"window_hours": 4})
        if not body:
            return []
        data = body.get("data")
        items = data.get("trains") if isinstance(data, dict) else (data if isinstance(data, list) else [])
        if not isinstance(items, list):
            items = data.get("events", []) if isinstance(data, dict) else []
        now = utc_now()
        out: List[NormalisedStationEvent] = []
        for item in items if isinstance(items, list) else []:
            num = str(item.get("train_number") or "").strip()
            if not num:
                continue
            out.append(
                NormalisedStationEvent(
                    station_code=station_code,
                    station_name=data.get("station_name") if isinstance(data, dict) else item.get("station_name"),
                    train_number=num,
                    train_name=item.get("train_name"),
                    scheduled_arrival=_extract_time_str(item.get("scheduled_arrival")),
                    actual_arrival=_extract_time_str(item.get("actual_arrival") or item.get("estimated_arrival") or item.get("eta")),
                    scheduled_departure=_extract_time_str(item.get("scheduled_departure")),
                    actual_departure=_extract_time_str(item.get("actual_departure") or item.get("estimated_departure") or item.get("etd")),
                    reported_delay_minutes=sanitize_delay_minutes(
                        item.get("arrival_delay_minutes")
                        if item.get("arrival_delay_minutes") is not None
                        else (
                            item.get("departure_delay_minutes")
                            if item.get("departure_delay_minutes") is not None
                            else item.get("delay_arrival_minutes", item.get("delay_minutes"))
                        )
                    ),
                    platform=str(item.get("platform_number")) if item.get("platform_number") else None,
                    data_source=self.source_key,
                    is_live=True,
                    freshness_status="fresh",
                    observed_at_utc=to_utc_iso(now),
                    retrieved_at_utc=to_utc_iso(now),
                )
            )
        return out

    def get_schedule(self, train_number: str) -> Optional[NormalisedSchedule]:
        body, meta = self._get(f"/trains/{train_number}/schedule")
        if not body:
            return None
        data = body.get("data") if isinstance(body.get("data"), dict) else {}
        stops_raw = data.get("stops") or data.get("stations") or data.get("route") or []
        if not isinstance(stops_raw, list) or not stops_raw:
            return None
        now = utc_now()
        stops: List[ScheduleStop] = []
        for idx, s in enumerate(stops_raw, start=1):
            halt = s.get("halt_minutes") if s.get("halt_minutes") is not None else s.get("stop_duration_minutes")
            day_c = s.get("day") if s.get("day") is not None else (s.get("day_count") or s.get("day_number"))
            dist = s.get("distance_km")
            stops.append(
                ScheduleStop(
                    stop_sequence=int(s.get("sequence") or s.get("stop_index") or s.get("position") or idx),
                    station_code=str(s.get("station_code") or "").upper(),
                    station_name=s.get("station_name"),
                    scheduled_arrival=_extract_time_str(s.get("arrival_time") or s.get("scheduled_arrival")),
                    scheduled_departure=_extract_time_str(s.get("departure_time") or s.get("scheduled_departure")),
                    halt_minutes=int(halt) if halt is not None and str(halt).isdigit() else None,
                    day_number=int(day_c) if day_c is not None and str(day_c).isdigit() else None,
                    distance_km=float(dist) if dist is not None else None,
                )
            )
        return NormalisedSchedule(
            train_number=str(data.get("train_number") or train_number),
            train_name=data.get("train_name"),
            source_station=data.get("source_station_name") or data.get("source_station_code") or (stops[0].station_name if stops else None),
            destination_station=data.get("destination_station_name") or data.get("destination_station_code") or (stops[-1].station_name if stops else None),
            stops=stops,
            data_source=self.source_key,
            is_live=True,
            freshness_status="fresh",
            retrieved_at_utc=to_utc_iso(now),
            retrieved_at_ist=format_ist_datetime(now),
            request_id=meta.get("request_id"),
            credits_remaining=meta.get("credits_remaining"),
        )


def build_railway_provider(settings: Settings) -> BaseRailwayProvider:
    key = (settings.railway_provider or "none").strip().lower()
    if key == "railcore":
        return RailCoreProvider(settings)
    if key == "rapidapi_irctc":
        return RapidApiIrctcProvider(settings)
    if key == "custom_http":
        return CustomAuthorizedProvider(settings)
    return UnconfiguredRailwayProvider(configured_provider_name=key)
