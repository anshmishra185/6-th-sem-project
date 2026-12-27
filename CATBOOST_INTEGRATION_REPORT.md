# RailAI 2.0 — First Real AI Model Integration Report (`CatBoostClassifier`)

**Completed:** 2026-12-24  
**Scope:** **ONLY `CatBoostClassifier`** (no XGBoost, LightGBM, regression, SHAP, neural networks, or UI redesign).

---

## 1. Dataset Information
- **Source:** Kaggle `indian-railways-predict-train-delay` (`ir_train.csv`, 337 MB, preserved unmodified)
- **Total Training CSV Rows:** `1,500,000`
- **Total Columns:** `45` (train CSV) / `42` (test CSV)
- **Exact Duplicate Rows:** `0`
- **Classification Target:** `is_delayed` (`1` = arrived > 15 min late, `0` = on time)
  - `0` (On Time): `421,671` (`28.11%`)
  - `1` (Delayed): `1,078,329` (`71.89%`)
- **Year Distribution:** `2018: 213,861`, `2019: 214,095`, `2020: 214,236`, `2021: 213,670`, `2022: 214,353`, `2023: 215,538`, `2024: 214,247`
- **Excluded / Leakage Columns:** `journey_id`, `departure_date`, `primary_delay_cause` (train-only leakage), `delay_minutes` (train-only target-derived leakage), `is_delayed` (target).
- **Analysis Report:** `backend/reports/dataset_analysis.md`

---

## 2. Chronological Split & Preprocessing
- **Split Strategy:** Strict chronological split (`Train: 2018–2022`, `Validation: 2023`, `Held-Out Test: 2024`)
- **Train Rows Used:** `250,000` (most recent from `1,070,215` `2018–2022` rows)
- **Validation Rows Used (`2023`):** `60,000` (of `215,538`)
- **Test Rows Used (`2024`):** `60,000` (of `214,247`)
- **Features Used:** `40` (`8` categorical + `32` numerical/binary)
  - Categorical: `train_number`, `train_type`, `season`, `zone`, `zone_abbr`, `source_station_category`, `destination_station_category`, `traction_type`
  - Numerical/binary: `year`, `month`, `day_of_week`, `departure_hour`, `is_weekend`, `is_night_departure`, `is_peak_hour`, `is_festival_season`, `distance_km`, `num_scheduled_stops`, `scheduled_travel_hours`, `track_doubled`, `is_hdn_route`, `is_electrified`, `psr_count`, `is_circular_route`, `is_monsoon_season`, `is_fog_risk`, `fog_risk_score`, `zone_fog_index`, `zone_congestion_index`, `season_severity_score`, `loco_age_years`, `coach_age_years`, `has_lhb_coaches`, `is_rake_shared`, `maintenance_score`, `seat_utilisation_pct`, `is_overloaded`, `late_incoming_rake`, `is_special_train`, `route_historical_ontime_pct`
- **Leakage Prevention:** Imputation defaults (modes/medians) and zone lookup medians were computed strictly on the training split only and persisted inside `model_metadata.json`. Identical transformation logic (`app/ml/preprocessing.py`) is used during both training and inference.

---

## 3. Model Configuration & Real Evaluation Metrics
- **Algorithm:** `CatBoostClassifier` v1.0 (`catboost==1.2.10`)
- **Key Parameters:** `iterations=450`, `learning_rate=0.06`, `depth=6`, `loss_function="Logloss"`, `eval_metric="AUC"`, `auto_class_weights="Balanced"`, `early_stopping_rounds=45`, `random_seed=42`
- **Best Iteration:** `448`

| Metric | Validation (`2023`, 60k rows) | Held-Out Test (`2024`, 60k rows) |
|---|---|---|
| **Accuracy** | **0.8379** | **0.8368** |
| **Precision** | **0.9349** | **0.9348** |
| **Recall** | **0.8321** | **0.8310** |
| **F1 Score** | **0.8805** | **0.8798** |
| **ROC-AUC** | **0.9235** | **0.9224** |

### Confusion Matrix (Held-Out Test `2024`)
- True Negative (On Time): `14,348`
- False Positive: `2,502`
- False Negative: `7,292`
- True Positive (Delayed): `35,858`

### Saved Artifacts
- Trained Model: `backend/trained_models/catboost_delay_classifier.cbm`
- Model Metadata & Feature Defaults: `backend/trained_models/model_metadata.json`
- Training Report: `backend/reports/catboost_training_report.md`
- Dataset Analysis Report: `backend/reports/dataset_analysis.md`

---

## 4. Backend & Frontend Integration
- **Inference & Loader Architecture:** `backend/app/ml/` (`preprocessing.py`, `model_metadata.py`, `model_loader.py`, `inference_service.py`)
- **Active FastAPI Endpoints:**
  - `POST /api/predict/classification` — Real `CatBoostClassifier` inference (accepts both `{ "features": {...} }` and existing React form payloads; logs prediction to DB)
  - `GET /api/predict/health` — Model readiness status
  - `GET /api/models/status` — Reports `classification: "loaded"`, others `"not_configured"`
  - `GET /api/models/metadata` — Full persisted metadata & feature schema
  - `GET /api/models/metrics` — Serves real CatBoost validation metrics (regression stays `null`)
  - `GET /api/models/comparison` — Serves CatBoost entry only
- **Intentionally Unconfigured Placeholders (HTTP 503):** `POST /api/predict/duration`, `POST /api/predict/complete`, `POST /api/predict/propagation-risk`, SHAP explainability, conformal reliability.
- **React Integration:** Updated `src/services/predictionService.ts` and `src/pages/TrainPrediction.tsx` to call `POST /api/predict/classification` directly and render the real classification outcome, raw uncalibrated predicted probability, model name/version, and timestamp. Zero UI/CSS/logo/GSAP changes made.

---

## 5. Automated & Live Verification
- **Pytest (`pytest -v`):** **PASS — 12 passed, 0 failed** (8 API/DB/dataset tests + 4 CatBoost ML/inference/missing-model tests)
- **Model Reload Verification:** Confirmed fresh FastAPI restart loads `catboost_delay_classifier.cbm` cleanly.
- **Remaining Limitations:**
  1. Probabilities are **raw uncalibrated** model outputs (do not label as calibrated confidence until probability calibration is implemented in a later phase).
  2. Classification only — no delay duration estimate (regression) is computed in this phase.
  3. Existing React form exposes a subset of the 40 dataset features; unprovided columns fall back to training-split medians/modes and the response explicitly reports `imputed_feature_count`.
  4. `route_historical_ontime_pct` is present in both Kaggle train/test CSVs and should be audited if adapting to real-world live deployment.
  5. PostgreSQL is not running locally on port 5432; dev backend uses SQLite (`railai_dev.db`).
