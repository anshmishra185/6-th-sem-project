# RailAI 2.0 — Phase 3: SHAP-Based Explainable AI Implementation Report

**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Date:** 25-12-2026  
**Scope:** Exact TreeSHAP global and local explainability across **all 6 trained models** (CatBoost, XGBoost & LightGBM Classifiers + Regressors), cached high-resolution SHAP plots, interactive React Explainable AI Centre, and dedicated downloadable `RailAI_SHAP_Explainability_Report.pdf`.

---

## 1. Project Audit Summary & Model Compatibility

See [backend/reports/shap_xai_audit.md](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/reports/shap_xai_audit.md). All six models (`v1.0`) share the exact 40 ordered pre-departure features (`8` categorical + `32` numerical/binary) while keeping their **own isolated preprocessing pipelines** strictly separate:

| Task | Model | SHAP Computation Method | Output Scale | Global Cache |
| --- | --- | --- | --- | --- |
| Classification | CatBoostClassifier v1.0 | TreeSHAP via CatBoost native `ShapValues` | log-odds (`Delayed` margin) | PASS (`n=500`) |
| Classification | XGBoostClassifier v1.0 | TreeSHAP via exact `pred_contribs` (`iteration_range=(0, best_iter+1)`) | log-odds (`Delayed` margin) | PASS (`n=500`) |
| Classification | LightGBMClassifier v1.0 | TreeSHAP via exact `pred_contrib` | log-odds (`Delayed` margin) | PASS (`n=500`) |
| Regression | CatBoostRegressor v1.0 | TreeSHAP via CatBoost native `ShapValues` | minutes (`delay_minutes`) | PASS (`n=500`) |
| Regression | XGBoostRegressor v1.0 | TreeSHAP via exact `pred_contribs` (`iteration_range=(0, best_iter+1)`) | minutes (`delay_minutes`) | PASS (`n=500`) |
| Regression | LightGBMRegressor v1.0 | TreeSHAP via exact `pred_contrib` | minutes (`delay_minutes`) | PASS (`n=500`) |

**Environment Versions Installed & Verified:** `shap 0.54.1`, `catboost 1.2.10`, `xgboost 3.5.0`, `lightgbm 4.7.0`, `numpy 2.5.3`, `pandas 3.1.2`, `scipy 1.18.1`, `matplotlib 3.11.2`, `reportlab 5.2.0`.

> **Key Technical Catch:** Passing `iteration_range=(0, best_iteration + 1)` to XGBoost's `booster.predict(dm, pred_contribs=True)` eliminated an early-stopping mismatch (reducing XGBoost additivity error from `~1e-2`/`2.4e-1` down to **`5.92e-06`** / **`1.77e-04`** — IEEE float32 exact!).

---

## 2. Global Explainability Results (`n = 500` Deterministic Held-Out 2024 Sample)

Computed via [backend/scripts/precompute_shap_global.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/scripts/precompute_shap_global.py) across `3,000` individual TreeSHAP explanations (`6` models × `500` rows, `30` PNG plots saved in `backend/trained_models/shap_cache/plots/`):

| Task | Model | Top #1 Feature | Mean `\|SHAP\|` | Max Additivity Error | Plots Saved |
| --- | --- | --- | ---: | ---: | ---: |
| Classification (`log-odds`) | CatBoostClassifier | `late_incoming_rake` | `1.0574` | `1.33e-14` | 5 |
| Classification (`log-odds`) | XGBoostClassifier | `season_severity_score` | `0.9789` | `5.92e-06` | 5 |
| Classification (`log-odds`) | LightGBMClassifier | `late_incoming_rake` | `0.7992` | `1.01e-14` | 5 |
| Regression (`minutes`) | CatBoostRegressor | `late_incoming_rake` | `21.3685 min` | `3.55e-13` | 5 |
| Regression (`minutes`) | XGBoostRegressor | `late_incoming_rake` | `22.5862 min` | `1.77e-04` | 5 |
| Regression (`minutes`) | LightGBMRegressor | `late_incoming_rake` | `21.7842 min` | `3.41e-13` | 5 |

Saved plots per model (`30` total): `importance_bar.png`, `summary.png`, `beeswarm.png`, `dependence.png`, and `waterfall_sample.png`.

---

## 3. FastAPI Endpoints Implemented & Verified

Registered in [backend/app/api/routes/shap_routes.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/routes/shap_routes.py):

- `GET /api/xai/health`
- `GET /api/xai/models`, `GET /api/xai/models/status`
- `GET /api/xai/classification/comparison`, `GET /api/xai/regression/comparison`
- `GET /api/xai/classification/{model_name}/global`, `GET /api/xai/regression/{model_name}/global`
- `GET /api/xai/classification/{model_name}/feature-importance`, `GET /api/xai/regression/{model_name}/feature-importance`
- `GET /api/xai/classification/{model_name}/plots`, `GET /api/xai/regression/{model_name}/plots`
- `GET /api/xai/classification/{model_name}/plots/{plot_name}`, `GET /api/xai/regression/{model_name}/plots/{plot_name}`
- `POST /api/xai/classification/explain`, `POST /api/xai/regression/explain` (returns local contributions, additivity check, base64 waterfall PNG & local contribution bar PNG)
- `POST /api/xai/report/generate`, `GET /api/xai/report/generate` (`RailAI_SHAP_Explainability_Report.pdf`)

---

## 4. Files Created & Modified

### Backend Services & Scripts Created
- `backend/app/services/shap_service.py`
- `backend/app/services/shap_classification_service.py`
- `backend/app/services/shap_regression_service.py`
- `backend/app/services/shap_visualization_service.py`
- `backend/app/services/shap_pdf_service.py`
- `backend/app/api/routes/shap_routes.py`
- `backend/scripts/precompute_shap_global.py`
- `backend/tests/test_shap_xai.py`
- `backend/reports/shap_xai_audit.md`

### Modified Files
- `backend/app/api/router.py` (registered `shap_routes.router`)
- `backend/requirements.txt` (added `shap>=0.46.0`)
- `src/services/xaiApi.ts` (new typed Axios client + PDF download)
- `src/pages/ExplainableAI.tsx` (upgraded with strictly separated Classification & Regression tabs, model selector, plot viewer, cross-model comparison, live local TreeSHAP + waterfall, and **Download Explainable AI Report** button — preserving `ExplainableAIVisual`, logos, Tailwind theme, and GSAP animations)

---

## 5. Performance Optimization & Caching
- Global SHAP computations (`n = 500` × `6` models) are precomputed once and cached on disk in `backend/trained_models/shap_cache/*.json` + `plots/*.png` with **automatic `model_version`-based invalidation**.
- Dashboard requests serve global metrics and high-resolution plot PNGs instantaneously without recomputing SHAP on every refresh.
- Database schema changes were **not required** (avoided storing bloated raw SHAP arrays inside SQLite/PostgreSQL).

---

## 6. Verification Results

- **Backend `pytest -v`:** **`31 passed, 4 warnings in 37.61s`** (exit code `0`) across all 7 test modules including `test_shap_xai.py` (all 6 models' global caches, PNG plots, local additivity, invalid inputs, and PDF report verification).
- **Frontend `npm run build` (`tsc -b && vite build`):** Exit code `0` (`2747 modules transformed`, `15.33s`).
- **Live FastAPI server (`PID` running on `http://127.0.0.1:8000`):** Auto-loaded all **6** trained models (3 classifiers + 3 regressors) cleanly on startup.
- **Sample PDF saved:** `backend/RailAI_SHAP_Explainability_Report.pdf`.

---

## 7. Known Limitations & Non-Causal Disclaimer
- SHAP values explain **model behaviour**, not real-world physical causation of railway delays.
- Feature rankings differ across CatBoost, XGBoost, and LightGBM because each algorithm partitions correlated features (e.g. `is_fog_risk`, `fog_risk_score`, `season_severity_score`) differently.
- Classification explanations use **raw log-odds (margin)** — `sigmoid(base + sum) = raw probability` (uncalibrated probabilities).
- Interactive Chrome DevTools screenshot verification was not automated (`DevToolsActivePort` disabled on host).

---

## 8. Live Links
- **Explainable AI Centre UI:** http://localhost:5173/explainability
- **Direct SHAP PDF Report Download:** http://127.0.0.1:8000/api/xai/report/generate
- **Backend Swagger Docs:** http://127.0.0.1:8000/docs
