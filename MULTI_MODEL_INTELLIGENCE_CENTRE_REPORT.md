# RailAI 2.0 — Multi-Model Intelligence Centre Report (Phase 4)

**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Date:** 2026-12-25  
**Scope:** Unification of the three independently trained railway delay classification models (`CatBoostClassifier v1.0`, `XGBoostClassifier v1.0`, `LightGBMClassifier v1.0`) behind a unified backend service, REST API, SQLAlchemy registry table, and React dashboard — with zero retraining, zero overwriting of model files, zero regression/SHAP/calibration work in this phase.

---

## 1. Architecture Overview

| Layer | Component | Responsibility |
| --- | --- | --- |
| Trained Artifacts | `backend/trained_models/` | Three isolated, untouched classification models + encoders + metadata JSONs |
| Model Loaders | `model_loader.py`, `xgboost/model_loader.py`, `lightgbm/model_loader.py` | Lazy singleton loaders invoked automatically during FastAPI lifespan startup |
| Unified Service | `backend/app/ml/multi_model_service.py` (`MultiModelService`) | Apples-to-apples metric aggregation, configurable best-model selection, unified inference dispatch, `compare-all` agreement/disagreement engine, DB registry sync |
| REST API | `backend/app/api/routes/multi_model.py`, `model_status.py` | `/api/models/available`, `/api/models/health`, `/api/models/best`, `/api/models/comparison`, `/api/predict/multi-model`, `/api/predict/compare-all` |
| Database | `backend/app/database/models.py` (`ModelRegistryEntry`), `alembic/versions/0002_model_registry.py` | Metadata-only `model_registry` table (no binary model blobs) + existing `prediction_request_logs` |
| Frontend API | `src/services/multiModelApi.ts`, `src/services/predictionService.ts` | Typed Axios client + `ClassificationModelKey = 'catboost' | 'xgboost' | 'lightgbm' | 'best'` |
| Frontend UI | `src/pages/ModelPerformance.tsx`, `src/pages/TrainPrediction.tsx` | Multi-Model Intelligence Centre (`/models`) & `Best Validated` selector option (`/predict`) |

Each model executes its **own isolated preprocessing pipeline** during inference; pipelines are never mixed across models.

---

## 2. Three-Model Verification & Artifact Integrity

SHA-256 checksums were re-verified after all Phase 4 edits and confirm all three trained models remain byte-for-byte untouched:

| Artifact | Path | Size (Bytes) | SHA-256 Verified | Status |
| --- | --- | ---: | --- | --- |
| CatBoost Classifier | `backend/trained_models/catboost_delay_classifier.cbm` | 6,249,692 | `34d3187bf131fa414b4e5eaa1eb9929363ed5289b8ea5159b7c2f7c5d16998ac` (match) | PASS |
| XGBoost Classifier | `backend/trained_models/xgboost_delay_classifier.json` | 2,871,670 | `ef84e0752babae3d4d346a9c861b2afee21a29edbe63a71a53347fe780e7d60e` (match) | PASS |
| XGBoost Encoder | `backend/trained_models/xgboost_encoder.joblib` | 53,313 | `948543b91d137d3b40cd7f09632866edf01cea0931b33b8445357ec407439304` (match) | PASS |
| LightGBM Classifier | `backend/trained_models/lightgbm_delay_classifier.txt` | 1,649,885 | `092977a8fa24d38a8096473c8442cb1d8b37e02c5e22bf56169ce192f27aa92a` (match) | PASS |

### Training & Evaluation Parity Check

- **Dataset:** `ir_train.csv` (`1,500,000` rows, `45` columns, `0` duplicate rows).
- **Target:** `is_delayed` (`0` = `421,671` / `28.11%`, `1` = `1,078,329` / `71.89%`).
- **Features:** Exact same `40`-feature schema across all 3 models (`8` categorical + `32` numerical/binary). Leakage columns (`journey_id`, `departure_date`, `primary_delay_cause`, `delay_minutes`, `is_delayed`) excluded.
- **Split:** Identical chronological split — Train `2018–2022` (250,000 most recent rows), Validation `2023` (60,000 rows), Held-Out Test `2024` (full `214,247` rows).
- **Parity Bug Caught & Fixed in Phase 4:** CatBoost's original `model_metadata.json` stored evaluation metrics on a `60,000`-row 2024 subset (`TN=14348, FP=2502, FN=7292, TP=35858`), whereas XGBoost and LightGBM metadata stored full `214,247`-row metrics. Without modifying any model file or metadata JSON, `MultiModelService.list_models_detailed()` was updated to serve `unified_2024_benchmark_214k` from `lightgbm_metadata.json`'s `three_model_comparison_2024` section so all three models share the exact same `214,247` held-out test records and same-pass batch timing.

---

## 3. Verified Held-Out 2024 Metrics (`n = 214,247` rows)

Source reported by `GET /api/models/comparison`: `unified_2024_benchmark_214k`.

| Model | Test Rows | Accuracy | Precision | Recall | F1-Score | ROC-AUC | Batch Latency (214,247 rows) | Calibration |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **CatBoostClassifier v1.0** | 214,247 | 0.8378 | **0.9351** | 0.8321 | 0.8806 | **0.9233** | 401.7 ms | Uncalibrated (raw) |
| **XGBoostClassifier v1.0** | 214,247 | **0.8392** | 0.9329 | **0.8366** | **0.8821** | 0.9224 | **299.3 ms** | Uncalibrated (raw) |
| **LightGBMClassifier v1.0** | 214,247 | 0.8365 | 0.9307 | 0.8348 | 0.8801 | 0.9190 | 1,086.2 ms | Uncalibrated (raw) |

### Confusion Matrices (`n = 214,247` each)

| Model | TN (On Time → On Time) | FP (On Time → Delayed) | FN (Delayed → On Time) | TP (Delayed → Delayed) | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| CatBoostClassifier v1.0 | 51,290 | 8,892 | 25,868 | 128,197 | 214,247 |
| XGBoostClassifier v1.0 | 50,908 | 9,274 | 25,178 | 128,887 | 214,247 |
| LightGBMClassifier v1.0 | 50,605 | 9,577 | 25,456 | 128,609 | 214,247 |

---

## 4. Metric Leaders & Model Comparison

Reported live by `GET /api/models/comparison`:

- **Accuracy:** `XGBoostClassifier` (`0.8392`)
- **Precision:** `CatBoostClassifier` (`0.9351`)
- **Recall:** `XGBoostClassifier` (`0.8366`)
- **F1-Score:** `XGBoostClassifier` (`0.8821`)
- **ROC-AUC:** `CatBoostClassifier` (`0.9233`)
- **Batch Inference Speed (214,247 rows):** `XGBoostClassifier` (`299.3 ms`)

---

## 5. Best-Model Selection Methodology & Live Results

Configured in `MultiModelService.select_best_model(criterion)`:

- Excludes any model that is not loaded, fails validation, or lacks verified `ROC-AUC` / `F1-score`.
- Never selects based on accuracy alone.
- Explicitly attaches a disclaimer that the winner applies **only to the configured criterion**, not universally.

Live probe results against `GET /api/models/best`:

| Criterion | Formula / Rule | Winner | Score Ranking (`model_key: score`) | HTTP |
| --- | --- | --- | --- | ---: |
| `balanced` | `0.40 × ROC-AUC + 0.40 × F1 + 0.20 × speed_norm` | **XGBoostClassifier v1.0** | `xgboost: 0.9218`, `catboost: 0.8955`, `lightgbm: 0.7196` | 200 |
| `roc_auc` | Highest held-out 2024 ROC-AUC | **CatBoostClassifier v1.0** | `catboost: 0.9233`, `xgboost: 0.9224`, `lightgbm: 0.9190` | 200 |
| `f1_score` | Highest held-out 2024 F1-score | **XGBoostClassifier v1.0** | `xgboost: 0.8821`, `catboost: 0.8806`, `lightgbm: 0.8801` | 200 |
| `speed` | Normalized lowest batch latency (214,247 rows) | **XGBoostClassifier v1.0** | `xgboost: 1.0000`, `catboost: 0.8699`, `lightgbm: 0.0000` | 200 |
| `invalid` | Error handling check | Rejected (`INVALID_CRITERION`) | — | 400 |

---

## 6. REST API Endpoints Verified Live (`http://127.0.0.1:8000`)

| Method | Endpoint | HTTP | Verification Result | Status |
| --- | --- | ---: | --- | --- |
| GET | `/api/models/available` | 200 | `total: 3`, `loaded_count: 3`, all `test_rows: 214247`, `is_calibrated: false` | PASS |
| GET | `/api/models/health` | 200 | `status: "ok"`, all 3 models `loaded: true`, `error: null` | PASS |
| GET | `/api/models/best?criterion=...` | 200 / 400 | Verified all 4 criteria + invalid criterion HTTP 400 | PASS |
| GET | `/api/models/comparison` | 200 | `available: true`, 3 confusion matrices (`214,247` each), `metric_leaders`, `best_selection_reason` | PASS |
| GET | `/api/models/metadata` | 200 | Backward-compatible CatBoost v1.0 metadata returned intact | PASS |
| POST | `/api/predict/multi-model` | 200 / 422 | Tested `best`, `catboost`, `xgboost`, `lightgbm` + invalid key (`unknown_ml` → HTTP 422) | PASS |
| POST | `/api/predict/compare-all` | 200 | Tested 3 synthetic scenarios; all 3 models ran independently with agreement & calibration note | PASS |
| GET | `/api/models/status`, `/api/predict/health` | 200 | CatBoost regression check (`loaded`) | PASS |
| GET | `/api/models/xgboost/status`, `/api/predict/xgboost/health` | 200 | XGBoost regression check (`loaded`) | PASS |
| GET | `/api/models/lightgbm/status`, `/api/predict/lightgbm/health` | 200 | LightGBM regression check (`loaded`) | PASS |

---

## 7. Live Unified Prediction & Compare-All Results

> **Label:** **SYNTHETIC TEST DATA — NOT LIVE RAILWAY DATA**  
> All probabilities below are **raw uncalibrated model outputs** (`is_calibrated_probability: false`). Each request supplied 7 user-facing fields; each model imputed the remaining 25 features from its own training defaults (`imputed_feature_count: 25`).

### `POST /api/predict/multi-model` (`case_A`: `2024-01-15`, train `12394`, hour `17`, month `1`, zone `ECR`, incoming rake `Delayed (30-60m)`, `Winter`)

| Requested `model` | Resolved Model | Class | Raw Probability | Latency (ms) | `best_selection_reason` Included |
| --- | --- | --- | ---: | ---: | --- |
| `best` (`balanced`) | `XGBoostClassifier v1.0` | `Delayed` | `0.7996` (79.96%) | 116.31 ms | Yes |
| `catboost` | `CatBoostClassifier v1.0` | `Delayed` | `0.9069` (90.69%) | 21.21 ms | No |
| `xgboost` | `XGBoostClassifier v1.0` | `Delayed` | `0.7996` (79.96%) | 24.57 ms | No |
| `lightgbm` | `LightGBMClassifier v1.0` | `Delayed` | `0.8837` (88.37%) | 40.81 ms | No |

### `POST /api/predict/compare-all` (3 Synthetic Scenarios)

| Scenario | Input Summary | CatBoost v1.0 | XGBoost v1.0 | LightGBM v1.0 | Agreement |
| --- | --- | --- | --- | --- | --- |
| Case A | `2024-01-15`, `12394`, `17:00`, `ECR`, `Delayed (30-60m)`, `Winter` | `Delayed` (`90.69%`, 37.22 ms) | `Delayed` (`79.96%`, 23.20 ms) | `Delayed` (`88.37%`, 43.79 ms) | Unanimous (3/3 Delayed) |
| Case B | `2024-05-10`, `12002`, `06:00`, `NR`, `On Time`, `Summer` | `On Time` (`20.46%`, 18.07 ms) | `On Time` (`43.78%`, 32.51 ms) | `On Time` (`30.52%`, 45.05 ms) | Unanimous (3/3 On Time) |
| Case C | `2024-11-20`, `12951`, `16:00`, `WR`, `Slightly Delayed (10-30m)`, `Post-Monsoon` | `Delayed` (`71.81%`, 17.81 ms) | `Delayed` (`77.38%`, 31.02 ms) | `Delayed` (`81.75%`, 44.54 ms) | Unanimous (3/3 Delayed) |

Notice how raw probabilities vary substantially across models on identical inputs (e.g., Case B: `20.46%` vs `43.78%` vs `30.52%`), reinforcing why raw probabilities must not be treated as calibrated confidence.

---

## 8. Database Integration

- **Alembic revision:** `0002_model_registry` (head).
- **Tables present (`backend/railai_dev.db`):** `alembic_version`, `api_activity_logs`, `dataset_metadata`, `model_registry`, `prediction_request_logs`, `system_config`, `users`.
- **`model_registry` rows synced on startup (`3` rows, metadata only — no binary blobs):**
  - `id=1`: `catboost` / `CatBoostClassifier v1.0` / `Loaded` / `is_calibrated=0` / `ROC-AUC=0.9233`, `F1=0.8806`, `Acc=0.8378`, `CM=214,247`
  - `id=2`: `xgboost` / `XGBoostClassifier v1.0` / `Loaded` / `is_calibrated=0` / `ROC-AUC=0.9224`, `F1=0.8821`, `Acc=0.8392`, `CM=214,247`
  - `id=3`: `lightgbm` / `LightGBMClassifier v1.0` / `Loaded` / `is_calibrated=0` / `ROC-AUC=0.9190`, `F1=0.8801`, `Acc=0.8365`, `CM=214,247`
- **`prediction_request_logs` count:** `209` persisted rows (includes live `multi-model` and `compare-all` audit entries).
- **PostgreSQL 16 status:** `NOT CONFIGURED` on this local host (port `5432` not running); local dev uses SQLite (`backend/railai_dev.db`), while `backend/docker-compose.yml` provides PostgreSQL 16 configuration.

---

## 9. Frontend Implementation & Build Verification

- **`src/services/multiModelApi.ts`:** Typed Axios client wrapping all Multi-Model endpoints.
- **`src/services/predictionService.ts`:** Extended `ClassificationModelKey` to `'catboost' | 'xgboost' | 'lightgbm' | 'best'` (routing `'best'` to `POST /api/predict/multi-model`).
- **`src/pages/TrainPrediction.tsx`:** Added `Best Validated` selector option alongside `CatBoost v1.0`, `XGBoost v1.0`, `LightGBM v1.0`.
- **`src/pages/ModelPerformance.tsx`:** Full Multi-Model Intelligence Centre preserving `MultiModelVisual`, `ChartCard`, `Badge`, `StatusBanner`, `PredictionForm`, existing logos, CSS, and GSAP animations.
- **Production build (`npm run build` — `tsc -b && vite build`):** Exited with code `0` (`2740 modules transformed`, built in `21.91s`).
- **Live Vite dev server:** Running independently at `http://localhost:5173/`.
- **Interactive Chrome DevTools walkthrough:** `NOT TESTED` (Chrome remote debugging / `DevToolsActivePort` is not enabled on this host).

---

## 10. Automated Testing Results

- **Backend `pytest -v`:** **`22 passed, 4 warnings in 17.20s`** (exit code `0`):
  - `tests/test_api.py`: 8 passed
  - `tests/test_catboost_ml.py`: 4 passed
  - `tests/test_lightgbm_ml.py`: 4 passed
  - `tests/test_multi_model.py`: 2 passed
  - `tests/test_xgboost_ml.py`: 4 passed
- **Restart verification:** Stopped old FastAPI process (`task-736`), started fresh FastAPI daemon (`task-771`, PID `30568`); all 3 models auto-loaded cleanly (`LightGBMClassifier`, `CatBoostClassifier`, `XGBoostClassifier`), synced `model_registry`, and served live requests without running any training script.

---

## 11. Errors & Fixes During Phase 4 Verification

1. **CatBoost `60,000`-row vs `214,247`-row comparison parity mismatch:**
   - *Cause:* CatBoost's original `model_metadata.json` stored `test_metrics` computed on a `60,000`-row subset of 2024, causing CatBoost to display a `60,000`-row CM next to `214,247`-row XGBoost/LightGBM CMs and tying CatBoost (`0.9224`) with XGBoost (`0.9224`) on `roc_auc`.
   - *Fix:* Updated `MultiModelService.list_models_detailed()` to pull the verified same-run `unified_2024_benchmark_214k` metrics (`three_model_comparison_2024` in `lightgbm_metadata.json`) without modifying any model file or metadata JSON. All 3 models now compare strictly on the exact same `214,247` held-out 2024 rows (`CatBoost ROC-AUC = 0.9233`).
2. **Probe script `sqlite3.OperationalError: no such column: is_loaded`:**
   - *Cause:* Test probe queried `is_loaded` instead of the actual `model_registry` schema column `status`.
   - *Fix:* Updated probe script to inspect `SELECT * FROM model_registry` dynamically; confirmed all 3 rows synced cleanly.

---

## 12. Known Limitations & Out-of-Scope Items

- **Probability calibration:** `NOT IMPLEMENTED` — all three models emit raw uncalibrated probabilities (`is_calibrated: false`).
- **Regression models (delay duration in minutes):** `NOT IMPLEMENTED` (planned for a separate future phase).
- **SHAP explainability integration:** `NOT IMPLEMENTED` (planned for a separate future phase).
- **Unsupported dataset fields:** Dataset contains no station names/codes (only `A1`–`E` categories) and no `weather` column (`Foggy`/`Clear`/`Rainy`/`Cloudy`).
- **Pytest non-blocking warnings (`4`):** Starlette `httpx` deprecation warning + `Pandas4Warning` in `backend/app/ml/lightgbm/preprocessing.py:44` when passing unseen categories to `pd.Categorical(..., categories=cats)`.
- **Large JS bundle chunk warning:** `vite build` reports chunks `> 500 kB` (informational, non-blocking).

---

## 13. Final Status Matrix

Statuses restricted to: `PASS`, `FAIL`, `NOT CONFIGURED`, `NOT IMPLEMENTED`, `NOT TESTED`.

| Check | Status | Notes |
| --- | --- | --- |
| Three-Model Artifact Integrity (SHA-256) | PASS | CatBoost, XGBoost (+ encoder), LightGBM untouched |
| Unified 214,247-Row Metric & CM Parity | PASS | `unified_2024_benchmark_214k` verified across all 3 models |
| Best-Model Selection (`balanced`, `roc_auc`, `f1_score`, `speed`) | PASS | Verified HTTP 200 for all 4 + HTTP 400 on invalid |
| Unified Prediction API (`POST /api/predict/multi-model`) | PASS | Tested `best`, `catboost`, `xgboost`, `lightgbm` + HTTP 422 |
| Compare All Models API (`POST /api/predict/compare-all`) | PASS | Tested 3 synthetic cases with isolated pipelines |
| Existing Individual Model API Regression | PASS | CatBoost, XGBoost, LightGBM status/health endpoints OK |
| SQLite Dev DB & `model_registry` Migration (`0002_model_registry`) | PASS | 3 metadata-only rows synced; 209 prediction request logs |
| PostgreSQL 16 Live Server | NOT CONFIGURED | Port `5432` not running locally (`docker-compose.yml` available) |
| Backend Automated Test Suite (`pytest -v`) | PASS | `22 passed, 4 warnings in 17.20s` |
| Backend Restart Auto-Load Persistence | PASS | PID `30568` auto-loaded all 3 models cleanly |
| Frontend TypeScript & Production Build (`npm run build`) | PASS | Exited with code `0` (`2740 modules`) |
| Live Interactive Browser Walkthrough (Chrome DevTools) | NOT TESTED | Chrome remote debugging not enabled on host |
| Probability Calibration | NOT IMPLEMENTED | Raw uncalibrated probabilities explicitly labeled |
| Regression / SHAP Integration | NOT IMPLEMENTED | Out of scope for Phase 4 |
