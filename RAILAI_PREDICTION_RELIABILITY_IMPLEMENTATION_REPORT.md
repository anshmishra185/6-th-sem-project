# RailAI 2.0 — Phase 4: Prediction Reliability, Uncertainty & Confidence Analysis Report

**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Date:** 25-12-2026  
**Scope:** Strictly leak-free **classification probability calibration** (Platt Scaling vs Isotonic Regression) and **regression split conformal prediction intervals** (`80%`, `90%`, `95%`) across all **6 trained models**, FastAPI `/api/reliability/*` services, React **Prediction Reliability Centre**, and downloadable `RailAI_Prediction_Reliability_Report.pdf`.

---

## 1. Strict Zero-Leakage Chronological Data Splits

See [backend/reports/reliability_audit.md](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/reports/reliability_audit.md). All six base models remained byte-for-byte untouched:

| Split | Date Range | Rows | Role |
| --- | --- | ---: | --- |
| Base Training | `2018–2022` (tail) | `250,000` | Base model training (all 6 models) |
| Early Stopping | `2023-09-20` – `2023-12-31` | `60,000` | Base model validation / early stopping |
| **Phase 4 Calibration** | `2023-01-01` – `2023-04-12` | **`60,000`** | **Strictly unseen** by base training & early stopping (`40k` fit / `20k` select for classification; full `60k` residuals for split conformal regression) |
| **Held-Out Final Test** | `2024-01-01` – `2024-12-30` | **`214,247`** | Untouched evaluation (`71.91%` delayed) |

---

## 2. Classification Probability Calibration Results (`2024` Test, `n = 214,247`)

Selected between **Platt / Sigmoid Scaling** and **Isotonic Regression** strictly on the `20,000`-row unseen 2023 selection split (`10` equal-width bins for ECE). Calibrators saved separately in `backend/trained_models/calibrators/*_calibrator.pkl`.

| Model | Selected Method | Brier (Raw → Cal) | Log Loss (Raw → Cal) | ECE (Raw → Cal) | ECE Reduction |
| --- | --- | --- | --- | --- | ---: |
| **CatBoost Classifier** | `platt_sigmoid` | `0.11238` → **`0.09764`** | `0.35060` → **`0.30999`** | `0.09323` → **`0.00252`** | **−97.3%** |
| **XGBoost Classifier** | `platt_sigmoid` | `0.11158` → **`0.09826`** | `0.34834` → **`0.31186`** | `0.08805` → **`0.00421`** | **−95.2%** |
| **LightGBM Classifier** | `platt_sigmoid` | `0.11316` → **`0.10047`** | `0.35565` → **`0.31893`** | `0.09043` → **`0.00941`** | **−89.6%** |

Platt scaling eliminated the class-prior probability shift caused by balanced training weights across all three classifiers while preserving ROC-AUC ranking integrity.

---

## 3. Regression Split Conformal Prediction Results (`2024` Test, `n = 214,247`)

Finite-sample symmetric residual quantiles $\hat{q}_{1-\alpha}$ fitted on `60,000` unseen 2023 journeys:

| Model | 80% Target Cov. (Quantile) | 90% Target Cov. (Quantile) | 95% Target Cov. (Quantile) |
| --- | --- | --- | --- |
| **CatBoost Regressor** | **`81.98%`** (`±57.841 m`) | **`90.86%`** (`±80.734 m`) | **`95.40%`** (`±100.719 m`) |
| **XGBoost Regressor** | **`82.02%`** (`±58.406 m`) | **`90.87%`** (`±80.748 m`) | **`95.34%`** (`±100.248 m`) |
| **LightGBM Regressor** | **`82.11%`** (`±59.309 m`) | **`90.81%`** (`±82.128 m`) | **`95.34%`** (`±102.000 m`) |

All three models achieved and slightly exceeded every target coverage level on 214,247 untouched 2024 journeys.

---

## 4. Files Created & Modified

- **Scripts & Artifacts:** `backend/scripts/fit_reliability_and_conformal.py`, `backend/trained_models/calibrators/{catboost,xgboost,lightgbm}_calibrator.pkl`, `reliability_metadata.json`, `plots/*.png` (`11` verified charts), `backend/reports/reliability_audit.md`.
- **Backend Services & Routes:** `backend/app/services/{calibration_service,conformal_prediction_service,reliability_service,reliability_pdf_service}.py`, `backend/app/api/routes/reliability_routes.py`, registered in `backend/app/api/router.py`.
- **Tests:** `backend/tests/test_reliability.py`.
- **Frontend:** `src/services/reliabilityApi.ts`, upgraded `src/pages/ReliabilityCentre.tsx` (Classification Reliability & Regression Uncertainty tabs, model/coverage selectors, reliability diagrams, interval width charts, live calculator, SHAP link, **Download Prediction Reliability Report** button — preserving `ReliabilityVisual`, theme, logos, and GSAP animations).

---

## 5. FastAPI Endpoints Implemented

- `GET /api/reliability/health`, `/models`, `/models/status`, `/summary`
- `GET /api/reliability/classification/comparison`, `/classification/{model_name}/calibration`
- `POST /api/reliability/classification/predict`
- `GET /api/reliability/regression/comparison`, `/regression/{model_name}/interval-status`
- `POST /api/reliability/regression/predict` (`coverage_level: 0.80 | 0.90 | 0.95`)
- `GET /api/reliability/plots/{filename}`
- `POST /api/reliability/report/generate`, `GET /api/reliability/report/generate` (`RailAI_Prediction_Reliability_Report.pdf`)

---

## 6. Verification Results

- **Backend `pytest -v`:** **`33 passed, 4 warnings in 44.13s`** (exit code `0`) across all 8 test suites (including `test_reliability.py`: bounds `[0, 1]`, ECE strictly lowered, ordered intervals `lower <= pred <= upper`, invalid coverage `400`, PNG serving, and PDF verification).
- **Frontend `npm run build` (`tsc -b && vite build`):** Exit code `0` (`2748 modules transformed`, `16.71s`).
- **Database changes:** `NOT REQUIRED` (lightweight pickled calibrators & JSON metadata cached in memory with model-version invalidation).
- **Sample PDF saved at:** `backend/RailAI_Prediction_Reliability_Report.pdf`.

---

## 7. Assumptions, Limitations & Conceptual Distinctions
- **Raw ≠ Calibrated ≠ Guaranteed Correctness:** Calibrated probabilities match historical event frequencies in aggregate, not guaranteed per-journey truth.
- **Exchangeability Assumption:** Conformal coverage holds under approximate exchangeability between 2023 calibration and 2024 test journeys; distribution shifts can alter empirical coverage.
- **SHAP ≠ Uncertainty:** Local SHAP values explain the base model's raw output, not post-hoc calibration transforms or conformal intervals.
- **Interactive Chrome DevTools screenshot audit:** Not automated (`DevToolsActivePort` disabled on host).

---

## 8. Live Links
- **Prediction Reliability Centre UI:** http://localhost:5173/reliability
- **Direct Reliability PDF Download:** http://127.0.0.1:8000/api/reliability/report/generate
- **Backend Swagger Docs:** http://127.0.0.1:8000/docs
