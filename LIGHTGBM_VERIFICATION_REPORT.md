# RailAI 2.0 — Complete LightGBM Verification Report

**Verification Date:** 2026-12-25  
**Models Verified:** Existing `LightGBMClassifier` v1.0 & untouched `CatBoostClassifier` v1.0 / `XGBoostClassifier` v1.0 (**NO retraining or overwriting performed**)  
**Allowed Statuses:** `PASS` | `FAIL` | `NOT CONFIGURED` | `NOT IMPLEMENTED` | `NOT TESTED`

---

## 1. Model File & Artefact Integrity — **PASS**

| File | Size | SHA-256 Checksum | Status |
|---|---:|---|---|
| `backend/trained_models/lightgbm_delay_classifier.txt` | `1,649,885 B` | `092977a8fa24d38a8096473c8442cb1d8b37e02c5e22bf56169ce192f27aa92a` | **PASS** |
| `backend/trained_models/lightgbm_metadata.json` | `111,640 B` | `8a9b7fb620e3b39d226060420dc713c4089007fe08b8d67ebcdafbf40579be7a` | **PASS** |
| `backend/trained_models/xgboost_delay_classifier.json` (untouched) | `2,871,670 B` | `ef84e0752babae3d4d346a9c861b2afee21a29edbe63a71a53347fe780e7d60e` | **PASS** |
| `backend/trained_models/catboost_delay_classifier.cbm` (untouched) | `6,249,692 B` | `34d3187bf131fa414b4e5eaa1eb9929363ed5289b8ea5159b7c2f7c5d16998ac` | **PASS** |

- Booster feature count: **`40`** == Metadata **`40`** == Pipeline `FEATURE_COLUMNS` **`40`**
- Exact feature order match: **`True`**
- Trees / `best_iteration`: **`140`** / **`140`**
- Leakage columns present: **`NONE`**

---

## 2. Training & Overfitting Verification — **PASS**

- **Target Variable:** `is_delayed` (`0` = On Time: `28.11%`, `1` = Delayed >15 min: `71.89%`)
- **Chronological Split:** Train (`2018–2022`, `250,000` rows) | Validation (`2023`, `215,538` full) | Held-Out Test (`2024`, `214,247` full)

| Split | Rows | Accuracy | Precision | Recall | F1-score | ROC-AUC |
|---|---:|---:|---:|---:|---:|---:|
| `LGB TRAIN_2022_SAMPLE` (reference) | 50,000 | 0.8537 | 0.9443 | 0.8458 | 0.8923 | 0.9375 |
| `LGB VAL_2023_FULL` | 215,538 | 0.8377 | 0.9313 | 0.8357 | 0.8809 | 0.9191 |
| **`LGB TEST_2024_FULL` (held-out)** | **214,247** | **0.8365** | **0.9307** | **0.8348** | **0.8801** | **0.9190** |

- **Overfitting Gap (`TRAIN_2022_SAMPLE` − `TEST_2024_FULL`):** ROC-AUC gap **`0.0185`**, Accuracy gap **`0.0172`** *(slightly wider than CatBoost `0.0029` and XGBoost `0.0098` due to higher leaf capacity `num_leaves=63`; no severe collapse since 2023 Val `0.9191` ≈ 2024 Test `0.9190`.)*

### LightGBM Full Held-Out 2024 Classification Report
```text
              precision    recall  f1-score   support

 On Time (0)     0.6653    0.8409    0.7429     60182
 Delayed (1)     0.9307    0.8348    0.8801    154065

    accuracy                         0.8365    214247
   macro avg     0.7980    0.8378    0.8115    214247
weighted avg     0.8562    0.8365    0.8416    214247
```

### Confusion Matrix (Held-Out 2024)
- `TN=50,605`, `FP=9,577`, `FN=25,456`, `TP=128,609`

---

## 3. Exact 3-Model Comparison (Full Held-Out `2024` — `214,247` rows) — **PASS**

| Model | Accuracy | Precision | Recall | F1-score | ROC-AUC | Batch Inference (`214,247` rows) |
|---|---:|---:|---:|---:|---:|---:|
| **CatBoostClassifier v1.0** | `0.8378` | **`0.9351`** | `0.8321` | `0.8806` | **`0.9233`** | **`345.5 ms`** |
| **XGBoostClassifier v1.0** | **`0.8392`** | `0.9329` | **`0.8366`** | **`0.8821`** | `0.9224` | `414.3 ms` |
| **LightGBMClassifier v1.0** | `0.8365` | `0.9307` | `0.8348` | `0.8801` | `0.9190` | `1,000.5 ms` |

*(Measured fresh in the same verification script run.)*

---

## 4. Requested `L01`–`L10` Synthetic Data Inference Test — **PASS**

> **SYNTHETIC TEST DATA – NOT LIVE RAILWAY DATA**  
> **Schema Honesty Notice:** The `weather` label (`Foggy` / `Clear` / `Rainy` / `Cloudy`) is **NOT** a supported column in `ir_train.csv` and was **NOT** mapped to `season` or `is_fog_risk`. Only genuinely supported features (`train_number`, `departure_date` → `year`/`month`/`day_of_week`, `departure_hour`, `distance_km`) were sent through the live saved LightGBM API. The remaining `30` unprovided features used training-split defaults (`imputed_feature_count=30`), explaining why probabilities cluster in `0.22–0.36`. Results are saved in `LIGHTGBM_SYNTHETIC_TEST_RESULTS.csv`.

| ID | Date | Train | Hour | Dist | Weather (Unsupported — Not Used) | Predicted Class | Raw Prob | Latency |
|---|---|---|---:|---:|---|---|---:|---:|
| `L01` | 2026-12-26 | `12473` | 7 | 240 km | Foggy *(unsupported)* | On Time | `0.2639` | 58 ms |
| `L02` | 2026-12-27 | `12918` | 15 | 520 km | Clear *(unsupported)* | On Time | `0.3612` | 88 ms |
| `L03` | 2026-12-28 | `14652` | 20 | 180 km | Rainy *(unsupported)* | On Time | `0.2706` | 59 ms |
| `L04` | 2026-12-29 | `12076` | 10 | 410 km | Cloudy *(unsupported)* | On Time | `0.2706` | 76 ms |
| `L05` | 2026-12-30 | `12739` | 18 | 680 km | Foggy *(unsupported)* | On Time | `0.2737` | 71 ms |
| `L06` | 2026-12-31 | `11084` | 5 | 130 km | Clear *(unsupported)* | On Time | `0.2706` | 63 ms |
| `L07` | 2027-01-01 | `15673` | 12 | 570 km | Rainy *(unsupported)* | On Time | `0.2436` | 88 ms |
| `L08` | 2027-01-02 | `18256` | 22 | 330 km | Cloudy *(unsupported)* | On Time | `0.2708` | 88 ms |
| `L09` | 2027-01-03 | `12684` | 8 | 750 km | Foggy *(unsupported)* | On Time | `0.2217` | 87 ms |
| `L10` | 2027-01-04 | `14572` | 16 | 290 km | Clear *(unsupported)* | On Time | `0.2436` | 88 ms |

---

## 5. FastAPI, Restart & Coexistence Verification — **PASS**

Restarted FastAPI fresh (`task-698`, PID `48380`) **without running any training script**, then probed:

| Test Case | Endpoint | HTTP | Latency | Status |
|---|---|---:|---:|---|
| LightGBM Status (cold auto-load) | `GET /api/models/lightgbm/status` | 200 | 288 ms | **PASS** |
| LightGBM Metadata | `GET /api/models/lightgbm/metadata` | 200 | 38 ms | **PASS** |
| LightGBM Health | `GET /api/predict/lightgbm/health` | 200 | 28 ms | **PASS** |
| Empty Payload `{}` | `POST /api/predict/lightgbm/classification` | 400 | 27 ms | **PASS** |
| Invalid Hour (`25`) | `POST /api/predict/lightgbm/classification` | 400 | 23 ms | **PASS** |
| Wrong Type Hour (`"abc"`) | `POST /api/predict/lightgbm/classification` | 400 | 30 ms | **PASS** |
| Invalid Month (`13`) | `POST /api/predict/lightgbm/classification` | 400 | 27 ms | **PASS** |
| CatBoost Coexistence (`12473`) | `POST /api/predict/classification` | 200 | 848 ms | **PASS** (`On Time`, `0.4100`) |
| XGBoost Coexistence (`12473`) | `POST /api/predict/xgboost/classification` | 200 | 2,909 ms | **PASS** (`On Time`, `0.2368`) |
| Missing model file (Pytest) | `test_lightgbm_missing_model_returns_503` | 503 | — | **PASS** |

---

## 6. Final Status Matrix

| Check | Status | Details |
|---|---|---|
| LightGBM file integrity & checksums | **PASS** | Model & metadata verified; CatBoost & XGBoost unchanged |
| Feature schema & zero leakage | **PASS** | `40 == 40 == 40` exact order match |
| Held-out `2024` evaluation & 3-model comparison | **PASS** | AUC `0.9190`, Acc `0.8365`, F1 `0.8801` |
| `L01`–`L10` synthetic CSV (`LIGHTGBM_SYNTHETIC_TEST_RESULTS.csv`) | **PASS** | Executed via live API without fabricating `weather` mapping |
| FastAPI endpoints, error handling & restart auto-load | **PASS** | All `200`/`400`/`503` checks verified after fresh restart |
| Automated Pytest (`20/20`) & `npm run build` | **PASS** | Verified in preceding integration check |
| Live Chrome DevTools Network walkthrough | **NOT TESTED** | Chrome remote debugging (`DevToolsActivePort`) unavailable on host |
| Regression / SHAP / Calibration | **NOT IMPLEMENTED** | Pending future phases |

### Notes & Recommendations
- No critical errors detected.
- LightGBM shows a slightly higher train-to-test AUC gap (`0.0185`) than CatBoost (`0.0029`) and XGBoost (`0.0098`); reducing `num_leaves` (e.g., `31`) can tighten generalization if retuned later.
- To test the UI manually with DevTools open, visit **`http://localhost:5173/predict`**, switch between **CatBoost v1.0**, **XGBoost v1.0**, and **LightGBM v1.0**, and submit valid inputs.
