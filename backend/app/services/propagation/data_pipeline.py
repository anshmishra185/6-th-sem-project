from __future__ import annotations

import statistics
from collections import defaultdict
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import delete, desc, select
from sqlalchemy.orm import Session

from app.core.timezone_utils import utc_now
from app.database.models import (
    LiveTrainStatus,
    PropagationModelMetadata,
    PropagationObservation,
    StationImpactAnalytic,
)
from app.services.live_railway.validators import sanitize_delay_minutes

MIN_JOURNEYS_FOR_ML = 50
MIN_REPORTED_OBSERVATIONS_FOR_ML = 500


def _pick_delay(entry: Dict[str, Any]) -> Tuple[Optional[float], Optional[float], Optional[float]]:
    arr_d = sanitize_delay_minutes(entry.get("delay_arrival_minutes"))
    dep_d = sanitize_delay_minutes(entry.get("delay_departure_minutes"))
    combined = arr_d if arr_d is not None else dep_d
    return arr_d, dep_d, combined


def _ensure_model_registry(db: Session, observed_journeys: int, reported_count: int) -> None:
    reason = (
        f"DATA_INSUFFICIENT: Only {observed_journeys} unique observed multi-station journey(s) "
        f"and {reported_count} directly reported station timestamp(s) exist in live RailCore data. "
        "The Kaggle 2018-2024 dataset is strictly journey-level (no station_code, sequence, or per-stop timestamps). "
        f"Minimum required for honest chronological ML training: >= {MIN_JOURNEYS_FOR_ML} unique observed journeys "
        f"and >= {MIN_REPORTED_OBSERVATIONS_FOR_ML} directly reported station observations across multiple routes."
    )
    specs = [
        ("catboost_propagation", "CatBoost Propagation Regressor"),
        ("xgboost_propagation", "XGBoost Propagation Regressor"),
        ("lightgbm_propagation", "LightGBM Propagation Regressor"),
    ]
    for key, name in specs:
        row = db.execute(
            select(PropagationModelMetadata).where(PropagationModelMetadata.model_key == key)
        ).scalar_one_or_none()
        if not row:
            row = PropagationModelMetadata(
                model_key=key,
                model_name=name,
                version="0.0",
                status="DATA_INSUFFICIENT",
                target_definition="downstream_arrival_delay_minutes (next station observed delay)",
                metrics_json=None,
                reason=reason,
            )
            db.add(row)
        else:
            row.status = "DATA_INSUFFICIENT"
            row.metrics_json = None
            row.reason = reason
            row.updated_at = utc_now()
    db.commit()


def sync_observations_from_live(db: Session) -> Dict[str, Any]:
    """
    Extracts, validates, deduplicates, and stores station-level observations from
    live_train_status.raw_summary_json into propagation_observations and recomputes
    station_impact_analytics. Preserves original live_train_status rows untouched.
    """
    # Keep only the latest snapshot per (train_number, journey_date)
    raw_rows = list(
        db.execute(select(LiveTrainStatus).order_by(desc(LiveTrainStatus.retrieved_at), desc(LiveTrainStatus.id)))
        .scalars()
        .all()
    )
    latest_by_run: Dict[Tuple[str, str], LiveTrainStatus] = {}
    duplicate_snapshots_skipped = 0
    for r in raw_rows:
        if not r.journey_date:
            continue
        k = (str(r.train_number).strip(), str(r.journey_date).strip())
        if k in latest_by_run:
            duplicate_snapshots_skipped += 1
            continue
        latest_by_run[k] = r

    # Rebuild ONLY live RailCore derived rows idempotently (imported CSV/JSON historical rows are PRESERVED!)
    db.execute(delete(PropagationObservation).where(PropagationObservation.data_source == "railcore"))
    db.execute(delete(StationImpactAnalytic))
    db.flush()

    inserted = 0
    observed_total = 0
    reported_total = 0
    observed_journeys_set = set()
    skipped_invalid_seq = 0

    station_buckets: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {
            "name": None,
            "total": 0,
            "observed": 0,
            "reported": 0,
            "inc": 0,
            "dec": 0,
            "same": 0,
            "delays": [],
            "journeys": set(),
        }
    )

    for (tnum, jdate), row in latest_by_run.items():
        summary = row.raw_summary_json if isinstance(row.raw_summary_json, dict) else {}
        stations = summary.get("stations") if isinstance(summary.get("stations"), list) else []
        if not stations:
            continue

        # Sort strictly by verified sequence (fallback to index if absent only if unique)
        cleaned: List[Tuple[int, Dict[str, Any]]] = []
        seen_seq = set()
        for idx, s in enumerate(stations, start=1):
            if not isinstance(s, dict):
                continue
            code = str(s.get("station_code") or "").strip().upper()
            if not code:
                skipped_invalid_seq += 1
                continue
            seq_raw = s.get("sequence")
            try:
                seq = int(seq_raw) if seq_raw is not None else idx
            except (TypeError, ValueError):
                skipped_invalid_seq += 1
                continue
            if seq in seen_seq:
                skipped_invalid_seq += 1
                continue
            seen_seq.add(seq)
            cleaned.append((seq, s))

        cleaned.sort(key=lambda pair: pair[0])

        prev_observed_delay: Optional[float] = None
        run_has_observed = False

        for seq, s in cleaned:
            code = str(s.get("station_code")).strip().upper()
            name = s.get("station_name")
            has_arr = bool(s.get("has_arrived"))
            has_dep = bool(s.get("has_departed"))
            is_obs = has_arr or has_dep
            basis = str(s.get("timing_basis")).strip().lower() if s.get("timing_basis") else None
            arr_d, dep_d, delay = _pick_delay(s)

            prev_d: Optional[float] = None
            change: Optional[float] = None
            if is_obs and delay is not None:
                run_has_observed = True
                observed_total += 1
                if basis == "reported":
                    reported_total += 1
                if prev_observed_delay is not None:
                    prev_d = prev_observed_delay
                    change = round(delay - prev_observed_delay, 2)
                prev_observed_delay = delay
            else:
                prev_observed_delay = None

            halt_val = s.get("halt_minutes")
            day_val = s.get("day")
            dist_val = s.get("distance_km")
            obs_arr = s.get("actual_arrival") or (s.get("eta") if has_arr else None)
            obs_dep = s.get("actual_departure") or (s.get("etd") if has_dep else None)

            obs = PropagationObservation(
                train_number=tnum,
                train_name=row.train_name,
                journey_date=jdate,
                station_code=code,
                station_name=name,
                station_sequence=seq,
                day_number=int(day_val) if day_val is not None and str(day_val).isdigit() else None,
                distance_km=float(dist_val) if dist_val is not None else None,
                is_stopping=bool(s.get("is_stopping")),
                has_arrived=has_arr,
                has_departed=has_dep,
                timing_basis=basis,
                scheduled_arrival=str(s["scheduled_arrival"]) if s.get("scheduled_arrival") else None,
                observed_arrival=str(obs_arr) if obs_arr else None,
                scheduled_departure=str(s["scheduled_departure"]) if s.get("scheduled_departure") else None,
                observed_departure=str(obs_dep) if obs_dep else None,
                arrival_delay_minutes=arr_d,
                departure_delay_minutes=dep_d,
                delay_minutes=delay,
                previous_station_delay_minutes=prev_d,
                delay_change_minutes=change,
                dwell_minutes=float(halt_val) if halt_val is not None else None,
                latitude=float(s["latitude"]) if s.get("latitude") is not None else None,
                longitude=float(s["longitude"]) if s.get("longitude") is not None else None,
                data_source=row.data_source,
                is_observed=is_obs and delay is not None,
                retrieved_at=row.retrieved_at or utc_now(),
            )
            db.add(obs)
            inserted += 1

            b = station_buckets[code]
            b["name"] = b["name"] or name
            b["total"] += 1
            b["journeys"].add((tnum, jdate))
            if is_obs and delay is not None:
                b["observed"] += 1
                b["delays"].append(delay)
                if basis == "reported":
                    b["reported"] += 1
                if change is not None:
                    if change > 0:
                        b["inc"] += 1
                    elif change < 0:
                        b["dec"] += 1
                    else:
                        b["same"] += 1

        if run_has_observed:
            observed_journeys_set.add((tnum, jdate))

    # Include any preserved imported historical rows in station impact analytics & ML counts!
    imported_rows = list(
        db.execute(
            select(PropagationObservation).where(PropagationObservation.data_source != "railcore")
        )
        .scalars()
        .all()
    )
    for r in imported_rows:
        b = station_buckets[r.station_code]
        b["name"] = b["name"] or r.station_name
        b["total"] += 1
        b["journeys"].add((r.train_number, r.journey_date))
        if r.is_observed and r.delay_minutes is not None:
            observed_total += 1
            observed_journeys_set.add((r.train_number, r.journey_date))
            b["observed"] += 1
            b["delays"].append(float(r.delay_minutes))
            if r.timing_basis == "reported":
                reported_total += 1
                b["reported"] += 1
            if r.delay_change_minutes is not None:
                if r.delay_change_minutes > 0:
                    b["inc"] += 1
                elif r.delay_change_minutes < 0:
                    b["dec"] += 1
                else:
                    b["same"] += 1

    for code, b in station_buckets.items():
        delays = b["delays"]
        avg_d = round(sum(delays) / len(delays), 2) if delays else None
        med_d = round(statistics.median(delays), 2) if delays else None
        std_d = round(statistics.pstdev(delays), 2) if len(delays) >= 2 else (0.0 if len(delays) == 1 else None)
        comp = round((b["observed"] / b["total"]) * 100.0, 2) if b["total"] else 0.0
        db.add(
            StationImpactAnalytic(
                station_code=code,
                station_name=b["name"],
                total_entries=b["total"],
                observed_count=b["observed"],
                reported_basis_count=b["reported"],
                delay_increases=b["inc"],
                delay_decreases=b["dec"],
                delay_unchanged=b["same"],
                avg_delay_minutes=avg_d,
                median_delay_minutes=med_d,
                std_delay_minutes=std_d,
                affected_journeys=len(b["journeys"]),
                data_completeness_pct=comp,
            )
        )

    db.commit()
    _ensure_model_registry(db, len(observed_journeys_set), reported_total)

    return {
        "unique_runs_processed": len(latest_by_run),
        "duplicate_snapshots_skipped": duplicate_snapshots_skipped,
        "skipped_invalid_records": skipped_invalid_seq,
        "station_entries_stored": inserted,
        "observed_station_entries": observed_total,
        "directly_reported_entries": reported_total,
        "unique_observed_journeys": len(observed_journeys_set),
        "unique_stations_indexed": len(station_buckets),
    }
