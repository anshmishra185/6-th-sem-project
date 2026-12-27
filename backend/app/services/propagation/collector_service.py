from __future__ import annotations

from datetime import timedelta
from typing import Any, Dict, List, Optional

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.core.timezone_utils import format_ist_datetime, to_ist, utc_now
from app.database.models import LiveTrainStatus, ObservationCollectionLog
from app.services.live_railway.providers import ProviderError
from app.services.live_railway.service import LiveRailwayService
from app.services.live_railway.validators import validate_journey_date, validate_train_number
from app.services.propagation.data_pipeline import sync_observations_from_live

DEFAULT_WATCHLIST = ["12951", "12238", "12482", "12424", "12304", "22318"]


class ObservationCollectorService:
    """
    Quota-safe RailCore observation collector for Phase 6.
    Enforces strict max_requests cap and reserve_credits floor so Free-plan quota
    is never accidentally exhausted. Never treats estimated times as reported actuals.
    """

    def __init__(self) -> None:
        self.live_svc = LiveRailwayService()

    def status(self, db: Session) -> Dict[str, Any]:
        total_logs = db.execute(select(func.count(ObservationCollectionLog.id))).scalar_one() or 0
        collected_ok = (
            db.execute(
                select(func.count(ObservationCollectionLog.id)).where(
                    ObservationCollectionLog.status == "COLLECTED"
                )
            ).scalar_one()
            or 0
        )
        recent = list(
            db.execute(
                select(ObservationCollectionLog)
                .order_by(desc(ObservationCollectionLog.collected_at))
                .limit(20)
            )
            .scalars()
            .all()
        )
        last_success = db.execute(
            select(ObservationCollectionLog)
            .where(ObservationCollectionLog.status == "COLLECTED")
            .order_by(desc(ObservationCollectionLog.collected_at))
            .limit(1)
        ).scalar_one_or_none()
        latest_credits = next((r.credits_remaining for r in recent if r.credits_remaining is not None), None)
        return {
            "provider_configured": self.live_svc.provider.is_configured(),
            "provider_key": self.live_svc.provider.source_key,
            "default_watchlist": DEFAULT_WATCHLIST,
            "total_attempts": total_logs,
            "successful_collections": collected_ok,
            "latest_credits_remaining": latest_credits,
            "last_successful_collection_ist": format_ist_datetime(last_success.collected_at) if last_success else None,
            "recent_logs": [
                {
                    "id": r.id,
                    "train_number": r.train_number,
                    "journey_date": r.journey_date,
                    "provider": r.provider,
                    "request_id": r.request_id,
                    "credits_remaining": r.credits_remaining,
                    "total_stations": r.total_stations,
                    "observed_stations": r.observed_stations,
                    "reported_stations": r.reported_stations,
                    "status": r.status,
                    "error_message": r.error_message,
                    "collected_at_ist": format_ist_datetime(r.collected_at),
                }
                for r in recent
            ],
        }

    def collect(
        self,
        db: Session,
        train_numbers: Optional[List[str]] = None,
        journey_date: Optional[str] = None,
        max_requests: int = 3,
        reserve_credits: int = 50,
    ) -> Dict[str, Any]:
        capped_max = max(1, min(int(max_requests), 10))
        reserve = max(0, int(reserve_credits))
        targets = [validate_train_number(t) for t in (train_numbers or DEFAULT_WATCHLIST)][:capped_max]
        # Default to yesterday IST so overnight trains have passed/completed stops
        run_date = validate_journey_date(journey_date) or (to_ist(utc_now()).date() - timedelta(days=1)).isoformat()

        if not self.live_svc.provider.is_configured():
            return {
                "status": "NOT_CONFIGURED",
                "collected_count": 0,
                "results": [],
                "message": "RailCore provider is not configured. Add RAILCORE_KEY to backend/.env.",
            }

        results: List[Dict[str, Any]] = []
        collected_ok = 0

        for tnum in targets:
            # Guard credit reserve floor using last known credits_remaining
            last_credit_row = db.execute(
                select(ObservationCollectionLog.credits_remaining)
                .where(ObservationCollectionLog.credits_remaining.is_not(None))
                .order_by(desc(ObservationCollectionLog.collected_at))
                .limit(1)
            ).scalar_one_or_none()
            if last_credit_row is not None and last_credit_row <= reserve:
                msg = f"Stopped to protect quota: credits_remaining ({last_credit_row}) <= reserve_credits ({reserve})."
                log = ObservationCollectionLog(
                    train_number=tnum,
                    journey_date=run_date,
                    provider=self.live_svc.provider.source_key,
                    credits_remaining=last_credit_row,
                    status="SKIPPED_QUOTA",
                    error_message=msg,
                )
                db.add(log)
                db.commit()
                results.append({"train_number": tnum, "journey_date": run_date, "status": "SKIPPED_QUOTA", "message": msg})
                break

            try:
                live = self.live_svc.provider.get_running_status(tnum, journey_date=run_date)
                if not live:
                    log = ObservationCollectionLog(
                        train_number=tnum,
                        journey_date=run_date,
                        provider=self.live_svc.provider.source_key,
                        status="NO_DATA",
                        error_message="Provider returned no running status for this train/date.",
                    )
                    db.add(log)
                    db.commit()
                    results.append({"train_number": tnum, "journey_date": run_date, "status": "NO_DATA"})
                    continue

                stations = live.stations or []
                obs_cnt = sum(1 for s in stations if (s.get("has_arrived") or s.get("has_departed")) and (s.get("delay_arrival_minutes") is not None or s.get("delay_departure_minutes") is not None))
                rep_cnt = sum(1 for s in stations if str(s.get("timing_basis") or "").lower() == "reported")

                # Persist raw snapshot into live_train_status (historical snapshots preserved)
                db.add(
                    LiveTrainStatus(
                        train_number=live.train_number,
                        train_name=live.train_name,
                        journey_date=live.journey_date or run_date,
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
                            "stations": stations,
                        },
                        observed_at=utc_now(),
                        retrieved_at=utc_now(),
                    )
                )
                db.add(
                    ObservationCollectionLog(
                        train_number=tnum,
                        journey_date=live.journey_date or run_date,
                        provider=live.data_source,
                        request_id=live.request_id,
                        credits_remaining=live.credits_remaining,
                        total_stations=len(stations),
                        observed_stations=obs_cnt,
                        reported_stations=rep_cnt,
                        status="COLLECTED",
                    )
                )
                db.commit()
                collected_ok += 1
                results.append(
                    {
                        "train_number": tnum,
                        "journey_date": live.journey_date or run_date,
                        "status": "COLLECTED",
                        "request_id": live.request_id,
                        "credits_remaining": live.credits_remaining,
                        "total_stations": len(stations),
                        "observed_stations": obs_cnt,
                        "reported_stations": rep_cnt,
                    }
                )
            except ProviderError as exc:
                logger.warning("Collector error for %s (%s): %s", tnum, run_date, exc)
                db.add(
                    ObservationCollectionLog(
                        train_number=tnum,
                        journey_date=run_date,
                        provider=self.live_svc.provider.source_key,
                        request_id=exc.request_id,
                        status=exc.status_code,
                        error_message=str(exc),
                    )
                )
                db.commit()
                results.append(
                    {"train_number": tnum, "journey_date": run_date, "status": exc.status_code, "message": str(exc)}
                )
                if exc.status_code in ("RATE_LIMITED", "AUTHENTICATION_FAILED"):
                    break

        sync_stats = sync_observations_from_live(db) if collected_ok > 0 else None
        return {
            "status": "COMPLETED" if collected_ok > 0 else "NO_NEW_OBSERVATIONS",
            "journey_date": run_date,
            "collected_count": collected_ok,
            "max_requests": capped_max,
            "reserve_credits": reserve,
            "results": results,
            "sync_stats": sync_stats,
        }
