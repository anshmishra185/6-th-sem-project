# RailAI 2.0 — Regression Analysis PDF Export Module Report

**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Date:** 25-12-2026  
**Deliverable:** One-click, dynamically generated **20-page A4 academic & technical PDF report** (`RailAI_Regression_Analysis_Report.pdf`) powered by **ReportLab** and **Matplotlib**, exposing verified held-out metrics, 8 real evaluation graphs, 2 architecture/workflow diagrams, 20 aligned held-out 2024 prediction examples, API documentation, and honest testing evidence.

---

## 1. Files Created & Modified

### Backend Files Created
- [backend/app/services/regression_report_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/regression_report_service.py) — Aggregates strictly verified regression metadata, artifact sizes/SHA-256 digests, dataset/missing-value info, index-aligned held-out 2024 test prediction examples, implemented API routes, and real test statuses.
- [backend/app/services/regression_graph_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/regression_graph_service.py) — Headless Matplotlib (`Agg`, `220 DPI`) generator for 8 print-ready graphs + 2 crisp architecture/workflow diagrams.
- [backend/app/services/regression_pdf_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/regression_pdf_service.py) — ReportLab A4 PDF builder (`_RailAICanvas` two-pass headers/footers with exact `Page X of 20`, vector RailAI 2.0 logo cover page + authentic `vande-bharat-hero.jpg` visual accent, Table of Contents, consistent RailAI 2.0 navy/blue/cyan styling).
- [backend/app/api/routes/regression_report.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/routes/regression_report.py) — Exposes `POST /api/regression/report/generate` and `GET /api/regression/report/generate`.

### Existing Files Modified
- [backend/app/api/router.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/router.py) — Registered `regression_report.router`.
- [backend/requirements.txt](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/requirements.txt) — Added `reportlab>=4.2.0` and `matplotlib>=3.9.0`.
- [backend/tests/test_regression.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/tests/test_regression.py) — Added `test_regression_pdf_generation` validating HTTP headers, `%PDF-` magic bytes, exact `20` pages, non-blank text on every page, required metrics/headings, and `GET` route.
- [src/services/regressionApi.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/services/regressionApi.ts) — Added `downloadRegressionAnalysisPdf()` using existing Axios `apiClient` (`responseType: 'blob'`, JSON-error blob guard, automatic browser download).
- [src/components/regression/RegressionCentreSection.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/components/regression/RegressionCentreSection.tsx) — Added prominent **`Export Regression Analysis PDF`** button (loading spinner, duplicate-click guard, success/error message + toast).
- [src/pages/DelayForecast.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/pages/DelayForecast.tsx) — Added **`Export Regression Analysis PDF`** action button in the Delay Duration Forecast header.

---

## 2. Backend Endpoint Details

| Method | Endpoint | Response Headers | Error Handling |
| --- | --- | --- | --- |
| `POST` | `/api/regression/report/generate` | `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="RailAI_Regression_Analysis_Report.pdf"`, `Cache-Control: no-store` | Returns structured HTTP `500` (`PDF_GENERATION_FAILED`) without exposing stack traces |
| `GET` | `/api/regression/report/generate` | Same as above (convenience direct browser/Swagger download) | Same as above |

---

## 3. Exact 20-Page PDF Report Structure

| Page | Section |
| --- | --- |
| **1** | **Cover Page** — Deep-navy academic layout, vector RailAI 2.0 emblem, authentic Vande Bharat photo strip, project title, models, metadata box, IST & UTC timestamp |
| **2** | **Executive Summary & Table of Contents** — Verified findings, metric leaders, balanced criterion summary, 2-column TOC matching exact page numbers |
| **3** | **Problem Statement & Objectives** — Limitations of binary classification, need for minute-level regression, benefits vs honest limitations |
| **4** | **Dataset Information & Target Analysis** — `ir_train.csv` (`1.5M` rows), `delay_minutes` bimodal stats (`0–14` vs `37–579 min`), features, excluded leakage columns, live missing-value scan |
| **5** | **Data Preprocessing & Feature Engineering** — Workflow diagram (`Figure 1`), missing-value, encoding, outlier, leakage prevention & chronological split table |
| **6** | **CatBoost Regressor (v1.0)** — Metrics strip, artifact SHA-256, train/val/test table, hyperparameters, top 5 features, advantages & limitations |
| **7** | **XGBoost Regressor (v1.0)** — Metrics strip, artifact + encoder SHA-256, train/val/test table, hyperparameters, top 5 features, advantages & limitations |
| **8** | **LightGBM Regressor (v1.0)** — Metrics strip, artifact SHA-256, train/val/test table, hyperparameters, top 5 features, advantages & limitations |
| **9** | **Performance Evaluation — Comparison** — Side-by-side table (MAE, RMSE, R², Median AE, ±15/30/60m hit rates, latency, train time), leaders & balanced formula |
| **10** | **Metric Definitions & Overfitting Audit** — Technical definitions & train/val/test R² gap assessment |
| **11** | **Feature Importance & Residual Statistics** — Top-10 features across all 3 models & mean/std/median/p05/p95 residual quantiles |
| **12** | **Visual Analytics (1/4)** — Graph 1: MAE Comparison & Graph 2: RMSE Comparison |
| **13** | **Visual Analytics (2/4)** — Graph 3: R² Score Comparison & Graph 4: Actual vs Predicted Delay (w/ `y = x` diagonal) |
| **14** | **Visual Analytics (3/4)** — Graph 5: Residual Distribution Histogram & Graph 6: Residuals vs Predicted Analysis |
| **15** | **Visual Analytics (4/4)** — Graph 7: Absolute Error Buckets (`0–15m`, `16–30m`, `31–60m`, `>60m`) & Graph 8: Batch Inference Latency |
| **16** | **Real Held-Out 2024 Prediction Examples** — 20 index-aligned real test rows comparing Actual vs CatBoost/XGBoost/LightGBM predictions & `|Err|` (zero synthetic rows) |
| **17** | **Model Architecture & End-to-End Workflow** — Full vertical system architecture diagram (`Figure 10`) |
| **18** | **FastAPI REST API & Database Schema** — All 11 real implemented regression endpoints + sample JSON request/response + Alembic `0003` persistence note |
| **19** | **Testing & Validation Matrix** — Actual `PASS` and `NOT PERFORMED` statuses |
| **20** | **Conclusion, Limitations & Future Scope** — Achievements, honest limitations, phased roadmap (SHAP, Conformal PI, Two-Stage Hurdle, Live Feeds, GNN) |

---

## 4. Verification Results

- **Dependency installation:** `reportlab 5.2.0`, `pillow 13.0.0`, `matplotlib 3.11.2`, `pypdf 7.0.0` installed and verified.
- **Page-by-page `pypdf` audit:** Initial draft overflowed to `23` pages (3 model profile pages spilled over by ~70pt); tightened vertical padding in `_model_detail_page()` so the final PDF hits **EXACTLY `20` pages**, zero blank pages, matching every Table of Contents entry (`Page 20 of 20`).
- **Backend `pytest -v`:** **`28 passed, 4 warnings in 27.78s`** (exit code `0`), including `test_regression_pdf_generation` (`POST` & `GET`).
- **Frontend build (`npm run build`):** Exit code `0` (`tsc -b && vite build`, `2746 modules`, `15.04s`).
- **Sample generated PDF saved at:** `backend/RailAI_Regression_Analysis_Report.pdf` (exact live HTTP size/timing verified right after restart).
- **Known limitations:**
  - Interactive browser click-to-download verification was not automated (`DevToolsActivePort` disabled on host).
  - Live PostgreSQL 16 verification is marked `NOT PERFORMED` inside Page 19 of the PDF (port `5432` not running locally).
  - Pre-existing non-blocking warnings: 4 pytest warnings (Starlette `httpx` + LightGBM `Pandas4Warning`); Vite `> 500 kB` chunk advisory.
