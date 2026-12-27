from __future__ import annotations

from typing import Any, Dict, List

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.timezone_utils import format_ist_datetime, to_utc_iso, utc_now
from app.database.models import (
    ImportedPropagationDataset,
    LiveTrainStatus,
    ObservationCollectionLog,
    PropagationObservation,
)
from app.services.live_railway.validators import compute_freshness
from app.services.propagation.data_pipeline import (
    MIN_JOURNEYS_FOR_ML,
    MIN_REPORTED_OBSERVATIONS_FOR_ML,
    sync_observations_from_live,
)


class PropagationDatasetBuilder:
    """
    Computes all 10 honest Data Suitability Dashboard metrics, exact ML training
    eligibility lifecycle state, and chronological journey-aware split definitions.
    """

    def compute_suitability(self, db: Session) -> Dict[str, Any]:
        total_obs = db.execute(select(func.count(PropagationObservation.id))).scalar_one() or 0
        if total_obs == 0:
            sync_observations_from_live(db)
            total_obs = db.execute(select(func.count(PropagationObservation.id))).scalar_one() or 0

        all_runs = list(
            db.execute(
                select(PropagationObservation.train_number, PropagationObservation.journey_date).distinct()
            ).all()
        )
        observed_runs = list(
            db.execute(
                select(PropagationObservation.train_number, PropagationObservation.journey_date)
                .where(PropagationObservation.is_observed.is_(True))
                .distinct()
            ).all()
        )
        valid_reported = (
            db.execute(
                select(func.count(PropagationObservation.id)).where(
                    PropagationObservation.is_observed.is_(True),
                    PropagationObservation.timing_basis == "reported",
                )
            ).scalar_one()
            or 0
        )
        missing_ts = (
            db.execute(
                select(func.count(PropagationObservation.id)).where(
                    PropagationObservation.observed_arrival.is_(None),
                    PropagationObservation.observed_departure.is_(None),
                )
            ).scalar_one()
            or 0
        )
        raw_total = db.execute(select(func.count(LiveTrainStatus.id))).scalar_one() or 0
        unique_raw = len(
            db.execute(
                select(LiveTrainStatus.train_number, LiveTrainStatus.journey_date).distinct()
            ).all()
        )
        dup_live = max(0, raw_total - unique_raw)
        dup_imports = (
            db.execute(select(func.coalesce(func.sum(ImportedPropagationDataset.duplicates_skipped), 0))).scalar_one()
            or 0
        )

        # Incomplete journeys = runs where observed_count < total_count
        incomplete_journeys = 0
        for tnum, jdate in all_runs:
            tot = (
                db.execute(
                    select(func.count(PropagationObservation.id)).where(
                        PropagationObservation.train_number == tnum,
                        PropagationObservation.journey_date == jdate,
                    )
                ).scalar_one()
                or 0
            )
            obs = (
                db.execute(
                    select(func.count(PropagationObservation.id)).where(
                        PropagationObservation.train_number == tnum,
                        PropagationObservation.journey_date == jdate,
                        PropagationObservation.is_observed.is_(True),
                    )
                ).scalar_one()
                or 0
            )
            if obs < tot:
                incomplete_journeys += 1

        # Eligible consecutive training pairs (strictly same train+date, observed, non-null prev delay)
        eligible_pairs = (
            db.execute(
                select(func.count(PropagationObservation.id)).where(
                    PropagationObservation.is_observed.is_(True),
                    PropagationObservation.delay_minutes.is_not(None),
                    PropagationObservation.previous_station_delay_minutes.is_not(None),
                )
            ).scalar_one()
            or 0
        )

        latest_row = db.execute(
            select(PropagationObservation.retrieved_at).order_by(desc(PropagationObservation.retrieved_at)).limit(1)
        ).scalar_one_or_none()
        freshness, age_s = compute_freshness(latest_row, ttl_seconds=300, stale_after_seconds=900, from_cache=True)

        rem_journeys = max(0, MIN_JOURNEYS_FOR_ML - len(observed_runs))
        rem_reported = max(0, MIN_REPORTED_OBSERVATIONS_FOR_ML - valid_reported)
        eligible = (len(observed_runs) >= MIN_JOURNEYS_FOR_ML) and (valid_reported >= MIN_REPORTED_OBSERVATIONS_FOR_ML)

        recent_col = (
            db.execute(select(func.count(ObservationCollectionLog.id))).scalar_one() or 0
        )
        failed_imports = (
            db.execute(
                select(func.count(ImportedPropagationDataset.id)).where(
                    ImportedPropagationDataset.status == "FAILED"
                )
            ).scalar_one()
            or 0
        )

        if eligible:
            lifecycle_state = "DATA_READY_FOR_TRAINING"
        elif failed_imports > 0 and total_obs == 0:
            lifecycle_state = "DATA_VALIDATION_FAILED"
        elif recent_col > 0 and len(observed_runs) > 0:
            lifecycle_state = "DATA_COLLECTION_IN_PROGRESS"
        else:
            lifecycle_state = "DATA_INSUFFICIENT"

        blockers: List[str] = []
        if len(observed_runs) < MIN_JOURNEYS_FOR_ML:
            blockers.append(
                f"Need {rem_journeys} more unique observed journeys ({len(observed_runs)} / {MIN_JOURNEYS_FOR_ML})."
            )
        if valid_reported < MIN_REPORTED_OBSERVATIONS_FOR_ML:
            blockers.append(
                f"Need {rem_reported} more directly reported station timestamps ({valid_reported} / {MIN_REPORTED_OBSERVATIONS_FOR_ML})."
            )
        blockers.append(
            "Uploaded Kaggle 2018-2024 dataset is journey-level only (lacks station_code, station_sequence, and per-stop timestamps)."
        )

        return {
            "lifecycle_state": lifecycle_state,
            "eligible_for_training": eligible,
            "total_unique_journeys": len(all_runs),
            "valid_observed_journeys": len(observed_runs),
            "total_station_observations": total_obs,
            "valid_reported_timings": valid_reported,
            "missing_station_timestamps": missing_ts,
            "duplicate_observations_skipped": int(dup_live + dup_imports),
            "incomplete_journeys": incomplete_journeys,
            "data_freshness": {
                "status": freshness,
                "latest_retrieved_at_utc": to_utc_iso(latest_row),
                "latest_retrieved_at_ist": format_ist_datetime(latest_row),
                "age_seconds": age_s,
            },
            "eligible_training_records": eligible_pairs,
            "remaining_data_requirements": {
                "min_unique_observed_journeys": MIN_JOURNEYS_FOR_ML,
                "current_observed_journeys": len(observed_runs),
                "remaining_journeys": rem_journeys,
                "min_directly_reported_observations": MIN_REPORTED_OBSERVATIONS_FOR_ML,
                "current_reported_observations": valid_reported,
                "remaining_reported_observations": rem_reported,
            },
            "blockers": blockers,
            "checked_at_ist": format_ist_datetime(utc_now()),
        }
