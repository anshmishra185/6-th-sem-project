# RailAI 2.0 — Phase 6 Train Delay Propagation Analysis Implementation Report

**Date:** 27-12-2026  
**Database Migration:** `0005_delay_propagation (head)`  
**Graph Library:** `networkx 3.7`  
**ML Training Status:** **`DATA_INSUFFICIENT`** *(honest audit verdict — zero fabricated metrics or synthetic labels)*  
**Existing Integrations:** RailCore (`CONNECTED`), Open-Meteo (`connected`), all 6 trained ML models & `/propagation-risk` untouched.

---

## 1. Initial Project & Data Suitability Audit

### Historical Kaggle Dataset (`ir_train.csv`, 2018–2024)
- **Columns:** `45` journey-level aggregate columns (`journey_id`, `train_number`, `departure_date`, `distance_km`, `num_scheduled_stops`, `scheduled_travel_hours`, `delay_minutes`, `is_delayed`, etc.).
- **Suitability:** **NOT suitable** for station-to-station delay propagation — contains **zero** `station_code`, `station_sequence`, `scheduled_arrival`, `actual_arrival`, `scheduled_departure`, or `actual_departure` fields.

### Live RailCore Observations (`backend/railai_dev.db`)
- **Total raw snapshots:** `8` rows in `live_train_status` (`1` duplicate run deduplicated → **`7` unique `(train_number, journey_date)` runs**).
- **Deduplicated station/node entries:** **`1,790`** (`propagation_observations`).
- **Observed passed entries (with delay):** **`126`** (all from **`1` active run**: Train `12951`, `2026-12-26`; other `6` runs are scheduled/future dates with `0` passed stops).
- **Directly `reported` timestamps:** **`3`** (`timing_basis = 'reported'`); remaining timestamps are provider `estimated` / `predicted`.
- **Stopping observed stations:** **`4`**.
- **Consecutive observed pairs:** **`125`** (`6` delay increases, `12` recoveries, `107` unchanged).

### Scientific Verdict
Training CatBoost/XGBoost/LightGBM propagation regressors, SHAP, or split conformal intervals on **1 unique observed journey (`3` directly reported timestamps)** would severely overfit and violate scientific integrity. Therefore, Phase 6 implements:
- Complete **leak-free station-level ingestion & deduplication pipeline** (`data_pipeline.py`).
- Complete **observed delay propagation analysis engine** (`engine.py`).
- Real **NetworkX `DiGraph` route connectivity & shared hub analysis** (`network_graph.py`).
- Honest **`DATA_INSUFFICIENT` ML / SHAP / Reliability registry & HTTP 503 gates** (`>= 50` unique observed journeys & `>= 500` directly reported timestamps required).
- Complete **ReportLab + Matplotlib PDF export** (`pdf_service.py`) and **React dashboard** (`/delay-propagation`).

---

## 2. Files Created & Modified

### Database & Dependencies
- [requirements.txt](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/requirements.txt) — Added `networkx>=3.4` (`networkx 3.7` installed).
- [models.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/database/models.py) — Added `PropagationObservation` (unique index on `(train_number, journey_date, station_sequence)`), `StationImpactAnalytic`, and `PropagationModelMetadata`.
- [0005_delay_propagation.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/alembic/versions/0005_delay_propagation.py) — Applied cleanly to `backend/railai_dev.db`.

### Backend Services & API Routes
- `backend/app/services/propagation/`:
  - [__init__.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/__init__.py)
  - [data_pipeline.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/data_pipeline.py)
  - [network_graph.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/network_graph.py)
  - [engine.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/engine.py)
  - [pdf_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/pdf_service.py)
- [propagation.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/routes/propagation.py) — Registered in [router.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/router.py).

### React Frontend
- [propagationApi.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/services/propagationApi.ts)
- [DelayPropagationCentre.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/pages/DelayPropagationCentre.tsx) — Mounted at **`/delay-propagation`** in [App.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/App.tsx) and [navigation.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/components/layout/navigation.ts) (existing `/propagation-risk` preserved untouched).

### Tests
- [test_propagation.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/tests/test_propagation.py)

---

## 3. Verified Live Results (`http://127.0.0.1:8000`)

| Check / Endpoint | HTTP | Observed Live Output | Status |
|---|---|---|---|
| `GET /api/propagation/health` | `200` | `descriptive_analysis_ready: true`, `network_graph_ready: true`, `ml_propagation_status: "DATA_INSUFFICIENT"` | **PASS** |
| `GET /api/propagation/summary` | `200` | `7` unique runs (`1` observed), `1,790` station entries, `126` observed, `3` reported, `125` consecutive pairs (`+6 / -12 / =107`) | **PASS** |
| `GET /api/propagation/trains/12951/timeline?date=2026-12-26` | `200` | `126/235` observed (`53.6%`), initial `11.0m`, latest `8.0m`, max `13.0m`, `+6 / -12 / =107` | **PASS** |
| `GET /api/propagation/network` | `200` | `networkx 3.7`: **`90` stations, `96` directed segments, `1` component, `14` shared hubs** (top: `NDLS` [`12304, 12424, 12951`], `DDU` [`12304, 12424, 22318`], `JAT`, `LDH`, `UMB`, `SRE`) | **PASS** |
| `POST /api/propagation/predict` | `503` | `error_code: "DATA_INSUFFICIENT"` (honest refusal — zero fake predictions) | **PASS** |
| `POST /api/propagation/xai/explain` | `503` | `error_code: "DATA_INSUFFICIENT"` | **PASS** |
| `GET /api/propagation/trains/ABC/timeline` | `400` | `error_code: "INVALID_TRAIN_NUMBER"` | **PASS** |
| `GET /api/propagation/trains/12951/timeline?date=2026-02-30` | `400` | `error_code: "INVALID_CALENDAR_DATE"` | **PASS** |
| `POST /api/propagation/report/generate?train=12951` | `200` | `RailAI_Delay_Propagation_Report.pdf`, **`87,812 B`, `3` pages**, `%PDF-` | **PASS** |
| `GET /api/live/health` (regression check) | `200` | RailCore `CONNECTED`, Open-Meteo `connected` | **PASS** |
| `pytest tests/test_propagation.py -v` | — | **`5 passed in 11.03s`** | **PASS** |
| `npm run build` | — | **Exit code `0`**, `2752 modules transformed`, `16.47 s` | **PASS** |

*Database Note:* Currently persisting cleanly to SQLite `backend/railai_dev.db` (`0005_delay_propagation (head)`) with PostgreSQL-compatible schema. Local PostgreSQL port `5432` is not running on this host.

---

## 4. Remaining Improvements & Path to ML Training

1. Poll RailCore live runs daily across multiple routes/dates (keeping Free-plan quota in mind) and click **Sync Live Observations** (`POST /api/propagation/ingest`).
2. Once `>= 50` unique observed multi-station journeys and `>= 500` directly `reported` station timestamps accumulate (or an authorised historical station-level dataset is supplied), train CatBoost/XGBoost/LightGBM propagation regressors using chronological journey-aware splits, add TreeSHAP global/local explanations, and fit split conformal intervals (80%/90%/95%).

---

## 5. Live Links

- **Delay Propagation Intelligence Centre (Phase 6):** http://localhost:5173/delay-propagation
- **Live Railway & Weather Data Centre (Phase 5):** http://localhost:5173/live
- **Backend FastAPI:** http://127.0.0.1:8000/
- **Backend Swagger Docs:** http://127.0.0.1:8000/docs
- **Propagation PDF Download:** http://127.0.0.1:8000/api/propagation/report/generate?train=12951
