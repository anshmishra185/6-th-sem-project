# RailAI 2.0 — Backend, Frontend & REST API Test Report

**Test Date:** 2026-12-24  
**Scope:** Backend startup, database verification, REST API endpoint probing, dataset integration, automated Pytest suite, frontend build & API contract verification. **Zero ML training, inference, SHAP, or UI redesign performed.**

---

## 1. Environment & Server Startup Results

| Component | Terminal / Task | URL | Result | Notes |
|---|---|---|---|---|
| **Backend (FastAPI + Uvicorn)** | `RAILAI-BACKEND` (`task-410`) | `http://127.0.0.1:8000` | **PASS** | Running live; indexed 100,000 real Kaggle rows across 5,996 trains and 16 zones in ~3 seconds |
| **Swagger UI (`/docs`)** | `RAILAI-BACKEND` | `http://127.0.0.1:8000/docs` | **PASS** | HTTP `200` (4 ms) |
| **OpenAPI Schema (`/openapi.json`)** | `RAILAI-BACKEND` | `http://127.0.0.1:8000/openapi.json` | **PASS** | HTTP `200` (102 ms, 24,970 B) |
| **Frontend (React + Vite)** | `RAILAI-FRONTEND` (`task-10`) | `http://localhost:5173/` | **PASS** | Running live in separate daemon task |
| **PostgreSQL Server (port 5432)** | Local host probe | `127.0.0.1:5432` | **NOT CONFIGURED** | Port 5432 timed out (PostgreSQL service not running locally). Backend cleanly runs with SQLite dev DB (`backend/railai_dev.db`); `docker-compose.yml` is provided for PostgreSQL 16. |
| **Live Browser DevTools Inspection** | Chrome remote debug | `http://localhost:5173` | **NOT TESTED** | `DevToolsActivePort` not found — Chrome remote debugging is not enabled on this host. |

---

## 2. Database Verification (`backend/railai_dev.db`)

- **Alembic Current Revision:** `0001_initial_schema (head)` — **PASS**
- **Tables Present (6):** `alembic_version` (1), `api_activity_logs` (139), `dataset_metadata` (2), `prediction_request_logs` (14), `system_config` (0), `users` (0) — **PASS**
- **Safe CRUD Probe (`system_config`):** `INSERT` → `SELECT` → `DELETE` verified (`remaining: 0`) — **PASS**
- **PostgreSQL Live Connection:** **NOT CONFIGURED** (service offline locally; SQLAlchemy + Alembic schema is PostgreSQL-compatible via `DATABASE_URL`).

---

## 3. Dataset Integration Results

- **Dataset Path:** `C:\Users\Ansh Mishra\OneDrive\Desktop\indian-railways-predict-train-delay` + dictionary copy at `backend/dataset/ir_data_dictionary.csv`
- **Train CSV:** `ir_train.csv` (337 MB, 45 columns; `100,000` rows indexed at startup per `MAX_ANALYTICS_ROWS=100000`) — **PASS**
- **Test CSV:** `ir_test.csv` (76 MB, 42 columns) — **PASS**
- **Sample Real Metrics Returned by `/api/analytics/overview`:**
  - `total_historical_journeys`: `100,000`
  - `total_delayed_journeys`: `71,927` (`71.9%`)
  - `total_on_time_journeys`: `28,073` (`28.1%`)
  - `avg_delay_minutes`: `97.7 min` (`avg_delayed_only_minutes`: `133.1 min`, `max_delay_minutes`: `494 min`)
  - `unique_trains_in_sample`: `5,996`, `unique_zones`: `16`
  - `model_roc_auc`: `null` (strictly honest — no ML)
- **Station Data Constraint:** Individual station names/codes do not exist in the Kaggle CSV — only `source_station_category` and `destination_station_category` (`A1`, `A`, `B`, `C`, `D`, `E`). Station endpoints honestly expose categories only.

---

## 4. Complete REST API Endpoint Test Matrix (45 Live Probes)

### System APIs
| Method | Endpoint | HTTP | Latency | Status |
|---|---|---|---|---|
| GET | `/` | 200 | 116 ms | **PASS** |
| GET | `/docs` | 200 | 4 ms | **PASS** |
| GET | `/openapi.json` | 200 | 102 ms | **PASS** |
| GET | `/api/health` (`127.0.0.1`) | 200 | 19 ms | **PASS** |
| GET | `/api/health` (`localhost`) | 200 | 2,030 ms | **PASS** (IPv6 fallback delay — fixed in frontend `api.ts`) |
| GET | `/api/system/status` | 200 | 40 ms | **PASS** |
| GET | `/api/system/info` | 200 | 39 ms | **PASS** |
| GET | `/api/system/dataset-status` | 200 | 31 ms | **PASS** |

### Dataset APIs
| Method | Endpoint | HTTP | Latency | Status |
|---|---|---|---|---|
| GET | `/api/dataset/info` | 200 | 16 ms | **PASS** |
| GET | `/api/dataset/schema` | 200 | 30 ms | **PASS** |
| GET | `/api/dataset/columns` | 200 | 14 ms | **PASS** |
| GET | `/api/dataset/summary` | 200 | 31 ms | **PASS** |
| GET | `/api/dataset/records?page=1&page_size=5` | 200 | 23 ms | **PASS** |
| GET | `/api/dataset/records/IR01717809` | 200 | 35 ms | **PASS** |
| GET | `/api/dataset/records/INVALID` | 400 | 32 ms | **PASS** (proper validation) |
| GET | `/api/dataset/missing-values` | 200 | 16 ms | **PASS** |
| POST | `/api/dataset/search` | 200 | 22 ms | **PASS** |

### Train APIs
| Method | Endpoint | HTTP | Latency | Status |
|---|---|---|---|---|
| GET | `/api/trains?page=1&page_size=5` | 200 | 118 ms | **PASS** |
| GET | `/api/trains/search?q=12952` | 200 | 89 ms | **PASS** |
| GET | `/api/trains/delays?min_avg_delay=15&page=1&page_size=5` | 200 | 112 ms | **PASS** |
| GET | `/api/trains/12536` | 200 | 31 ms | **PASS** |
| GET | `/api/trains/history/12536?limit=3` | 200 | 88 ms | **PASS** |
| GET | `/api/trains/invalid` | 400 | 15 ms | **PASS** (proper validation) |

### Station Category APIs (`A1`–`E`)
| Method | Endpoint | HTTP | Latency | Status |
|---|---|---|---|---|
| GET | `/api/stations` | 200 | 36 ms | **PASS** |
| GET | `/api/stations/search?q=A1` | 200 | 40 ms | **PASS** |
| GET | `/api/stations/A1` | 200 | 34 ms | **PASS** |
| GET | `/api/stations/history/A1?limit=3` | 200 | 15 ms | **PASS** |

### Historical Descriptive Analytics APIs
| Method | Endpoint | HTTP | Latency | Status |
|---|---|---|---|---|
| GET | `/api/analytics` | 200 | 40 ms | **PASS** |
| GET | `/api/analytics/overview` | 200 | 25 ms | **PASS** |
| GET | `/api/analytics/monthly` | 200 | 28 ms | **PASS** |
| GET | `/api/analytics/delay-distribution` | 200 | 42 ms | **PASS** |
| GET | `/api/analytics/train-performance` | 200 | 33 ms | **PASS** |
| GET | `/api/analytics/station-performance` | 200 | 19 ms | **PASS** |
| GET | `/api/analytics/time-patterns` | 200 | 24 ms | **PASS** |

### Placeholder ML & Model Status APIs (Expected Not-Configured Responses)
| Method | Endpoint | HTTP | Latency | Status |
|---|---|---|---|---|
| GET | `/api/predictions` (DB request log) | 200 | 20 ms | **PASS** |
| GET | `/api/models` | 200 | 34 ms | **NOT CONFIGURED** (`available: false`) |
| GET | `/api/models/status` | 200 | 45 ms | **NOT CONFIGURED** |
| GET | `/api/models/versions` | 200 | 16 ms | **NOT CONFIGURED** |
| GET | `/api/models/metrics` | 200 | 18 ms | **NOT CONFIGURED** (`roc_auc: null`) |
| GET | `/api/models/comparison` | 200 | 16 ms | **NOT CONFIGURED** (`available: false`) |
| GET | `/api/explainability/status` | 200 | 31 ms | **NOT CONFIGURED** |
| GET | `/api/reliability/status` | 200 | 31 ms | **NOT CONFIGURED** |
| POST | `/api/predict/classification` | 503 | 59 ms | **NOT CONFIGURED** (expected, logged to DB) |
| POST | `/api/predict/duration` | 503 | 31 ms | **NOT CONFIGURED** (expected, logged to DB) |
| POST | `/api/predict/complete` | 503 | 31 ms | **NOT CONFIGURED** (expected, logged to DB) |
| POST | `/api/predict/propagation-risk` | 503 | 36 ms | **NOT CONFIGURED** (expected, logged to DB) |

### CORS Preflight
- `OPTIONS /api/analytics` with `Origin: http://localhost:5173` → HTTP `200`, `Access-Control-Allow-Origin: http://localhost:5173` — **PASS**

### Missing / Unimplemented Advanced ML Endpoints (Intentional — Future ML Phase)
- `GET /api/explainability/global`, `GET /api/explainability/prediction/{id}`, `POST /api/explainability/generate` → **NOT IMPLEMENTED** (ML phase)
- `GET /api/reliability/metrics`, `POST /api/reliability/estimate` → **NOT IMPLEMENTED** (ML phase)
- `GET /api/propagation/network` → **NOT IMPLEMENTED** (requires linked rake/event data + GNN)
- `GET /api/monitoring/overview` → **NOT IMPLEMENTED** (requires production inference logs)

---

## 5. Real Integration Bugs Found & Fixed

1. **Windows IPv6 `localhost` Latency Bug (`src/services/api.ts`)**
   - `http://localhost:8000/api/health` took **2,030 ms** vs **19 ms** on `http://127.0.0.1:8000` (100× slower, risking false timeouts against the 3,000 ms health probe).
   - **Fix:** Updated default `API_BASE_URL` to `http://127.0.0.1:8000`.
2. **`GET /api/predictions` Payload Shape Mismatch (`src/services/predictionService.ts`)**
   - Backend returns placeholder log rows (`id`, `endpoint`, `service_status`, `message`, `created_at`), whereas `PredictionHistory.tsx` expects `PredictionHistoryRecord` fields (`prediction_id`, `origin`, `destination`, etc.).
   - **Fix:** Added a safe mapper inside `fetchPredictionHistory()` so placeholder logs never crash the UI or fabricate prediction outcomes.
3. **False `available: true` Override on `/api/models/metrics` (`src/services/analyticsService.ts`)**
   - `fetchModelMetrics()` hardcoded `available: true`, which would falsely label the placeholder response as `"Verified Backend Metrics"`.
   - **Fix:** Preserved backend's actual `Boolean(res.data.available)`.
4. **False `available: true` Override on `/api/models/comparison` (`src/services/intelligenceService.ts`)**
   - `fetchMultiModelComparison()` hardcoded `available: true` and passed empty `models: []`.
   - **Fix:** Preserved `Boolean(res.data.available)` and kept `PENDING_MULTI_MODEL_LIST` displayed honestly as `"Awaiting Training"`.

---

## 6. Automated Test Results

- **Backend Pytest (`pytest -v`):** **PASS — 8 passed, 0 failed** (3.72s)
  - `test_root_and_system_endpoints` — PASS
  - `test_cors_headers` — PASS
  - `test_dataset_endpoints_and_filtering` — PASS
  - `test_validation_and_not_found_errors` — PASS
  - `test_train_and_station_apis` — PASS
  - `test_descriptive_analytics_apis` — PASS
  - `test_prediction_and_model_placeholders` — PASS
  - `test_missing_dataset_returns_503` — PASS
- **Frontend Production Build (`tsc -b && vite build`):** **PASS — 0 errors** (2,739 modules transformed in 21.76s).

---

## 7. Remaining Issues / Next Steps

1. **PostgreSQL Local Service:** Currently stopped/not installed on port 5432; dev mode runs cleanly on SQLite (`railai_dev.db`). Run `docker compose up --build` in `backend/` to run with PostgreSQL 16.
2. **Browser DevTools Live Walkthrough:** Enable Chrome remote debugging (`chrome://inspect/#remote-debugging`) if you want automated browser console/network inspection.
3. **ML Integration (Separate Future Phase):** Prediction, SHAP, multi-model comparison, conformal reliability, and propagation endpoints remain intentionally `NOT CONFIGURED` / `NOT IMPLEMENTED`.
