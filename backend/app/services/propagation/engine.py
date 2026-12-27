from __future__ import annotations

import statistics
from typing import Any, Dict, List, Optional

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppException, NotFoundError
from app.core.timezone_utils import format_ist_datetime, to_utc_iso, utc_now
from app.database.models import (
    PropagationModelMetadata,
    PropagationObservation,
    StationImpactAnalytic,
)
from app.services.live_railway.validators import validate_journey_date, validate_train_number
from app.services.propagation.data_pipeline import (
    MIN_JOURNEYS_FOR_ML,
    MIN_REPORTED_OBSERVATIONS_FOR_ML,
    sync_observations_from_live,
)
from app.services.propagation.network_graph import RailwayNetworkGraphService


class PropagationEngine:
    """Scientifically honest Train Delay Propagation Analysis Engine (Phase 6)."""

    def __init__(self) -> None:
        self.graph_svc = RailwayNetworkGraphService()

    def ensure_synced(self, db: Session) -> None:
        count = db.execute(select(func.count(PropagationObservation.id))).scalar_one() or 0
        if count == 0:
            sync_observations_from_live(db)

    def ingest(self, db: Session) -> Dict[str, Any]:
        stats = sync_observations_from_live(db)
        stats["synced_at_ist"] = format_ist_datetime(utc_now())
        return stats

    def data_suitability_audit(self, db: Session) -> Dict[str, Any]:
        self.ensure_synced(db)
        total = db.execute(select(func.count(PropagationObservation.id))).scalar_one() or 0
        observed = (
            db.execute(select(func.count(PropagationObservation.id)).where(PropagationObservation.is_observed.is_(True))).scalar_one()
            or 0
        )
        reported = (
            db.execute(
                select(func.count(PropagationObservation.id)).where(
                    PropagationObservation.is_observed.is_(True),
                    PropagationObservation.timing_basis == "reported",
                )
            ).scalar_one()
            or 0
        )
        stopping_obs = (
            db.execute(
                select(func.count(PropagationObservation.id)).where(
                    PropagationObservation.is_observed.is_(True),
                    PropagationObservation.is_stopping.is_(True),
                )
            ).scalar_one()
            or 0
        )
        obs_runs = list(
            db.execute(
                select(PropagationObservation.train_number, PropagationObservation.journey_date)
                .where(PropagationObservation.is_observed.is_(True))
                .distinct()
            ).all()
        )
        all_runs = list(
            db.execute(
                select(PropagationObservation.train_number, PropagationObservation.journey_date).distinct()
            ).all()
        )
        changes = [
            float(x[0])
            for x in db.execute(
                select(PropagationObservation.delay_change_minutes).where(
                    PropagationObservation.delay_change_minutes.is_not(None)
                )
            ).all()
        ]
        inc = sum(1 for x in changes if x > 0)
        dec = sum(1 for x in changes if x < 0)
        same = sum(1 for x in changes if x == 0)

        return {
            "ml_training_supported": (
                len(obs_runs) >= MIN_JOURNEYS_FOR_ML and reported >= MIN_REPORTED_OBSERVATIONS_FOR_ML
            ),
            "ml_status": (
                "READY"
                if (len(obs_runs) >= MIN_JOURNEYS_FOR_ML and reported >= MIN_REPORTED_OBSERVATIONS_FOR_ML)
                else "DATA_INSUFFICIENT"
            ),
            "historical_kaggle_dataset": {
                "supported_for_propagation": False,
                "reason": (
                    "ir_train.csv (2018-2024) contains strictly journey-level aggregate records "
                    "(45 columns) with NO station_code, station_sequence, or per-stop arrival/departure timestamps."
                ),
            },
            "live_railcore_observations": {
                "total_unique_runs": len(all_runs),
                "unique_observed_runs": len(obs_runs),
                "total_station_entries": total,
                "observed_station_entries": observed,
                "stopping_observed_entries": stopping_obs,
                "directly_reported_entries": reported,
                "consecutive_observed_pairs": len(changes),
                "delay_increases": inc,
                "delay_decreases": dec,
                "delay_unchanged": same,
            },
            "minimum_ml_requirements": {
                "min_unique_observed_journeys": MIN_JOURNEYS_FOR_ML,
                "min_directly_reported_station_obs": MIN_REPORTED_OBSERVATIONS_FOR_ML,
                "current_observed_journeys": len(obs_runs),
                "current_reported_obs": reported,
            },
            "limitations": [
                "No historical station-level time-series exists in the uploaded Kaggle dataset.",
                "Live RailCore snapshots currently include mostly future scheduled runs plus 1 actively running journey (12951, 2026-12-26).",
                "Directly reported timestamps are scarce relative to provider-estimated/interpolated passing nodes.",
                "Observed delay changes show correlation along a route, NOT proven station-level causation.",
            ],
        }

    def health(self, db: Session) -> Dict[str, Any]:
        audit = self.data_suitability_audit(db)
        return {
            "status": "ok",
            "descriptive_analysis_ready": audit["live_railcore_observations"]["total_station_entries"] > 0,
            "network_graph_ready": True,
            "ml_propagation_status": audit["ml_status"],
            "ml_training_supported": audit["ml_training_supported"],
            "checked_at_ist": format_ist_datetime(utc_now()),
        }

    def summary(self, db: Session) -> Dict[str, Any]:
        audit = self.data_suitability_audit(db)
        runs_raw = list(
            db.execute(
                select(
                    PropagationObservation.train_number,
                    PropagationObservation.train_name,
                    PropagationObservation.journey_date,
                    PropagationObservation.data_source,
                    func.count(PropagationObservation.id).label("total_nodes"),
                    func.max(PropagationObservation.retrieved_at).label("last_retrieved"),
                )
                .group_by(
                    PropagationObservation.train_number,
                    PropagationObservation.train_name,
                    PropagationObservation.journey_date,
                    PropagationObservation.data_source,
                )
                .order_by(desc(PropagationObservation.journey_date))
            ).all()
        )
        runs = []
        for tnum, tname, jdate, src, cnt, lr in runs_raw:
            obs_cnt = (
                db.execute(
                    select(func.count(PropagationObservation.id)).where(
                        PropagationObservation.train_number == tnum,
                        PropagationObservation.journey_date == jdate,
                        PropagationObservation.is_observed.is_(True),
                    )
                ).scalar_one()
                or 0
            )
            runs.append(
                {
                    "train_number": tnum,
                    "train_name": tname,
                    "journey_date": jdate,
                    "data_source": src,
                    "total_nodes": cnt,
                    "observed_nodes": obs_cnt,
                    "completeness_pct": round((obs_cnt / cnt) * 100.0, 1) if cnt else 0.0,
                    "last_retrieved_ist": format_ist_datetime(lr),
                }
            )
        graph_stats = self.graph_svc.summarize(db)
        return {
            "audit": audit,
            "runs": runs,
            "network_summary": {
                "node_count": graph_stats["node_count"],
                "edge_count": graph_stats["edge_count"],
                "connected_components": graph_stats["connected_components"],
                "shared_hub_count": graph_stats.get("shared_hub_count", 0),
                "graph_library": graph_stats.get("graph_library"),
            },
            "generated_at_utc": to_utc_iso(utc_now()),
            "generated_at_ist": format_ist_datetime(utc_now()),
        }

    def models_status(self, db: Session) -> Dict[str, Any]:
        self.ensure_synced(db)
        rows = list(db.execute(select(PropagationModelMetadata).order_by(PropagationModelMetadata.model_key)).scalars().all())
        return {
            "status": "DATA_INSUFFICIENT",
            "trainable": False,
            "existing_six_models_preserved": True,
            "models": [
                {
                    "model_key": r.model_key,
                    "model_name": r.model_name,
                    "version": r.version,
                    "status": r.status,
                    "target_definition": r.target_definition,
                    "metrics": r.metrics_json,
                    "reason": r.reason,
                }
                for r in rows
            ],
        }

    def list_stations(self, db: Session, observed_only: bool = True, limit: int = 100) -> Dict[str, Any]:
        self.ensure_synced(db)
        q = select(StationImpactAnalytic)
        if observed_only:
            q = q.where(StationImpactAnalytic.observed_count > 0)
        q = q.order_by(
            desc(StationImpactAnalytic.delay_increases),
            desc(StationImpactAnalytic.avg_delay_minutes),
            desc(StationImpactAnalytic.affected_journeys),
        ).limit(limit)
        rows = list(db.execute(q).scalars().all())
        return {
            "count": len(rows),
            "observed_only": observed_only,
            "disclaimer": "Statistics reflect observed delay patterns only; correlation does NOT establish station causation.",
            "stations": [
                {
                    "station_code": r.station_code,
                    "station_name": r.station_name,
                    "total_entries": r.total_entries,
                    "observed_count": r.observed_count,
                    "reported_basis_count": r.reported_basis_count,
                    "delay_increases": r.delay_increases,
                    "delay_decreases": r.delay_decreases,
                    "delay_unchanged": r.delay_unchanged,
                    "avg_delay_minutes": r.avg_delay_minutes,
                    "median_delay_minutes": r.median_delay_minutes,
                    "std_delay_minutes": r.std_delay_minutes,
                    "affected_journeys": r.affected_journeys,
                    "data_completeness_pct": r.data_completeness_pct,
                }
                for r in rows
            ],
        }

    def station_impact(self, db: Session, station_code: str) -> Dict[str, Any]:
        self.ensure_synced(db)
        code = station_code.strip().upper()
        row = db.execute(
            select(StationImpactAnalytic).where(StationImpactAnalytic.station_code == code)
        ).scalar_one_or_none()
        if not row:
            raise NotFoundError(f"No propagation observations stored for station '{code}'.")
        recent = list(
            db.execute(
                select(PropagationObservation)
                .where(PropagationObservation.station_code == code)
                .order_by(desc(PropagationObservation.retrieved_at))
                .limit(20)
            )
            .scalars()
            .all()
        )
        return {
            "station_code": row.station_code,
            "station_name": row.station_name,
            "total_entries": row.total_entries,
            "observed_count": row.observed_count,
            "reported_basis_count": row.reported_basis_count,
            "delay_increases": row.delay_increases,
            "delay_decreases": row.delay_decreases,
            "delay_unchanged": row.delay_unchanged,
            "avg_delay_minutes": row.avg_delay_minutes,
            "median_delay_minutes": row.median_delay_minutes,
            "std_delay_minutes": row.std_delay_minutes,
            "affected_journeys": row.affected_journeys,
            "data_completeness_pct": row.data_completeness_pct,
            "observations": [
                {
                    "train_number": o.train_number,
                    "journey_date": o.journey_date,
                    "sequence": o.station_sequence,
                    "is_stopping": o.is_stopping,
                    "is_observed": o.is_observed,
                    "timing_basis": o.timing_basis,
                    "delay_minutes": o.delay_minutes,
                    "delay_change_minutes": o.delay_change_minutes,
                }
                for o in recent
            ],
        }

    def train_timeline(
        self,
        db: Session,
        train_number: str,
        journey_date: Optional[str] = None,
        stopping_only: bool = False,
    ) -> Dict[str, Any]:
        self.ensure_synced(db)
        num = validate_train_number(train_number)
        norm_date = validate_journey_date(journey_date)

        if not norm_date:
            # Prefer a run that actually has observed rows; otherwise latest date
            best = db.execute(
                select(PropagationObservation.journey_date)
                .where(PropagationObservation.train_number == num, PropagationObservation.is_observed.is_(True))
                .order_by(desc(PropagationObservation.journey_date))
                .limit(1)
            ).scalar_one_or_none()
            if not best:
                best = db.execute(
                    select(PropagationObservation.journey_date)
                    .where(PropagationObservation.train_number == num)
                    .order_by(desc(PropagationObservation.journey_date))
                    .limit(1)
                ).scalar_one_or_none()
            if not best:
                raise NotFoundError(f"No stored RailCore observations found for train {num}.")
            norm_date = best

        q = select(PropagationObservation).where(
            PropagationObservation.train_number == num,
            PropagationObservation.journey_date == norm_date,
        )
        if stopping_only:
            q = q.where(PropagationObservation.is_stopping.is_(True))
        q = q.order_by(PropagationObservation.station_sequence)
        rows = list(db.execute(q).scalars().all())
        if not rows:
            raise NotFoundError(f"No timeline rows for train {num} on {norm_date}.")

        obs_delays = [r.delay_minutes for r in rows if r.is_observed and r.delay_minutes is not None]
        changes = [r.delay_change_minutes for r in rows if r.delay_change_minutes is not None]
        return {
            "train_number": num,
            "train_name": rows[0].train_name,
            "journey_date": norm_date,
            "data_source": rows[0].data_source,
            "stopping_only": stopping_only,
            "total_points": len(rows),
            "observed_points": len(obs_delays),
            "completeness_pct": round((len(obs_delays) / len(rows)) * 100.0, 1) if rows else 0.0,
            "initial_observed_delay_min": obs_delays[0] if obs_delays else None,
            "latest_observed_delay_min": obs_delays[-1] if obs_delays else None,
            "max_observed_delay_min": max(obs_delays) if obs_delays else None,
            "min_observed_delay_min": min(obs_delays) if obs_delays else None,
            "avg_observed_delay_min": round(sum(obs_delays) / len(obs_delays), 2) if obs_delays else None,
            "median_observed_delay_min": round(statistics.median(obs_delays), 2) if obs_delays else None,
            "delay_increases": sum(1 for c in changes if c > 0),
            "delay_decreases": sum(1 for c in changes if c < 0),
            "delay_unchanged": sum(1 for c in changes if c == 0),
            "points": [
                {
                    "station_sequence": r.station_sequence,
                    "station_code": r.station_code,
                    "station_name": r.station_name,
                    "distance_km": r.distance_km,
                    "is_stopping": r.is_stopping,
                    "is_observed": r.is_observed,
                    "timing_basis": r.timing_basis,
                    "scheduled_arrival": r.scheduled_arrival,
                    "observed_arrival": r.observed_arrival,
                    "scheduled_departure": r.scheduled_departure,
                    "observed_departure": r.observed_departure,
                    "delay_minutes": r.delay_minutes,
                    "previous_station_delay_minutes": r.previous_station_delay_minutes,
                    "delay_change_minutes": r.delay_change_minutes,
                    "record_type": "OBSERVED" if r.is_observed else "ESTIMATED_OR_FUTURE",
                }
                for r in rows
            ],
        }

    def downstream_impact(self, db: Session, train_number: str, journey_date: Optional[str] = None) -> Dict[str, Any]:
        tl = self.train_timeline(db, train_number, journey_date=journey_date, stopping_only=False)
        events = [p for p in tl["points"] if p["delay_change_minutes"] is not None]
        biggest_inc = sorted([e for e in events if e["delay_change_minutes"] > 0], key=lambda x: x["delay_change_minutes"], reverse=True)[:10]
        biggest_rec = sorted([e for e in events if e["delay_change_minutes"] < 0], key=lambda x: x["delay_change_minutes"])[:10]
        return {
            "train_number": tl["train_number"],
            "train_name": tl["train_name"],
            "journey_date": tl["journey_date"],
            "observed_points": tl["observed_points"],
            "initial_observed_delay_min": tl["initial_observed_delay_min"],
            "latest_observed_delay_min": tl["latest_observed_delay_min"],
            "net_delay_change_min": (
                round(tl["latest_observed_delay_min"] - tl["initial_observed_delay_min"], 2)
                if tl["initial_observed_delay_min"] is not None and tl["latest_observed_delay_min"] is not None
                else None
            ),
            "delay_increases": tl["delay_increases"],
            "delay_decreases": tl["delay_decreases"],
            "delay_unchanged": tl["delay_unchanged"],
            "largest_increases": biggest_inc,
            "largest_recoveries": biggest_rec,
            "disclaimer": (
                "Observed delay change = current station delay - previous station delay. "
                "Positive means delay increased; negative means delay recovered. Not a causal proof."
            ),
        }

    def reject_unavailable_ml(self, feature_name: str) -> None:
        raise AppException(
            f"{feature_name} is unavailable (DATA_INSUFFICIENT): only 1 unique observed multi-station "
            f"journey (3 directly reported timestamps) exists in live data, and the Kaggle dataset is "
            f"journey-level only. Collect >= {MIN_JOURNEYS_FOR_ML} unique observed journeys with >= "
            f"{MIN_REPORTED_OBSERVATIONS_FOR_ML} reported station timestamps before training propagation ML models.",
            status_code=503,
            error_code="DATA_INSUFFICIENT",
        )
