# RailAI 2.0 — Phase 6 Data Insufficiency Resolution Report

**Date:** 27-12-2026  
**Database Migration:** `0006_propagation_recovery (head)`  
**Lifecycle State:** **`DATA_COLLECTION_IN_PROGRESS`** *(ML Training honestly BLOCKED until `50` journeys & `500` directly reported timings are collected)*  
**Thresholds Preserved:** `MIN_JOURNEYS_FOR_ML = 50` | `MIN_REPORTED_OBSERVATIONS_FOR_ML = 500` *(NOT lowered!)*  
**Existing Integrations:** RailCore (`CONNECTED`, `credits_remaining: 445`), Open-Meteo (`connected`), all 6 trained ML models & `/propagation-risk` untouched.

---

## 1. Exact Original Problem & Missing Fields

- **Uploaded Kaggle Dataset (`ir_train.csv`, 2018–2024):** Strictly journey-level (`45` columns). Missing: `station_code`, `station_sequence`, `scheduled_arrival`, `actual_arrival`, `scheduled_departure`, `actual_departure`. Cannot be imported as station-level propagation data.
- **Initial Live RailCore DB (before recovery):** `7` unique runs (`1` duplicate snapshot skipped), **`1` observed journey (`12951`, `2026-12-26`)**, **`3` directly reported timestamps**, **`1,664` missing actual/observed timestamps**, `7/7` incomplete journeys.

---

## 2. Database Changes (`0006_propagation_recovery`)

- [models.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/database/models.py) & [0006_propagation_recovery.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/alembic/versions/0006_propagation_recovery.py):
  - **`observation_collection_logs`** — Logs every quota-safe RailCore collector attempt (`request_id`, `credits_remaining`, `total_stations`, `observed_stations`, `reported_stations`, `status`, `error_message`).
  - **`imported_propagation_datasets`** — Audit & validation report for every CSV/JSON station-level historical dataset upload (`rows_received`, `rows_valid`, `rows_rejected`, `duplicates_skipped`, `journeys_imported`, `reported_rows_imported`, `status`, `validation_report_json`).
- Updated [data_pipeline.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/data_pipeline.py) so live RailCore re-syncs only rebuild `data_source='railcore'` rows and **preserve** imported historical CSV/JSON rows.

---

## 3. Services & APIs Implemented

### Backend Services (`backend/app/services/propagation/`)
- [collector_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/collector_service.py) — Quota-safe RailCore collector (`max_requests` cap `1..10`, `reserve_credits` floor default `50`, stops automatically on `RATE_LIMITED` / `AUTHENTICATION_FAILED` / low credits; strictly preserves `timing_basis='reported'` vs `estimated`/`predicted`).
- [importer_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/importer_service.py) — Strict CSV/JSON historical importer requiring `train_number`, `journey_date`, `station_code`, `station_sequence` + valid timestamps/delays; rejects Kaggle journey-level CSVs with `HTTP 400 MISSING_REQUIRED_COLUMNS`; deduplicates `(train_number, journey_date, station_sequence)` and computes `delay_change_minutes` strictly inside each journey.
- [dataset_builder.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/propagation/dataset_builder.py) — Computes all **10 Data Suitability Dashboard metrics**, exact lifecycle state (`DATA_INSUFFICIENT`, `DATA_COLLECTION_IN_PROGRESS`, `DATA_VALIDATION_FAILED`, `DATA_READY_FOR_TRAINING`), and blocker list.

### New FastAPI Endpoints ([propagation.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/routes/propagation.py))
- `GET /api/propagation/suitability` — All 10 metrics + lifecycle state + blockers.
- `GET /api/propagation/collection/status` — Collector watchlist, attempts, latest credits, recent logs.
- `POST /api/propagation/collection/run` — Quota-safe RailCore collection run.
- `GET /api/propagation/import/schema` — Documented CSV/JSON schema & validation rules.
- `GET /api/propagation/imports` — Historical import audit log.
- `POST /api/propagation/import` — Multipart CSV/JSON upload & strict validation.
- `POST /api/propagation/train` — Strict gate returning **`HTTP 503 DATA_INSUFFICIENT`** until audit passes.

### Frontend ([propagationApi.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/services/propagationApi.ts), [DelayPropagationCentre.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/pages/DelayPropagationCentre.tsx))
- Added **5. Data Suitability (10 Checks)** card with lifecycle badge & progress bars (`journeys / 50`, `reported / 500`).
- Added **6. Quota-Safe Collector & Historical CSV/JSON Import** panel (`Run Quota-Safe Collector`, date picker, API call cap, `Upload & Validate` file input, validation summary).
- Preserved NetworkX graph, observed delay timeline, delay transitions chart, PDF export, sidebar, dark theme, and GSAP animations.

---

## 4. Actual Live Verification Results

### 1-Credit Live Collector Verification (`POST /api/propagation/collection/run`)
- Collected completed run **`12951` (`2026-12-26`)**:
  - Request ID: **`req_01MAV8VRC8C3JSXCD35APWSX7D`**
  - Credits remaining: **`445 / 500`**
  - Result: **`8 / 8` stopping stations observed**, **`5` directly `reported` timestamps** (up from `3`!).
  - **`incomplete_journeys` dropped from `7 → 6`**, freshness updated to `cached_fresh` (`27-12-2026 13:41` IST).
  - **`lifecycle_state`:** transitioned honestly from `DATA_INSUFFICIENT` → **`DATA_COLLECTION_IN_PROGRESS`**.

### Current 10-Metric Suitability Snapshot
| Metric | Before | After 1-Credit Run |
|---|---|---|
| Total unique journeys | `7` | `7` |
| Valid observed journeys | `1` | `1` |
| Total station observations | `1,790` | `1,563` |
| Valid reported timings | `3` | **`5`** |
| Missing station timestamps | `1,664` | `1,555` |
| Duplicate observations skipped | `1` | `2` |
| Incomplete journeys | `7` | **`6`** |
| Data freshness | `expired` | **`cached_fresh`** |
| Eligible training pairs | `125` *(passing nodes)* | `7` *(completed stopping pairs)* |
| Remaining to train ML | `49` journeys / `497` reported | **`49` journeys / `495` reported** |

### Automated Tests & Build
| Check | Result | Status |
|---|---|---|
| `pytest tests/test_propagation_recovery.py tests/test_propagation.py -v` | **`9 passed in 10.78s`** (tests 10 metrics, unchanged `50/500` thresholds, HTTP `503` train gate, Kaggle CSV rejection `HTTP 400`, valid station CSV import + dedup + row rejection + DB cleanup, unconfigured collector guard, NetworkX, PDF) | **PASS** |
| `POST /api/propagation/train` (live) | `HTTP 503 DATA_INSUFFICIENT` with exact remaining counts | **PASS** |
| `npm run build` | Exit code `0`, `2752 modules transformed`, `17.24 s` | **PASS** |

*Note on database:* Active DB is SQLite `backend/railai_dev.db` (`0006_propagation_recovery (head)`); PostgreSQL port `5432` is not currently running on this host.

---

## 5. Honest Remaining Steps to Unlock ML Training

1. **Option A (Historical Station-Level Import):** Upload a genuine station-level CSV/JSON dataset matching `GET /api/propagation/import/schema` directly via **Upload & Validate** on http://localhost:5173/delay-propagation.
2. **Option B (Daily Quota-Safe Live Collection):** Run the collector daily on completed journeys (`max_requests: 1..5`, `reserve_credits: 50`) — note that on the RailCore `developer_free` plan (`500 req/month`, `445` left), collecting `50` completed journeys directly takes ~50 calls, and because RailCore's `/v1/trains/{num}/live` endpoint typically marks only a subset of stations as `timing_basis='reported'` (`5` reported stops on `12951`), reaching `500` directly reported timestamps is fastest via combining live collection with a genuine historical station-level CSV/JSON import.
3. Once `eligible_for_training == true`, CatBoost/XGBoost/LightGBM propagation regressors can be trained on chronological journey-aware splits without overwriting any of the existing 6 general models.
