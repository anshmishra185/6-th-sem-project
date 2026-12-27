# RailAI 2.0 — XGBoost Training, Testing & Integration Report

**Completed:** 2026-12-24  
**Scope:** Second ML classification model (**`XGBoostClassifier` v1.0**) integrated independently alongside untouched `CatBoostClassifier` v1.0. **LightGBM is NOT implemented yet.**  
**Allowed Statuses:** `PASS` | `FAIL` | `NOT CONFIGURED` | `NOT IMPLEMENTED` | `NOT TESTED`

---

## 1. Project Audit & Dataset Parity — **PASS**
- **Existing CatBoost Artifacts Preserved Untouched:** `backend/trained_models/catboost_delay_classifier.cbm` (6,249,692 bytes), `backend/trained_models/model_metadata.json`
- **Dataset:** `ir_train.csv` (`1,500,000` rows, `45` columns, `0` duplicates)
- **Target Variable:** `is_delayed` (`0` = On Time: `28.11%`, `1` = Delayed >15 min: `71.89%`)
- **Identical Split:** Chronological (`Train: 2018–2022` most recent `250,000` rows, `Validation: 2023` `60,000` rows, `Held-Out Test: 2024` full **`214,247`** rows)
- **Identical Features (`40`):** `8` categorical + `32` numerical/binary; target-derived leakage columns (`primary_delay_cause`, `delay_minutes`, `is_delayed`, `journey_id`, `departure_date`) strictly excluded.
- **XGBoost Categorical Encoding:** `OrdinalEncoder(handle_unknown='use_encoded_value', unknown_value=-1)` fitted **strictly on training data only** and persisted as `backend/trained_models/xgboost_encoder.joblib`.

---

## 2. Training Configuration & Hyperparameters — **PASS**
- **Library:** `xgboost==3.5.0`
- **Training Time:** `19.17 s` | **Best Iteration:** `385`
- **Objective / Metric:** `binary:logistic` / `auc` (early stopping `40` rounds on `2023` validation split)
- **Class Imbalance Weight:** `scale_pos_weight = 0.4158` (`neg=73,418`, `pos=176,582`)
- **Hyperparameters:** `n_estimators=500`, `learning_rate=0.05`, `max_depth=6`, `subsample=0.85`, `colsample_bytree=0.85`, `reg_alpha=0.2`, `reg_lambda=1.5`, `min_child_weight=5`, `tree_method="hist"`, `random_state=42`

### Saved XGBoost Artifacts
- `backend/trained_models/xgboost_delay_classifier.json`
- `backend/trained_models/xgboost_encoder.joblib`
- `backend/trained_models/xgboost_metadata.json`
- `backend/reports/xgboost_training_report.md`

---

## 3. Exact Apples-to-Apples Held-Out 2024 Comparison (`214,247` rows) — **PASS**

| Model | Accuracy | Precision | Recall | F1-score | ROC-AUC | Batch Inference (`214,247` rows) | Training Time |
|---|---:|---:|---:|---:|---:|---:|---:|
| **CatBoostClassifier v1.0** | `0.8378` | **`0.9351`** | `0.8321` | `0.8806` | **`0.9233`** | `328.4 ms` | `~148 s` |
| **XGBoostClassifier v1.0** | **`0.8392`** | `0.9329` | **`0.8366`** | **`0.8821`** | `0.9224` | **`250.6 ms`** | **`19.17 s`** |

*Observation:* Both models generalize strongly with near-identical ROC-AUC (`0.9233` vs `0.9224`). CatBoost slightly leads ROC-AUC and Precision; XGBoost slightly leads Accuracy, Recall, F1, training speed (~7.7× faster), and batch inference speed (~24% faster).

### XGBoost Held-Out 2024 Confusion Matrix
- True Negative (`On Time`): `50,908`
- False Positive: `9,274`
- False Negative: `25,178`
- True Positive (`Delayed`): `128,887`

*(Full validation `2023` metrics: Acc `0.8392`, Prec `0.9323`, Rec `0.8368`, F1 `0.8819`, ROC-AUC `0.9226`.)*

---

## 4. Synthetic Unseen Data Testing (Live XGBoost API) — **PASS**

> **SYNTHETIC TEST DATA — NOT LIVE RAILWAY DATA**

| # | Scenario | Predicted Class | Raw Probability | Latency |
|---|---|---|---:|---:|
| S1 | Vande Bharat Morning Clear NR | On Time | `1.02%` | 139 ms |
| S2 | Winter Fog Late Rake ECR | Delayed | `99.08%` | 49 ms |
| S3 | Monsoon Passenger SWR | Delayed | `99.71%` | 50 ms |
| S4 | Rajdhani On-Time WR | On Time | `1.60%` | 59 ms |
| S5 | Special Festival Night ER | Delayed | `96.33%` | 55 ms |
| S6 | Shatabdi Short Clear SR | On Time | `2.47%` | 58 ms |
| S7 | DEMU Peak Commute SECR | On Time | `11.78%` | 66 ms |
| S8 | Long-Haul Monsoon ECoR | Delayed | `97.36%` | 96 ms |
| S9 | Moderate Route Dual SCR | On Time | `6.85%` | 66 ms |
| S10 | Borderline Fog NCR | Delayed | `54.81%` | 51 ms |

### Side-by-Side Live API Check (`12394` Winter ECR Delayed Rake)
- **CatBoostClassifier:** `Delayed` — `90.69%` raw probability (`44 ms`)
- **XGBoostClassifier:** `Delayed` — `79.96%` raw probability (`49 ms`)

---

## 5. Status Matrix

| Component / Check | Status | Notes |
|---|---|---|
| XGBoost training & saved artifacts | **PASS** | `xgboost_delay_classifier.json`, `xgboost_encoder.joblib`, `xgboost_metadata.json` |
| CatBoost preservation & regression tests | **PASS** | Untouched files; all CatBoost endpoints still work |
| `GET /api/models/xgboost/status` | **PASS** | HTTP `200` (`13 ms` warm) |
| `GET /api/models/xgboost/metadata` | **PASS** | HTTP `200` |
| `GET /api/predict/xgboost/health` | **PASS** | HTTP `200` (`32 ms`) |
| `POST /api/predict/xgboost/classification` | **PASS** | HTTP `200` valid, HTTP `400` invalid/wrong type, HTTP `503` missing file |
| `GET /api/models/comparison` (CatBoost + XGBoost) | **PASS** | Lists both trained models honestly |
| Backend restart & auto-load (`task-599`) | **PASS** | Both models auto-load from disk without retraining |
| Automated Pytest suite (`pytest -v`) | **PASS** | **16 passed, 0 failed** (`11.46s`) |
| Frontend TypeScript build (`npm run build`) | **PASS** | **0 errors** (`15.92s`), clean model selector on `/predict` |
| Live browser DevTools click-through | **NOT TESTED** | Chrome remote debugging unavailable on host |
| LightGBM / Regression / SHAP / Calibration | **NOT IMPLEMENTED** | Pending future phases |
| PostgreSQL local server (port 5432) | **NOT CONFIGURED** | Dev runs on SQLite (`railai_dev.db`); Docker Compose provided |

---

## 6. Commands to Run Locally
- **Backend (Terminal 1):** `cd backend && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`
- **Frontend (Terminal 2):** `npm run dev`
- **Retrain XGBoost (optional):** `cd backend && python train_xgboost.py`
- **Run All Tests:** `cd backend && pytest -v`
