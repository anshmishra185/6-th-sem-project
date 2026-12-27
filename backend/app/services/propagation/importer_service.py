from __future__ import annotations

import csv
import io
import json
from collections import defaultdict
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.timezone_utils import format_ist_datetime, parse_calendar_date, utc_now
from app.database.models import ImportedPropagationDataset, PropagationObservation
from app.services.live_railway.validators import sanitize_delay_minutes, validate_station_code, validate_train_number
from app.services.propagation.data_pipeline import sync_observations_from_live

REQUIRED_COLUMNS = [
    "train_number",
    "journey_date",
    "station_code",
    "station_sequence",
]
OPTIONAL_COLUMNS = [
    "train_name",
    "station_name",
    "day_number",
    "distance_km",
    "is_stopping",
    "scheduled_arrival",
    "actual_arrival",
    "scheduled_departure",
    "actual_departure",
    "arrival_delay_minutes",
    "departure_delay_minutes",
    "delay_minutes",
    "timing_basis",
    "dwell_minutes",
]


def get_required_schema_doc() -> Dict[str, Any]:
    return {
        "supported_formats": ["csv", "json"],
        "required_columns": REQUIRED_COLUMNS,
        "optional_columns": OPTIONAL_COLUMNS,
        "delay_requirement": "Provide arrival_delay_minutes, departure_delay_minutes, or delay_minutes (at least one timing or delay field per row).",
        "timing_basis_allowed": ["reported", "actual", "estimated", "predicted"],
        "validation_rules": [
            "train_number must be a 4- or 5-digit Indian Railways number.",
            "journey_date must be a valid calendar date (YYYY-MM-DD or DD-MM-YYYY).",
            "station_code must be 2 to 6 letters (uppercased automatically).",
            "station_sequence must be a positive integer unique per (train_number, journey_date).",
            "Delay values must lie within [-120, 4320] minutes.",
            "Rows with missing actual/reported timestamps are NOT treated as directly reported observations.",
            "The uploaded Kaggle 2018-2024 dataset is journey-level only and CANNOT be imported as station-level propagation data.",
        ],
        "example_csv_row": {
            "train_number": "12951",
            "journey_date": "2026-12-20",
            "station_code": "RTM",
            "station_sequence": 5,
            "scheduled_arrival": "2026-12-21T00:15:00+05:30",
            "actual_arrival": "2026-12-21T00:25:00+05:30",
            "arrival_delay_minutes": 10,
            "timing_basis": "reported",
        },
    }


def _parse_bool(val: Any, default: bool = True) -> bool:
    if val is None or val == "":
        return default
    if isinstance(val, bool):
        return val
    return str(val).strip().lower() in ("1", "true", "yes", "y")


class HistoricalPropagationImporter:
    """Strictly validates and imports genuine station-level CSV/JSON historical datasets."""

    def list_imports(self, db: Session) -> Dict[str, Any]:
        rows = list(
            db.execute(select(ImportedPropagationDataset).order_by(desc(ImportedPropagationDataset.imported_at)).limit(30))
            .scalars()
            .all()
        )
        return {
            "count": len(rows),
            "imports": [
                {
                    "id": r.id,
                    "filename": r.filename,
                    "file_format": r.file_format,
                    "rows_received": r.rows_received,
                    "rows_valid": r.rows_valid,
                    "rows_rejected": r.rows_rejected,
                    "duplicates_skipped": r.duplicates_skipped,
                    "journeys_imported": r.journeys_imported,
                    "reported_rows_imported": r.reported_rows_imported,
                    "status": r.status,
                    "validation_report": r.validation_report_json,
                    "imported_at_ist": format_ist_datetime(r.imported_at),
                }
                for r in rows
            ],
        }

    def import_bytes(self, db: Session, filename: str, raw_bytes: bytes) -> Dict[str, Any]:
        lower = (filename or "").lower()
        if lower.endswith(".json"):
            fmt = "json"
            try:
                parsed = json.loads(raw_bytes.decode("utf-8-sig"))
                records = parsed if isinstance(parsed, list) else (parsed.get("records") or parsed.get("rows") or [])
            except Exception as exc:
                raise AppException(f"Invalid JSON file: {exc}", status_code=400, error_code="INVALID_IMPORT_JSON") from exc
            if not isinstance(records, list):
                raise AppException("JSON must be a list of objects (or contain a 'records' array).", status_code=400, error_code="INVALID_IMPORT_JSON")
        elif lower.endswith(".csv"):
            fmt = "csv"
            try:
                text = raw_bytes.decode("utf-8-sig")
                reader = csv.DictReader(io.StringIO(text))
                headers = set(reader.fieldnames or [])
                missing_cols = [c for c in REQUIRED_COLUMNS if c not in headers]
                if missing_cols:
                    raise AppException(
                        f"CSV is missing required station-level columns: {', '.join(missing_cols)}. "
                        "Journey-level datasets (such as Kaggle ir_train.csv) are NOT valid station-level imports.",
                        status_code=400,
                        error_code="MISSING_REQUIRED_COLUMNS",
                        details={"missing_columns": missing_cols, "required_columns": REQUIRED_COLUMNS},
                    )
                records = list(reader)
            except AppException:
                raise
            except Exception as exc:
                raise AppException(f"Invalid CSV file: {exc}", status_code=400, error_code="INVALID_IMPORT_CSV") from exc
        else:
            raise AppException("Only .csv and .json files are supported.", status_code=400, error_code="UNSUPPORTED_FILE_FORMAT")

        if not records:
            raise AppException("Uploaded dataset contains 0 rows.", status_code=400, error_code="EMPTY_IMPORT_FILE")

        errors: List[Dict[str, Any]] = []
        valid_by_run: Dict[Tuple[str, str], List[Dict[str, Any]]] = defaultdict(list)
        seen_in_file = set()
        duplicates = 0

        existing_keys = {
            (r[0], r[1], r[2])
            for r in db.execute(
                select(
                    PropagationObservation.train_number,
                    PropagationObservation.journey_date,
                    PropagationObservation.station_sequence,
                )
            ).all()
        }

        for idx, rec in enumerate(records, start=1):
            if not isinstance(rec, dict):
                errors.append({"row": idx, "reason": "Row is not a valid object."})
                continue
            try:
                tnum = validate_train_number(str(rec.get("train_number", "")))
                jdate_obj = parse_calendar_date(str(rec.get("journey_date", "")), field_name="journey_date")
                if not jdate_obj:
                    raise ValueError("Missing journey_date")
                jdate = jdate_obj.isoformat()
                scode = validate_station_code(str(rec.get("station_code", "")))
                seq = int(str(rec.get("station_sequence", "")).strip())
                if seq <= 0:
                    raise ValueError("station_sequence must be positive")
            except Exception as exc:
                errors.append({"row": idx, "reason": str(exc)})
                continue

            key = (tnum, jdate, seq)
            if key in seen_in_file or key in existing_keys:
                duplicates += 1
                continue
            seen_in_file.add(key)

            arr_d = sanitize_delay_minutes(rec.get("arrival_delay_minutes"))
            dep_d = sanitize_delay_minutes(rec.get("departure_delay_minutes"))
            gen_d = sanitize_delay_minutes(rec.get("delay_minutes"))
            delay = arr_d if arr_d is not None else (dep_d if dep_d is not None else gen_d)

            has_actual_arr = bool(str(rec.get("actual_arrival") or "").strip())
            has_actual_dep = bool(str(rec.get("actual_departure") or "").strip())
            raw_basis = str(rec.get("timing_basis") or "").strip().lower()
            basis = "reported" if raw_basis in ("reported", "actual") else (raw_basis if raw_basis in ("estimated", "predicted") else ("reported" if (has_actual_arr or has_actual_dep) else "estimated"))
            is_obs = (has_actual_arr or has_actual_dep or basis == "reported") and (delay is not None)

            if delay is None and not (rec.get("scheduled_arrival") or rec.get("scheduled_departure") or has_actual_arr or has_actual_dep):
                errors.append({"row": idx, "reason": "Row lacks both timestamps and delay values."})
                continue

            valid_by_run[(tnum, jdate)].append(
                {
                    "train_number": tnum,
                    "train_name": str(rec["train_name"]).strip() if rec.get("train_name") else None,
                    "journey_date": jdate,
                    "station_code": scode,
                    "station_name": str(rec["station_name"]).strip() if rec.get("station_name") else None,
                    "station_sequence": seq,
                    "day_number": int(rec["day_number"]) if rec.get("day_number") not in (None, "") else None,
                    "distance_km": float(rec["distance_km"]) if rec.get("distance_km") not in (None, "") else None,
                    "is_stopping": _parse_bool(rec.get("is_stopping"), default=True),
                    "has_arrived": has_actual_arr or is_obs,
                    "has_departed": has_actual_dep or is_obs,
                    "timing_basis": basis,
                    "scheduled_arrival": str(rec["scheduled_arrival"]).strip() if rec.get("scheduled_arrival") else None,
                    "observed_arrival": str(rec["actual_arrival"]).strip() if has_actual_arr else None,
                    "scheduled_departure": str(rec["scheduled_departure"]).strip() if rec.get("scheduled_departure") else None,
                    "observed_departure": str(rec["actual_departure"]).strip() if has_actual_dep else None,
                    "arrival_delay_minutes": arr_d,
                    "departure_delay_minutes": dep_d,
                    "delay_minutes": delay,
                    "dwell_minutes": float(rec["dwell_minutes"]) if rec.get("dwell_minutes") not in (None, "") else None,
                    "data_source": f"imported_{fmt}",
                    "is_observed": is_obs,
                }
            )

        rows_valid = 0
        reported_imported = 0
        for (tnum, jdate), items in valid_by_run.items():
            items.sort(key=lambda x: x["station_sequence"])
            prev_delay: Optional[float] = None
            for it in items:
                p_d = None
                chg = None
                if it["is_observed"] and it["delay_minutes"] is not None:
                    if prev_delay is not None:
                        p_d = prev_delay
                        chg = round(it["delay_minutes"] - prev_delay, 2)
                    prev_delay = it["delay_minutes"]
                    if it["timing_basis"] == "reported":
                        reported_imported += 1
                else:
                    prev_delay = None
                db.add(
                    PropagationObservation(
                        **it,
                        previous_station_delay_minutes=p_d,
                        delay_change_minutes=chg,
                        retrieved_at=utc_now(),
                    )
                )
                rows_valid += 1

        status = "VALID" if (rows_valid > 0 and not errors) else ("PARTIAL" if rows_valid > 0 else "FAILED")
        report = {
            "rows_received": len(records),
            "rows_valid": rows_valid,
            "rows_rejected": len(errors),
            "duplicates_skipped": duplicates,
            "journeys_imported": len(valid_by_run),
            "reported_rows_imported": reported_imported,
            "sample_errors": errors[:15],
        }
        audit_row = ImportedPropagationDataset(
            filename=filename,
            file_format=fmt,
            rows_received=len(records),
            rows_valid=rows_valid,
            rows_rejected=len(errors),
            duplicates_skipped=duplicates,
            journeys_imported=len(valid_by_run),
            reported_rows_imported=reported_imported,
            status=status,
            validation_report_json=report,
        )
        db.add(audit_row)
        db.commit()
        db.refresh(audit_row)

        if rows_valid > 0:
            sync_observations_from_live(db)

        return {
            "id": audit_row.id,
            "filename": filename,
            "file_format": fmt,
            "status": status,
            **report,
            "imported_at_ist": format_ist_datetime(audit_row.imported_at),
        }
