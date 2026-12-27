# RailAI 2.0 — Complete XGBoost Verification Report

**Verification Date:** 2026-12-24  
**Models Verified:** Existing `XGBoostClassifier` v1.0 & untouched `CatBoostClassifier` v1.0 (**NO retraining or overwriting performed; LightGBM NOT started**)  
**Allowed Statuses:** `PASS` | `FAIL` | `NOT CONFIGURED` | `NOT IMPLEMENTED` | `NOT TESTED`

---

## 1. Model File & Artefact Integrity — **PASS**

| File | Size | SHA-256 Checksum | Status |
|---|---:|---|---|
| `backend/trained_models/xgboost_delay_classifier.json` | `2,871,670 B` | `ef84e0752babae3d4d346a9c861b2afee21a29edbe63a71a53347fe780e7d60e` | **PASS** |
| `backend/trained_models/xgboost_encoder.joblib` | `53,313 B` | `948543b91d137d3b40cd7f09632866edf01cea0931b33b8445357ec407439304` | **PASS** |
| `backend/trained_models/xgboost_metadata.json` | `9,278 B` | `83f0cbf79b27b272ca4ca3fe8f083cfb28857f246b22bb25288aa2e7dc814f42` | **PASS** |
| `backend/trained_models/catboost_delay_classifier.cbm` (untouched) | `6,249,692 B` | `34d3187bf131fa414b4e5eaa1eb9929363ed5289b8ea5159b7c2f7c5d16998ac` | **PASS** |

- Booster feature count: **`40`** == Metadata **`40`** == Pipeline `FEATURE_COLUMNS` **`40`**
- Exact feature order match (`booster == pipeline`): **`True`**
- Target/leakage columns in features: **`NONE`**

---

## 2. Training Verification & Overfitting Audit — **PASS**

- **Target Variable:** `is_delayed` (`0` = On Time, `1` = Delayed >15 min)
- **Best Iteration:** `385` | **Training Time:** `19.17 s`

| Split | Rows | Accuracy | Precision | Recall | F1-score | ROC-AUC |
|---|---:|---:|---:|---:|---:|---:|
| `XGB TRAIN_2022_SAMPLE` (reference) | 50,000 | 0.8494 | 0.9406 | 0.8444 | 0.8899 | 0.9322 |
| `XGB VAL_2023_FULL` | 215,538 | 0.8395 | 0.9330 | 0.8366 | 0.8822 | 0.9221 |
| **`XGB TEST_2024_FULL` (held-out)** | **214,247** | **0.8392** | **0.9329** | **0.8366** | **0.8821** | **0.9224** |

- **Overfitting Gap (`TRAIN_2022_SAMPLE` − `TEST_2024_FULL`):** ROC-AUC gap **`0.0098`**, Accuracy gap **`0.0102`** → well-regularized, no overfitting or underfitting.
- **Target Leakage Check:** Train-only target-derived columns (`primary_delay_cause`, `delay_minutes`) and `journey_id` strictly excluded.

### XGBoost Full Held-Out 2024 Classification Report
```text
              precision    recall  f1-score   support

 On Time (0)     0.6691    0.8459    0.7472     60182
 Delayed (1)     0.9329    0.8366    0.8821    154065

    accuracy                         0.8392    214247
   macro avg     0.8010    0.8412    0.8146    214247
weighted avg     0.8588    0.8392    0.8442    214247
```

### Confusion Matrix (Held-Out 2024)
- `TN=50,908`, `FP=9,274`, `FN=25,178`, `TP=128,887`

---

## 3. CatBoost vs XGBoost — Exact Same Held-Out 2024 Test Set (`214,247` rows)

| Model | Accuracy | Precision | Recall | F1-score | ROC-AUC | Batch Inference (`214,247` rows) |
|---|---:|---:|---:|---:|---:|---:|
| **XGBoostClassifier v1.0** | **`0.8392`** | `0.9329` | **`0.8366`** | **`0.8821`** | `0.9224` | `361.4 ms` |
| **CatBoostClassifier v1.0** | `0.8378` | **`0.9351`** | `0.8321` | `0.8806` | **`0.9233`** | **`358.1 ms`** |

*(Measured fresh in the same verification script run.)*

---

## 4. 10 New Synthetic Unseen Test Records — **PASS**

> **SYNTHETIC TEST DATA — NOT LIVE RAILWAY DATA**

| # | Scenario | Predicted Class | Raw Probability |
|---|---|---|---:|
| N1 | Tejas Express Clear CR | On Time | `0.15%` |
| N2 | Dense Fog Morning NR | Delayed | `99.80%` |
| N3 | Heavy Monsoon NFR Diesel | Delayed | `99.97%` |
| N4 | Afternoon Express WCR | On Time | `1.47%` |
| N5 | Night Special SER | Delayed | `98.12%` |
| N6 | Morning Shatabdi WR | On Time | `0.38%` |
| N7 | Short MEMU Peak SCR | On Time | `1.11%` |
| N8 | Diesel Branch Line NWR | Delayed | `94.11%` |
| N9 | Borderline Late Rake NER | Delayed | `69.96%` |
| N10 | Rajdhani Slight Congestion ER | On Time | `5.55%` |

---

## 5. FastAPI & Backend Restart Verification — **PASS**

Restarted FastAPI fresh (`task-626`, PID `41228`) **without running any training script**, then probed:

| Test Case | Endpoint | HTTP | Latency | Status |
|---|---|---:|---:|---|
| XGB Status (cold auto-load) | `GET /api/models/xgboost/status` | 200 | 2,534 ms | **PASS** |
| XGB Metadata | `GET /api/models/xgboost/metadata` | 200 | 30 ms | **PASS** |
| XGB Predict Health | `GET /api/predict/xgboost/health` | 200 | 12 ms | **PASS** |
| Valid Prediction (`12556` Fog NR) | `POST /api/predict/xgboost/classification` | 200 | 144 ms | **PASS** (`Delayed`, `0.8561`) |
| Missing Optional Features (`22119`) | `POST /api/predict/xgboost/classification` | 200 | 58 ms | **PASS** (`On Time`, `0.2645`, `imputed=39`) |
| Empty Payload `{}` | `POST /api/predict/xgboost/classification` | 400 | 13 ms | **PASS** |
| Invalid Hour (`25`) | `POST /api/predict/xgboost/classification` | 400 | 36 ms | **PASS** |
| Wrong Type Hour (`"abc"`) | `POST /api/predict/xgboost/classification` | 400 | 14 ms | **PASS** |
| Invalid Month (`13`) | `POST /api/predict/xgboost/classification` | 400 | 14 ms | **PASS** |
| CatBoost Coexistence (`12556`) | `POST /api/predict/classification` | 200 | 546 ms | **PASS** (`Delayed`, `0.9200`) |
| Missing model file (Pytest) | `test_xgboost_missing_model_returns_503` | 503 | — | **PASS** |

---

## 6. Component & Final Status Matrix

| Check | Status | Details |
|---|---|---|
| XGBoost file integrity & checksums | **PASS** | Model, encoder & metadata verified; CatBoost unchanged |
| Model loading & preprocessing match | **PASS** | Exact 40-feature schema & order verified |
| Held-out 2024 evaluation & comparison | **PASS** | AUC `0.9224`, Acc `0.8392`, F1 `0.8821` vs CatBoost AUC `0.9233` |
| 10 new synthetic unseen predictions | **PASS** | Realistic spread `0.15%`–`99.97%` |
| FastAPI endpoints & error handling | **PASS** | All `200`/`400`/`503` cases verified |
| Backend restart & auto-loading | **PASS** | Fresh PID `41228` auto-loaded both models without retraining |
| React frontend live browser click-through | **NOT TESTED** | Chrome remote debugging (`DevToolsActivePort`) unavailable on host |
| LightGBM / Regression / SHAP / Calibration | **NOT IMPLEMENTED** | Excluded from this phase |

### Errors / Recommended Notes
- No backend or model errors found.
- Because automated Chrome remote debugging is unavailable on this host, please perform a quick manual click-through at **`http://localhost:5173/predict`** (switch to **XGBoost v1.0**, submit, switch back to **CatBoost v1.0**) to confirm UI rendering live.
- Returned probabilities remain **raw uncalibrated scores** until a dedicated calibration phase is completed.
