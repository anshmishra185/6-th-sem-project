# RailAI 2.0 — Kaggle Dataset Analysis

**Generated:** 2026-12-24T15:20:40.382408+00:00  
**Source File:** `C:\Users\Ansh Mishra\OneDrive\Desktop\indian-railways-predict-train-delay\ir_train.csv`  
**Test File Columns:** 42 (no target columns)

## Dataset Overview
- **Total Training Rows:** 1,500,000
- **Total Columns (Train CSV):** 45
- **Exact Duplicate Rows:** 0
- **Duplicate `journey_id`:** 0
- **Columns With Missing Values:** 0 (None)

## Classification Target
- **Target Column:** `is_delayed` (binary: `1` = arrived > 15 min late, `0` = on time)
- **Class Distribution:**
  - `0` (On Time): **421,671** (28.11%)
  - `1` (Delayed): **1,078,329** (71.89%)

## Rows by Year (Chronological Split Basis)
- **2018:** 213,861 rows
- **2019:** 214,095 rows
- **2020:** 214,236 rows
- **2021:** 213,670 rows
- **2022:** 214,353 rows
- **2023:** 215,538 rows
- **2024:** 214,247 rows

## Target Leakage & Excluded Columns
The following columns are **strictly excluded** from CatBoost model inputs:
- `journey_id`: unique row identifier
- `departure_date`: decomposed into calendar features (`year`, `month`, `day_of_week`, `departure_hour`, `season`)
- `primary_delay_cause`: **train-set-only target leakage**
- `delay_minutes`: **train-set-only target leakage** (target `is_delayed` is directly derived from it)
- `is_delayed`: target label

> **Transparency Note:** `route_historical_ontime_pct` is present in both `ir_train.csv` and `ir_test.csv` per the official Kaggle competition data dictionary ("based on past data"). It is retained for schema parity with the competition test set.

## Selected Input Features (40 total)
- **Categorical (8):** `train_number`, `train_type`, `season`, `zone`, `zone_abbr`, `source_station_category`, `destination_station_category`, `traction_type`
- **Numerical / Binary (32):** `year`, `month`, `day_of_week`, `departure_hour`, `is_weekend`, `is_night_departure`, `is_peak_hour`, `is_festival_season`, `distance_km`, `num_scheduled_stops`, `scheduled_travel_hours`, `track_doubled`, `is_hdn_route`, `is_electrified`, `psr_count`, `is_circular_route`, `is_monsoon_season`, `is_fog_risk`, `fog_risk_score`, `zone_fog_index`, `zone_congestion_index`, `season_severity_score`, `loco_age_years`, `coach_age_years`, `has_lhb_coaches`, `is_rake_shared`, `maintenance_score`, `seat_utilisation_pct`, `is_overloaded`, `late_incoming_rake`, `is_special_train`, `route_historical_ontime_pct`
