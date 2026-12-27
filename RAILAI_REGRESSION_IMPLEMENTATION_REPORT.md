# RailAI 2.0 — Phase 2: Delay Duration Regression Implementation Report

**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Date:** 25-12-2026  
**Scope:** End-to-end design, training, evaluation, FastAPI integration, database migration, and React frontend integration of three independent delay-duration regression models (**CatBoostRegressor v1.0**, **XGBoostRegressor v1.0**, **LightGBMRegressor v1.0**) predicting continuous delay duration in **minutes** — while preserving all existing classification models, APIs, UI design, logos, and GSAP animations.

---

## 1. Project Architecture

| Layer | File(s) | Purpose |
| --- | --- | --- |
| Training Script | `backend/scripts/train_regressors.py` | Reproducible zero-leakage training & evaluation across all 3 regressors on the exact same 250k/60k/214,247 chronological split |
| Training Guide | `backend/REGRESSION_TRAINING_GUIDE.md` | Step-by-step retraining, migration, startup, and testing instructions |
| Model Artifacts | `backend/trained_models/*_regressor*`, `*_regression_metadata.json`, `*_regression_feature_schema.json` | 3 completely isolated model packages (zero overlap with classifiers) |
| Loaders | `backend/app/ml/regression/model_loader.py` | Singleton loaders for CatBoost, XGBoost (+ encoder), and LightGBM regressors with graceful unavailable handling |
| Inference | `backend/app/ml/regression/inference_service.py` | Isolated per-model preprocessing, strict validation, `>= 0` min clamping, UTC `+00:00` + IST timestamps, zero leaked paths |
| Coordinator | `backend/app/ml/regression/service.py` | Registry listing, head-to-head comparison, balanced best-regressor selection, unified inference, DB persistence |
| REST API | `backend/app/api/routes/regression.py`, `predictions.py` (`/api/predict/duration`) | Complete `/api/regression/*` endpoints + live `/api/predict/duration` integration |
| Database | `backend/app/database/models.py`, `alembic/versions/0003_regression_predictions.py` | Reuses `model_registry` (`task='regression'`) + adds `regression_predictions` table (`observed_delay_minutes` strictly `NULL`) |
| Frontend API | `src/services/regressionApi.ts`, `src/services/predictionService.ts` | Typed Axios client + `predictDuration(payload, model)` |
| Frontend UI | `src/pages/DelayForecast.tsx`, `src/components/regression/RegressionCentreSection.tsx`, `src/pages/ModelPerformance.tsx` | Regression model selector + dedicated Multi-Model Regression section (MAE/RMSE/R²/Median AE, scatter & residual plots) |

---

## 2. Dataset & Target Validation (`ir_train.csv`)

- **Validated target column:** `delay_minutes` (`int64`, **minutes** — *"Actual delay at destination in minutes (0 if on time)"*).
- **Quality:** `1,500,000` rows, `0` nulls, `0` negative values, min `0`, max `579` min.
- **Distribution (strongly bimodal):**
  - Mean: `97.73` min | Median: `111.0` min | Std: `66.17` min | Zero count: `28,003`.
  - When `is_delayed == 0` (`421,671` rows, `28.11%`): `0` to `14` min (mean `7.00` min).
  - When `is_delayed == 1` (`1,078,329` rows, `71.89%`): `37` to `579` min (mean `133.21` min).
  - Quantiles: `p01=0`, `p05=2`, `p25=13`, `p50=111`, `p75=140`, `p90=173`, `p95=197`, `p99=254`, `p99.9=336` min (`>360` min: `755` rows — retained honestly as long-haul tail delays).
- **Target gap note:** Because `is_delayed` separates `0–14 min` from `37–579 min` with no rows in `15–36 min`, pre-departure regression exhibits substantial irreducible variance around the delayed vs on-time threshold.

---

## 3. Data Leakage Prevention & Splits

- **Prediction point:** Scheduled pre-departure (identical to Phase 1 classification models).
- **Features used (`40` exact):** Same `8` categorical + `32` numerical/binary features from `app/ml/preprocessing.py`.
- **Strictly excluded columns:** `journey_id`, `departure_date`, `primary_delay_cause` (post-outcome leakage), **`is_delayed` (target-derived binary label)**, and `delay_minutes` (target).
- **Chronological split (identical across all 3 regressors):**
  - **Train:** `2018–2022` (most recent `250,000` rows)
  - **Validation:** `2023` (most recent `60,000` rows — early stopping)
  - **Held-Out Test:** `2024` (all **`214,247`** rows)
- All imputation defaults, zone lookup medians, XGBoost `OrdinalEncoder`, and LightGBM categorical levels were fitted **strictly on Train only**.

---

## 4. Model Configurations & Saved Artifacts

| Model | Key Hyperparameters | Best Iter | Train Time | Artifacts (`backend/trained_models/`) |
| --- | --- | ---: | ---: | --- |
| **CatBoostRegressor v1.0** | `loss_function='RMSE'`, `lr=0.06`, `depth=6`, `iterations=1000`, `es=60` | 992 | 260.29 s | `catboost_regressor.cbm`, `catboost_regression_metadata.json`, `catboost_regression_feature_schema.json` |
| **XGBoostRegressor v1.0** | `objective='reg:squarederror'`, `lr=0.05`, `max_depth=6`, `subsample=0.8`, `colsample=0.8`, `tree_method='hist'`, `es=50` | 386 | 10.39 s | `xgboost_regressor.json`, `xgboost_regression_encoder.joblib`, `xgboost_regression_metadata.json`, `xgboost_regression_feature_schema.json` |
| **LightGBMRegressor v1.0** | `objective='regression'`, `lr=0.05`, `num_leaves=63`, `subsample=0.8`, `colsample=0.8`, `min_child_samples=40`, `es=50` | 103 | 9.32 s | `lightgbm_regressor.txt`, `lightgbm_regression_metadata.json`, `lightgbm_regression_feature_schema.json` |

---

## 5. Actual Held-Out 2024 Evaluation Metrics (`n = 214,247`)

| Model | MAE (min) ↓ | RMSE (min) ↓ | R² ↑ | Median AE (min) ↓ | Within ±15m | Within ±30m | Within ±60m | Over 60m Error | Mean Pred vs Actual | Batch Inf (214k) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **CatBoostRegressor v1.0** | **33.757** | **46.390** | **0.5075** | 24.521 | **32.31%** | **59.19%** | **83.04%** | **16.96%** | `97.44` vs `97.70` | 831.3 ms |
| **XGBoostRegressor v1.0** | 34.027 | 46.575 | 0.5035 | 24.780 | 31.98% | 58.57% | 82.82% | 17.18% | `97.88` vs `97.70` | **263.6 ms** |
| **LightGBMRegressor v1.0** | 34.275 | 47.014 | 0.4941 | **24.396** | 31.92% | 59.15% | 82.44% | 17.56% | `97.66` vs `97.70` | 805.5 ms |

### Metric Interpretation
- **Lower MAE / RMSE / Median AE is generally better** (smaller prediction error in minutes).
- **Higher R² is generally better** (`R²` can be negative on poor fits). Compared against a naive mean baseline (`std ≈ 66.17 min`), all three regressors reduce RMSE by **`~20 minutes (~30%)`** with near-zero mean bias (`mean residual` between `-0.18` and `+0.26` min).
- **Balanced selection leader:** `CatBoostRegressor v1.0` (`score: 0.9000` weighted across `35% RMSE`, `35% MAE`, `20% R²`, `10% speed`), though `LightGBMRegressor` leads `Median AE` (`24.396 min`) and `XGBoostRegressor` leads inference latency (`263.6 ms` — ~3.1× faster than CatBoost).

### Generalization & Overfitting Check
| Model | Train RMSE / R² | Val 2023 RMSE / R² | Test 2024 RMSE / R² | Train–Test R² Gap | Residual Mean / Std / p05–p95 |
| --- | --- | --- | --- | ---: | --- |
| CatBoostRegressor | `46.393` / `0.5138` | `48.656` / `0.4863` | `46.390` / `0.5075` | `0.0063` | `+0.258` / `46.389` / `-73.22 to +82.62m` |
| XGBoostRegressor | `45.708` / `0.5280` | `48.816` / `0.4829` | `46.575` / `0.5035` | `0.0245` | `-0.175` / `46.575` / `-73.96 to +82.16m` |
| LightGBMRegressor | `45.076` / `0.5410` | `49.289` / `0.4728` | `47.014` / `0.4941` | `0.0469` | `+0.043` / `47.014` / `-76.28 to +82.71m` |

**Top 3 Feature Importances:**
- CatBoost: `late_incoming_rake` (`34.56`), `route_historical_ontime_pct` (`13.31`), `train_type` (`10.94`).
- XGBoost: `late_incoming_rake` (`0.3844`), `season_severity_score` (`0.1311`), `season` (`0.0730`).
- LightGBM (split counts): `train_number` (`2507`), `train_type` (`744`), `route_historical_ontime_pct` (`363`).

---

## 6. FastAPI Endpoints Implemented & Verified Live

| Method | Endpoint | HTTP | Purpose |
| --- | --- | ---: | --- |
| GET | `/api/regression/models` | 200 | All 3 regressors with verified held-out metrics & DB sync |
| GET | `/api/regression/models/status` | 200 | Loading, validation status & `trained_at_ist` |
| GET | `/api/regression/models/comparison` | 200 | MAE/RMSE/R²/Median AE, metric leaders, `180`-pt scatter & `12`-bin residual histograms |
| GET | `/api/regression/health` | 200 | Subsystem health (`status: "ok"`, `3/3` loaded) |
| GET | `/api/regression/predictions` | 200 | Persisted regression history (`observed_delay_minutes: null`) |
| POST | `/api/regression/catboost/predict` | 200 | CatBoostRegressor inference (`minutes`) |
| POST | `/api/regression/xgboost/predict` | 200 | XGBoostRegressor inference (`minutes`) |
| POST | `/api/regression/lightgbm/predict` | 200 | LightGBMRegressor inference (`minutes`) |
| POST | `/api/regression/predict` | 200 | Unified dispatch (`catboost \| xgboost \| lightgbm \| best`) |
| POST | `/api/predict/duration` | 200 | Upgraded from `503` placeholder to live regression inference |

---

## 7. Live Synthetic Inference Probe (`SYNTHETIC TEST DATA — NOT LIVE RAILWAY DATA`)

| Scenario | CatBoost Regressor | XGBoost Regressor | LightGBM Regressor | `best` (`balanced`) |
| --- | ---: | ---: | ---: | ---: |
| Case A (`ECR`, `Winter`, `12394`, `17:00`, `Delayed 30-60m` rake) | **147.0 min** (`7.12 ms`) | **131.0 min** (`3.66 ms`) | **133.9 min** (`8.45 ms`) | **147.0 min** (CatBoost) |
| Case B (`NR`, `Summer`, `12002`, `06:00`, `On Time` rake) | **60.9 min** (`2.91 ms`) | **82.2 min** (`2.47 ms`) | **69.1 min** (`9.36 ms`) | **60.9 min** (CatBoost) |

All outputs returned `timestamp` in UTC (`+00:00`), `timestamp_ist` (`25-12-2026 21:19`), `prediction_type: "regression"`, `unit: "minutes"`, zero leaked file paths, and persisted into `regression_predictions` with `observed_delay_minutes: null`.

---

## 8. Database Integration

- **Alembic revision:** `0003_regression_predictions` (head; migrated cleanly from `0002_model_registry`).
- **`model_registry` (`6` rows total):**
  - Classification: `catboost`, `xgboost`, `lightgbm` (`task='classification'`, `Loaded`, `v1.0`)
  - Regression: `catboost-reg`, `xgboost-reg`, `lightgbm-reg` (`task='regression'`, `Loaded`, `v1.0`)
- **`regression_predictions`:** Persists predictions with `observed_delay_minutes` strictly `NULL` (`19` live probe rows recorded).
- **PostgreSQL 16 live server:** Not running locally on port `5432` (verified on SQLite dev DB with identical SQLAlchemy/Alembic schema).

---

## 9. Frontend Integration

- **`DelayForecast.tsx` (`/delay-forecast`):** Added 4-option Regression Model Selector (`Best Validated`, `CatBoost Regressor`, `XGBoost Regressor`, `LightGBM Regressor`), `ESTIMATED PREDICTION — REGRESSION` badge, `±1 RMSE ref` indicator, and clean error/unavailable states while keeping `DelayForecastLogo`, `CircularGauge`, and no IST labels on departure/arrival times.
- **`ModelPerformance.tsx` (`/models`):** Extended with `RegressionCentreSection.tsx` (strictly separated from classification metrics): 3 regressor cards, MAE/RMSE/Median AE chart, R² chart, model-selectable **Actual vs Predicted scatter plot** (`180` real 2024 points), and **Residual Distribution histogram** (`12` bins).

---

## 10. Verification Results

- **Existing Classifier Preservation (SHA-256):** All 4 classification files (`catboost_delay_classifier.cbm`, `xgboost_delay_classifier.json`, `xgboost_encoder.joblib`, `lightgbm_delay_classifier.txt`) matched their original SHA-256 checksums (`true`).
- **Backend `pytest -v`:** **`27 passed, 4 warnings in 14.70s`** (exit code `0`). Updated `tests/test_api.py::test_prediction_and_model_placeholders` since `/api/predict/duration` is now live.
- **Error-handling probes:** Invalid model → HTTP `422`, invalid non-leap date (`2025-02-29`) → HTTP `400`, invalid hour (`25`) → HTTP `400`.
- **Frontend build (`npm run build`):** Exit code `0` (`tsc -b && vite build`, `2746 modules transformed`, `29.99s`).
- **Backend restart & auto-load:** Live FastAPI (`PID 44616`) auto-loaded all 3 classifiers + all 3 regressors cleanly on startup.
- **Known Limitations:**
  - `±1 RMSE ref` shown in `/delay-forecast` is an indicative residual spread, **not** a calibrated conformal prediction interval (scheduled for Reliability phase).
  - Bimodal `delay_minutes` gap (`15–36 min`) limits single-stage pre-departure `R²` to `~0.51`; a future two-stage hurdle model (`P(delayed) × E[delay | delayed]`) can improve tail precision further.
  - Interactive Chrome DevTools visual check was not automated (`DevToolsActivePort` disabled on host).
  - Pre-existing non-blocking warnings: 4 pytest warnings (Starlette `httpx` + LightGBM `Pandas4Warning`); Vite `> 500 kB` chunk advisory.

---

## 11. Running the Regression System

See [backend/REGRESSION_TRAINING_GUIDE.md](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/REGRESSION_TRAINING_GUIDE.md) for retraining and setup steps.

- **Delay Duration Forecast UI:** http://localhost:5173/delay-forecast
- **Multi-Model Intelligence Centre (Classification + Regression):** http://localhost:5173/models
- **Backend FastAPI Swagger:** http://127.0.0.1:8000/docs
