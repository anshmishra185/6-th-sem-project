# RailAI 2.0 — LightGBM Training, Testing & Integration Report

**Completed:** 2026-12-25  
**Scope:** Third classification model (**`LightGBMClassifier` v1.0**) integrated alongside untouched **`CatBoostClassifier` v1.0** and **`XGBoostClassifier` v1.0**.  
**Allowed Statuses:** `PASS` | `FAIL` | `NOT CONFIGURED` | `NOT IMPLEMENTED` | `NOT TESTED`

---

## 1. Dataset, Target & Preprocessing Parity — **PASS**
- **Dataset:** `ir_train.csv` (`1,500,000` rows, `45` columns, `0` duplicates; preserved untouched)
- **Target Variable:** `is_delayed` (`0` = On Time: `28.11%`, `1` = Delayed >15 min: `71.89%`)
- **Identical Chronological Split:** Train (`2018–2022`, most recent `250,000` rows) | Validation (`2023`, `60,000` rows) | Held-Out Test (`2024`, full **`214,247`** rows)
- **Identical `40` Features:** `8` categorical + `32` numerical/binary; target-derived leakage columns (`primary_delay_cause`, `delay_minutes`, `is_delayed`, `journey_id`, `departure_date`) strictly excluded.
- **Categorical Handling:** Native pandas `Categorical` with `category_levels` vocabulary fitted **strictly on the training split only** and persisted in `lightgbm_metadata.json`.
- **Existing Models Preserved Untouched:** `catboost_delay_classifier.cbm` and `xgboost_delay_classifier.json` (+ encoder/metadata) preserved.

---

## 2. Training Configuration & Hyperparameters — **PASS**
- **Library:** `lightgbm==4.7.0`
- **Training Time:** **`11.79 s`** | **Best Iteration:** `140` (early stopping `45` rounds on `2023` validation AUC)
- **Hyperparameters:** `objective="binary"`, `metric="auc"`, `boosting_type="gbdt"`, `learning_rate=0.05`, `num_leaves=63`, `max_depth=8`, `min_child_samples=40`, `subsample=0.85`, `subsample_freq=1`, `colsample_bytree=0.85`, `reg_alpha=0.2`, `reg_lambda=1.5`, `scale_pos_weight=0.4158`, `seed=42`

### Saved Artifacts
- `backend/trained_models/lightgbm_delay_classifier.txt`
- `backend/trained_models/lightgbm_metadata.json`
- `backend/reports/lightgbm_training_report.md`
- `LIGHTGBM_SYNTHETIC_TEST_RESULTS.csv`

---

## 3. Exact 3-Model Comparison (Full Held-Out `2024` Test Set — `214,247` rows) — **PASS**

| Model | Accuracy | Precision | Recall | F1-score | ROC-AUC | Batch Inference (`214,247` rows) | Training Time |
|---|---:|---:|---:|---:|---:|---:|---:|
| **CatBoostClassifier v1.0** | `0.8378` | **`0.9351`** | `0.8321` | `0.8806` | **`0.9233`** | `401.7 ms` | `~148 s` |
| **XGBoostClassifier v1.0** | **`0.8392`** | `0.9329` | **`0.8366`** | **`0.8821`** | `0.9224` | **`299.3 ms`** | `19.17 s` |
| **LightGBMClassifier v1.0** | `0.8365` | `0.9307` | `0.8348` | `0.8801` | `0.9190` | `1,086.2 ms` | **`11.79 s`** |

*LightGBM `2023` Validation vs `2024` Held-Out Test:* `ROC-AUC 0.9190` vs `0.9190` (zero generalization drift!).  
*LightGBM `2024` Confusion Matrix:* `TN=50,605`, `FP=9,577`, `FN=25,456`, `TP=128,609`.

---

## 4. Synthetic Unseen Data Testing (Saved to CSV) — **PASS**

> **SYNTHETIC TEST DATA — NOT LIVE RAILWAY DATA**  
> Full output saved to `LIGHTGBM_SYNTHETIC_TEST_RESULTS.csv`.

| Scenario | Predicted Class | Raw Probability | Latency |
|---|---|---:|---:|
| `S1_VandeBharat_Clear_NR` | On Time | `3.36%` | 84 ms |
| `S2_Fog_LateRake_ECR` | Delayed | `95.44%` | 83 ms |
| `S3_Monsoon_Passenger_SWR` | Delayed | `98.76%` | 76 ms |
| `S4_Rajdhani_OnTime_WR` | On Time | `5.13%` | 60 ms |
| `S5_Festival_Night_ER` | Delayed | `91.66%` | 61 ms |
| `S6_Shatabdi_Clear_SR` | On Time | `3.72%` | 83 ms |
| `S7_DEMU_Peak_SECR` | On Time | `16.14%` | 89 ms |
| `S8_LongHaul_Monsoon_ECoR` | Delayed | `88.61%` | 79 ms |
| `S9_Moderate_Dual_SCR` | On Time | `10.21%` | 91 ms |
| `S10_Borderline_Fog_NCR` | Delayed | `58.73%` | 73 ms |

### Side-by-Side Live API Check (`12394` Winter ECR Delayed Rake)
- **CatBoostClassifier:** `Delayed` — `90.69%` (`48 ms`)
- **XGBoostClassifier:** `Delayed` — `79.96%` (`150 ms`)
- **LightGBMClassifier:** `Delayed` — `88.37%` (`105 ms`)

---

## 5. Final Verification Status Matrix

| Component / Check | Status | Notes |
|---|---|---|
| LightGBM training & saved artifacts | **PASS** | `lightgbm_delay_classifier.txt`, `lightgbm_metadata.json` |
| CatBoost & XGBoost preservation | **PASS** | Untouched files; all endpoints return `200` |
| `GET /api/models/lightgbm/status` | **PASS** | HTTP `200` (`379 ms` cold load) |
| `GET /api/models/lightgbm/metadata` | **PASS** | HTTP `200` (`34 ms`) |
| `GET /api/predict/lightgbm/health` | **PASS** | HTTP `200` (`11 ms`) |
| `POST /api/predict/lightgbm/classification` | **PASS** | HTTP `200` valid, HTTP `400` empty/invalid/wrong type, HTTP `503` missing file |
| `GET /api/models/comparison` (all 3 models) | **PASS** | Returns CatBoost, XGBoost & LightGBM real scores |
| `LIGHTGBM_SYNTHETIC_TEST_RESULTS.csv` | **PASS** | 10 labelled synthetic rows saved |
| Backend restart & auto-loading (`task-673`) | **PASS** | Fresh uvicorn PID `20452` auto-loaded all 3 models |
| Vite watcher stability fix (`vite.config.ts`) | **PASS** | Ignored `**/backend/**` so model writes never trigger `EBUSY` |
| Automated Pytest suite (`pytest -v`) | **PASS** | **20 passed, 0 failed** (`14.66s`) |
| Frontend TypeScript build (`npm run build`) | **PASS** | **0 errors** (`22.29s`), 3-model selector on `/predict` |
| Live browser DevTools click-through | **NOT TESTED** | Chrome remote debugging unavailable on host |
| Regression / SHAP / Calibration | **NOT IMPLEMENTED** | Pending future phases |
| PostgreSQL local server (port 5432) | **NOT CONFIGURED** | Dev runs on SQLite (`railai_dev.db`); Docker Compose provided |

---

## 6. Issues Encountered & Fixed
- **Vite `EBUSY` watcher exit:** During LightGBM model export, the 71-hour-running Vite dev server exited because its file watcher scanned `backend/trained_models/lightgbm_delay_classifier.txt`. Fixed permanently by adding `server.watch.ignored: ['**/backend/**']` to `vite.config.ts` and restarting Vite (`task-668`).
- **Minor future warning:** Pandas 4 deprecation warning in `pd.Categorical(...)` for unseen test category in `test_lightgbm_ml.py` (all 20 tests pass).

## 7. Commands to Run Locally
- **Backend (Terminal 1):** `cd backend && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`
- **Frontend (Terminal 2):** `npm run dev`
- **Run All Tests:** `cd backend && pytest -v`
