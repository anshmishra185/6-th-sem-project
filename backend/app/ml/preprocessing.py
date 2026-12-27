from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Tuple

import pandas as pd

from app.core.timezone_utils import parse_calendar_date

TARGET_COLUMN = "is_delayed"

# Strictly excluded from prediction inputs (IDs, raw date string, and target/leakage columns)
EXCLUDED_COLUMNS = [
    "journey_id",
    "departure_date",
    "primary_delay_cause",  # TRAIN-ONLY LEAKAGE
    "delay_minutes",        # TRAIN-ONLY LEAKAGE (target-derived)
    "is_delayed",           # TARGET
]

CATEGORICAL_FEATURES: List[str] = [
    "train_number",
    "train_type",
    "season",
    "zone",
    "zone_abbr",
    "source_station_category",
    "destination_station_category",
    "traction_type",
]

NUMERIC_FEATURES: List[str] = [
    "year",
    "month",
    "day_of_week",
    "departure_hour",
    "is_weekend",
    "is_night_departure",
    "is_peak_hour",
    "is_festival_season",
    "distance_km",
    "num_scheduled_stops",
    "scheduled_travel_hours",
    "track_doubled",
    "is_hdn_route",
    "is_electrified",
    "psr_count",
    "is_circular_route",
    "is_monsoon_season",
    "is_fog_risk",
    "fog_risk_score",
    "zone_fog_index",
    "zone_congestion_index",
    "season_severity_score",
    "loco_age_years",
    "coach_age_years",
    "has_lhb_coaches",
    "is_rake_shared",
    "maintenance_score",
    "seat_utilisation_pct",
    "is_overloaded",
    "late_incoming_rake",
    "is_special_train",
    "route_historical_ontime_pct",
]

FEATURE_COLUMNS: List[str] = CATEGORICAL_FEATURES + NUMERIC_FEATURES

DAY_TO_INT = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
    "sunday": 6,
}

SEASON_MAP = {
    "winter": "Winter/Fog",
    "winter/fog": "Winter/Fog",
    "summer": "Summer",
    "pre-monsoon": "Pre-Monsoon",
    "monsoon": "Monsoon",
    "post-monsoon": "Post-Monsoon",
    "autumn": "Autumn",
}


def compute_training_defaults(train_df: pd.DataFrame) -> Dict[str, Any]:
    """Compute imputation defaults strictly from the TRAINING split only."""
    defaults: Dict[str, Any] = {}
    for col in CATEGORICAL_FEATURES:
        mode_series = train_df[col].dropna().astype(str).str.strip()
        mode_series = mode_series[mode_series != ""]
        defaults[col] = str(mode_series.mode().iloc[0]) if not mode_series.empty else "Unknown"
    for col in NUMERIC_FEATURES:
        med = pd.to_numeric(train_df[col], errors="coerce").median()
        defaults[col] = float(med) if pd.notna(med) else 0.0
    return defaults


def compute_zone_lookup(train_df: pd.DataFrame) -> Dict[str, Dict[str, Any]]:
    """Capture zone-level medians strictly from training data for form-based inference."""
    lookup: Dict[str, Dict[str, Any]] = {}
    if "zone_abbr" not in train_df.columns:
        return lookup
    grouped = train_df.groupby("zone_abbr", dropna=True)
    for abbr, grp in grouped:
        zone_names = grp["zone"].dropna().astype(str)
        lookup[str(abbr).strip().upper()] = {
            "zone": str(zone_names.mode().iloc[0]) if not zone_names.empty else str(abbr),
            "zone_fog_index": float(pd.to_numeric(grp["zone_fog_index"], errors="coerce").median() or 0.0),
            "zone_congestion_index": float(pd.to_numeric(grp["zone_congestion_index"], errors="coerce").median() or 0.0),
        }
    return lookup


def preprocess_dataframe(
    df: pd.DataFrame,
    defaults: Dict[str, Any],
) -> pd.DataFrame:
    """Apply identical deterministic transformations for training, validation, test, and inference."""
    out = pd.DataFrame(index=df.index)
    for col in CATEGORICAL_FEATURES:
        if col in df.columns:
            series = df[col].fillna(defaults.get(col, "Unknown")).astype(str).str.strip()
            series = series.replace("", defaults.get(col, "Unknown"))
            out[col] = series
        else:
            out[col] = str(defaults.get(col, "Unknown"))

    for col in NUMERIC_FEATURES:
        if col in df.columns:
            out[col] = pd.to_numeric(df[col], errors="coerce").fillna(float(defaults.get(col, 0.0)))
        else:
            out[col] = float(defaults.get(col, 0.0))

    return out[FEATURE_COLUMNS]


def map_frontend_form_to_features(
    payload: Dict[str, Any],
    defaults: Dict[str, Any],
    zone_lookup: Dict[str, Dict[str, Any]],
) -> Tuple[Dict[str, Any], List[str]]:
    """
    Accepts either:
    1) Canonical nested format: { "features": { ...dataset columns... } }
    2) Existing RailAI React form payload: { train_number, departure_date, departure_hour, ... }

    Returns (mapped_feature_dict, list_of_imputed_training_default_fields).
    """
    if isinstance(payload.get("features"), dict):
        raw = dict(payload["features"])
    else:
        raw = dict(payload)

    mapped: Dict[str, Any] = {}
    imputed: List[str] = []

    # Direct matches first
    for col in FEATURE_COLUMNS:
        if col in raw and raw[col] is not None and raw[col] != "":
            mapped[col] = raw[col]

    # Map existing frontend PredictionForm field aliases when direct columns aren't supplied
    if "departure_date" in raw and raw["departure_date"]:
        dt = parse_calendar_date(str(raw["departure_date"]), field_name="departure_date")
        if dt is not None:
            mapped.setdefault("year", dt.year)
            mapped.setdefault("month", dt.month)
            mapped.setdefault("day_of_week", dt.weekday())

    if "day_of_week" in raw and isinstance(raw["day_of_week"], str):
        d_int = DAY_TO_INT.get(raw["day_of_week"].strip().lower())
        if d_int is not None:
            mapped["day_of_week"] = d_int

    if "season" in raw and isinstance(raw["season"], str):
        mapped["season"] = SEASON_MAP.get(raw["season"].strip().lower(), raw["season"])

    if "zone" in raw and "zone_abbr" not in mapped:
        z_str = str(raw["zone"]).strip()
        if len(z_str) <= 5:
            z_abbr = z_str.upper()
            mapped["zone_abbr"] = z_abbr
            z_info = zone_lookup.get(z_abbr)
            if z_info:
                mapped["zone"] = z_info["zone"]
                mapped.setdefault("zone_fog_index", z_info["zone_fog_index"])
                mapped.setdefault("zone_congestion_index", z_info["zone_congestion_index"])
            else:
                mapped["zone"] = defaults.get("zone", z_abbr)

    if "scheduled_stops" in raw and "num_scheduled_stops" not in mapped:
        mapped["num_scheduled_stops"] = raw["scheduled_stops"]

    if "incoming_rake_status" in raw and "late_incoming_rake" not in mapped:
        status_str = str(raw["incoming_rake_status"]).strip().lower()
        if "delayed" in status_str:
            mapped["late_incoming_rake"] = 1
        elif "on time" in status_str:
            mapped["late_incoming_rake"] = 0

    # Derive simple deterministic calendar flags from supplied date/hour
    hour = mapped.get("departure_hour")
    if hour is not None:
        try:
            h_int = int(float(hour))
            mapped.setdefault("is_night_departure", 1 if (h_int >= 22 or h_int <= 4) else 0)
            mapped.setdefault("is_peak_hour", 1 if (6 <= h_int <= 8 or 17 <= h_int <= 20) else 0)
        except (TypeError, ValueError):
            pass  # Handled cleanly as HTTP 400 by inference_service validation

    dow = mapped.get("day_of_week")
    if dow is not None and not isinstance(dow, str):
        try:
            mapped.setdefault("is_weekend", 1 if int(float(dow)) in (5, 6) else 0)
        except (TypeError, ValueError):
            pass

    month = mapped.get("month")
    if month is not None:
        try:
            m_int = int(float(month))
            mapped.setdefault("is_monsoon_season", 1 if 6 <= m_int <= 9 else 0)
        except (TypeError, ValueError):
            pass

    # Track any columns filled using training-split defaults (strict transparency!)
    for col in FEATURE_COLUMNS:
        if col not in mapped or mapped[col] is None or mapped[col] == "":
            mapped[col] = defaults.get(col)
            imputed.append(col)

    return mapped, imputed
