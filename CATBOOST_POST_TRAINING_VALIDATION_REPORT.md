# RailAI 2.0 — CatBoost Post-Training Validation Report

**Validation Date:** 2026-12-24  
**Model Evaluated:** Existing `CatBoostClassifier` v1.0 (**NOT retrained, overwritten, or deleted**)  
**Allowed Statuses:** `PASS` | `FAIL` | `NOT CONFIGURED` | `NOT IMPLEMENTED` | `NOT TESTED`

---

## 1. Model File Verification

| Check | Result | Details |
|---|---|---|
| Model file exists & readable | **PASS** | `backend/trained_models/catboost_delay_classifier.cbm` — `6,249,692` bytes (`6,103.2 KB`) |
| SHA-256 checksum | **PASS** | `34d3187bf131fa414b4e5eaa1eb9929363ed5289b8ea5159b7c2f7c5d16998ac` |
| Metadata JSON exists & readable | **PASS** | `backend/trained_models/model_metadata.json` |
| CatBoost load & tree count | **PASS** | Loaded cleanly (`449` trees) |
| Feature count match | **PASS** | Model `40` == Metadata `40` == Pipeline `40` |
| Exact feature order match | **PASS** | `model.feature_names_ == FEATURE_COLUMNS` → `True` |
| Categorical indices match | **PASS** | `[0, 1, 2, 3, 4, 5, 6, 7]` (8 categorical features) |
| Leakage columns excluded | **PASS** | `journey_id`, `departure_date`, `primary_delay_cause`, `delay_minutes`, `is_delayed` → **NONE present** |

---

## 2. Dataset & Target Information

- **Dataset:** `ir_train.csv` (`1,500,000` rows, `45` columns, `0` duplicate rows)
- **Target Variable:** `is_delayed` (`0` = On Time: `28.11%`, `1` = Delayed >15 min: `71.89%`)
- **Chronological Split:** Train (`2018–2022`), Validation (`2023`, `215,538` rows), Held-Out Test (`2024`, `214,247` rows)

---

## 3. Held-Out Evaluation Metrics & Overfitting Check — **PASS**

| Split | Rows | Positive Rate | Accuracy | Precision | Recall | F1 Score | ROC-AUC |
|---|---:|---:|---:|---:|---:|---:|---:|
| `TRAIN_2022_SAMPLE` (reference) | 50,000 | 0.7193 | 0.8408 | 0.9372 | 0.8345 | 0.8829 | 0.9262 |
| `VAL_2023_FULL` | 215,538 | 0.7183 | 0.8390 | 0.9358 | 0.8330 | 0.8814 | 0.9232 |
| **`TEST_2024_FULL` (held-out)** | **214,247** | **0.7191** | **0.8378** | **0.9351** | **0.8321** | **0.8806** | **0.9233** |

### Full Held-Out 2024 Classification Report
```text
              precision    recall  f1-score   support

 On Time (0)     0.6647    0.8522    0.7469     60182
 Delayed (1)     0.9351    0.8321    0.8806    154065

    accuracy                         0.8378    214247
   macro avg     0.7999    0.8422    0.8138    214247
weighted avg     0.8592    0.8378    0.8431    214247
```

### Full Held-Out 2024 Confusion Matrix
- **True Negative (On Time predicted On Time):** `51,290`
- **False Positive (On Time predicted Delayed):** `8,892`
- **False Negative (Delayed predicted On Time):** `25,868`
- **True Positive (Delayed predicted Delayed):** `128,197`

### Overfitting, Imbalance & Leakage Audit
- **Overfitting Check:** **PASS** — `TRAIN_2022_SAMPLE` vs `TEST_2024_FULL` gap is only **`0.0029` ROC-AUC** and **`0.0030` Accuracy**. No overfitting or underfitting observed.
- **Class Imbalance Check:** **PASS** — Dataset has `71.9%` delayed vs `28.1%` on-time; model used `auto_class_weights="Balanced"`, achieving balanced recalls (`0.8522` On Time vs `0.8321` Delayed).
- **Target Leakage Check:** **PASS** (with advisory note) — Train-only columns (`primary_delay_cause`, `delay_minutes`) and `journey_id` are strictly excluded. Note that `route_historical_ontime_pct` (correlation `-0.4040` with target, importance `14.26%`) is supplied in both Kaggle train and test CSVs; audit its real-world availability before any live production deployment.
- **Top 5 Model Feature Importances:** `late_incoming_rake` (`24.35`), `route_historical_ontime_pct` (`14.26`), `track_doubled` (`9.53`), `season` (`9.34`), `train_type` (`9.25`).

---

## 4. Synthetic Unseen Data Test Results — **PASS**

> **SYNTHETIC TEST DATA — NOT LIVE RAILWAY DATA**  
> Synthetic outputs verify inference pipeline behavior only and are NOT evidence of real-world accuracy.

| # | Scenario | Predicted Class | Raw Probability |
|---|---|---|---:|
| S1 | Vande Bharat Morning Clear NR | On Time | `0.11%` (`0.0011`) |
| S2 | Winter Fog Late Rake ECR | Delayed | `99.95%` (`0.9995`) |
| S3 | Monsoon Passenger SWR | Delayed | `100.00%` (`1.0000`) |
| S4 | Rajdhani On-Time WR | On Time | `0.27%` (`0.0027`) |
| S5 | Special Festival Night ER | Delayed | `99.36%` (`0.9936`) |
| S6 | Shatabdi Short Clear SR | On Time | `0.04%` (`0.0004`) |
| S7 | DEMU Peak Commute SECR | On Time | `11.73%` (`0.1173`) |
| S8 | Long-Haul Monsoon ECoR | Delayed | `99.81%` (`0.9981`) |
| S9 | Moderate Route Dual SCR | On Time | `2.06%` (`0.0206`) |
| S10 | Borderline Fog NCR | Delayed | `67.79%` (`0.6779`) |

---

## 5. FastAPI Integration & Error-Handling Tests

| Test Case | Endpoint | Result | Status |
|---|---|---|---|
| Model status | `GET /api/models/status` | HTTP `200` (1,074 ms cold load, then ~35 ms) | **PASS** |
| Model metadata | `GET /api/models/metadata` | HTTP `200` (33 ms) | **PASS** |
| Predict health | `GET /api/predict/health` | HTTP `200` (`model_loaded: true`) | **PASS** |
| Valid full form | `POST /api/predict/classification` | HTTP `200` (`Delayed`, `0.8881`, `imputed=25`) | **PASS** |
| Missing optional features | `POST /api/predict/classification` | HTTP `200` (`On Time`, `0.4447`, `imputed=39`) | **PASS** |
| Empty payload `{}` | `POST /api/predict/classification` | HTTP `400` | **PASS** |
| Invalid `departure_hour: 99` | `POST /api/predict/classification` | HTTP `400` | **PASS** |
| Invalid `month: 13` | `POST /api/predict/classification` | HTTP `400` | **PASS** |
| Wrong type `departure_hour: "not_a_number"` | `POST /api/predict/classification` | HTTP `400` *(fixed from `500`!)* | **PASS** |
| 5 sequential predictions | `POST /api/predict/classification` | `[42, 45, 75, 62, 50]` ms | **PASS** |
| Missing model file test (Pytest) | `test_missing_model_file_returns_503` | HTTP `503` | **PASS** |

---

## 6. Bug Found & Fixed During Validation

- **Issue:** Sending `{"departure_hour": "not_a_number"}` initially returned **HTTP `500`** because `map_frontend_form_to_features()` called `int(hour)` before validation in `inference_service.py`.
- **Fix Applied:** Safely wrapped `int(float(...))` conversions inside `backend/app/ml/preprocessing.py` so invalid types pass through to `inference_service.py` and cleanly return **HTTP `400 INVALID_DEPARTURE_HOUR`**.
- **Re-Test After Fix:** **PASS** (HTTP `400`, 14 ms).

---

## 7. Restart & Persistence Test — **PASS**

- Stopped active FastAPI daemon (`task-516`).
- Started fresh FastAPI daemon (`task-549`, PID `45180`) **without running `train_catboost.py`**.
- `GET /api/models/status` automatically lazy-loaded `catboost_delay_classifier.cbm` from disk (`200`), and all live prediction probes succeeded immediately.

---

## 8. React Frontend Integration & Automated Test Status

| Check | Status | Details |
|---|---|---|
| Live browser Network/Console check (`http://localhost:5173/predict`) | **NOT TESTED** | Chrome remote debugging (`DevToolsActivePort`) is unavailable on this host. |
| Frontend TypeScript build (`npm run build`) | **PASS** | Earlier verified 0 errors (no frontend files altered in this validation pass). |
| Backend Pytest suite (`pytest -v`) | **PASS** | 12/12 tests (re-run verified after `preprocessing.py` fix). |
| Probability calibration | **NOT CONFIGURED** | Returned probabilities are raw uncalibrated model scores. |
| Regression / XGBoost / LightGBM / SHAP | **NOT IMPLEMENTED** | Intentionally excluded from this validation phase. |

---

## 9. Final Model Readiness Assessment

- **Model Artifact, Schema, Generalization, Synthetic Pipeline, FastAPI Inference & Restart Persistence:** **PASS**
- **Browser UI E2E Network Inspection:** **NOT TESTED** *(run manually in Chrome at `http://localhost:5173/predict` with DevTools Network tab open, or enable Chrome remote debugging)*
- **Recommendation:** **Ready for manual browser smoke test and subsequent project phases** (calibration, SHAP explainability, or additional models). Note that the live React form supplies a subset of the 40 dataset features, so 23–25 fields currently default to training medians/modes (`imputed_feature_count` returned transparently).
