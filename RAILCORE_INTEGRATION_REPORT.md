# RailAI 2.0 — RailCore Indian Railways API Integration Report

**Date:** 27-12-2026  
**Provider:** RailCore Indian Railways API v1 (`https://ir.railcore.tech/v1`)  
**Documentation Verified:**
- Quickstart: https://railcore.tech/docs/quickstart
- Live Train Status: https://railcore.tech/docs/api/live-train
- Train Schedule: https://railcore.tech/docs/api/train-schedule
- Live Station Board: https://railcore.tech/docs/api/live-station (`GET /v1/stations/{station_code}/live?window_hours=4` — included on Free plan)

**Current Connection Status:** **`NOT_CONFIGURED`** *(awaiting your regenerated `RAILCORE_KEY` in `backend/.env`)*  
**Open-Meteo Weather Status:** **`CONNECTED` (LIVE, untouched)**

---

## 1. Root Cause of `NOT_CONFIGURED`

1. Previously, `backend/.env` contained no railway provider configuration, and no `RailCoreProvider` adapter existed in `backend/app/services/live_railway/providers.py`.
2. `backend/.env` is now configured with:
   ```env
   RAILWAY_PROVIDER=railcore
   RAILCORE_KEY=
   RAILCORE_API_BASE_URL=https://ir.railcore.tech/v1
   ```
3. `RAILCORE_KEY` is intentionally left **blank** so no exposed or fabricated key is ever written. Until you paste your regenerated key into `backend/.env` and restart FastAPI, `RailCoreProvider` honestly reports `NOT_CONFIGURED` with `missing_env_vars: ["RAILCORE_KEY"]`.

---

## 2. Configuration Variables

| Variable | Current Value | Notes |
|---|---|---|
| `RAILWAY_PROVIDER` | `railcore` | Activates `RailCoreProvider` |
| `RAILCORE_KEY` | *(empty — paste your new key)* | Sent strictly via `X-RailCore-Key` header; never logged or returned |
| `RAILCORE_API_BASE_URL` | `https://ir.railcore.tech/v1` | Official RailCore v1 production base URL (no v1 sandbox) |
| `REQUEST_TIMEOUT_SECONDS` | `12` | HTTP client timeout |
| `LIVE_CACHE_TTL_SECONDS` | `300` | Fresh cache window (5 min) to preserve Free plan quota |
| `LIVE_STALE_AFTER_SECONDS` | `900` | Threshold before cached rows are marked `stale`/`expired` |
| `WEATHER_PROVIDER` | `open_meteo` | Keyless live weather (unchanged) |

---

## 3. Files Modified & Added

- [config.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/core/config.py) — Added `railcore_key` and `railcore_api_base_url`.
- [backend/.env.example](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/.env.example) & `backend/.env` — Added RailCore keys with blank `RAILCORE_KEY=`.
- [schemas.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/schemas.py) — Added `last_request_id`, `credits_remaining`, `rate_limit_*`, `provider_freshness`, and `stations` fields.
- [providers.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/providers.py) — Implemented `RailCoreProvider` with:
  - `X-RailCore-Key` header (no HMAC signing required for Free plan).
  - `GET /v1/trains/{train_number}/live?date=YYYY-MM-DD` (defaults to current `Asia/Kolkata` date).
  - `GET /v1/trains/{train_number}/schedule` (full ordered stop timetable).
  - `GET /v1/trains/search?q={query}` (Free-plan catalog search).
  - `GET /v1/stations/{station_code}/live?window_hours=4` (Free-plan live station board).
  - Capture of `X-RailCore-Request-ID`, `X-RailCore-Credits-Cost`, `X-RailCore-Credits-Remaining`, `X-RailCore-RateLimit-*`.
  - Exact error mapping: `401`/`403` → `AUTHENTICATION_FAILED` (`INVALID_API_KEY`, `SCOPE_MISSING`), `402` → `RATE_LIMITED` (`CREDITS_EXHAUSTED`), `429` → `RATE_LIMITED` (honors `Retry-After`), `404` → clean `None`, timeout/5xx → `DISCONNECTED`.
  - Active `check_connection()` verifying `/trains/12951/schedule` (never falsely reports `CONNECTED` before a real `200` response).
- [service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/service.py) — Persists `request_id`, `credits_remaining`, `provider_freshness`, and `stations` in `raw_summary_json` of `live_train_status`; propagates exact `error_code` and `request_id`.
- [liveRailwayApi.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/services/liveRailwayApi.ts) — Added optional `date` parameter and RailCore quota/request-ID fields.
- [LiveRailwayCentre.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/pages/LiveRailwayCentre.tsx) — Added optional journey date picker, `Request ID` / `Credits left` display, and stop-by-stop **Schedule** table. Existing UI, sidebar, theme, GSAP animations, and Open-Meteo weather panel preserved.
- [test_railcore.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/tests/test_railcore.py) & [test_live_railway.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/tests/test_live_railway.py) — Full RailCore unit + error-path tests.
- **Unchanged:** `weather_service.py` (Open-Meteo weather integration untouched).

---

## 4. Application API Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/live/health` | Overall health + `railway_provider: "railcore"` + `railway_status` + `weather_status` |
| `GET /api/live/providers` | Audited provider catalogue |
| `GET /api/live/providers/status` | Detailed status (pass `?verify=true` to run live auth probe) |
| `POST /api/live/providers/verify` | Explicit live auth probe against RailCore |
| `GET /api/live/trains/search?q=...` | RailCore catalog search (`GET /v1/trains/search`) |
| `GET /api/live/trains/{train_number}/status?date=YYYY-MM-DD` | RailCore live running status (defaults to IST date) |
| `POST /api/live/trains/{train_number}/refresh` | Force refresh bypassing cache |
| `GET /api/live/trains/{train_number}/schedule` | RailCore static timetable/route |
| `GET /api/live/stations/{station_code}` | RailCore live station board + real live Open-Meteo weather |
| `GET /api/live/data/freshness` | Cache TTL policies, record counts & age |

---

## 5. Actual Verification & Test Results

| # | Test Case | Result | Status |
|---|---|---|---|
| 1 | API Authentication (missing key) | Live FastAPI returned `NOT_CONFIGURED`, `missing_env_vars: ["RAILCORE_KEY"]`; mocked `200` probe verified `X-RailCore-Key` header & `CONNECTED` | **PASS (mocked auth; live key pending)** |
| 2 | Live Train Status `12951` | Live API honestly returned `available: false`, `error_code: "RAILWAY_PROVIDER_NOT_CONFIGURED"`, `status: null`. Mocked RailCore v1 payload mapped `delay_minutes=18`, `request_id="req_live_12951"`, `credits_remaining=498`, `age_seconds=45` | **PASS (unit + honest live)** |
| 3 | Train Schedule `12951` | Live API returned `NOT_CONFIGURED`; mocked RailCore schedule mapped ordered stops (`MMCT` → `NDLS`, `1388 km`) | **PASS (unit + honest live)** |
| 4 | Invalid API Key (`HTTP 401`) | Mapped to `AUTHENTICATION_FAILED` (`INVALID_API_KEY`) with `X-RailCore-Request-ID` | **PASS (unit test)** |
| 5 | Invalid Train Number (`ABC`) | Live FastAPI returned `HTTP 400 INVALID_TRAIN_NUMBER` | **PASS (LIVE)** |
| 6 | Rate Limit / Exhaustion (`429` & `402`) | Both mapped to `RATE_LIMITED` (`RATE_LIMITED` / `CREDITS_EXHAUSTED`, honors `Retry-After`) | **PASS (unit test)** |
| 7 | Provider Timeout | Mapped to `DISCONNECTED` (`RAILCORE_TIMEOUT`) | **PASS (unit test)** |
| 8 | Frontend Connection & Build | `npm run build` exited `0` (`2750 modules`, `23.18 s`); wired to `/api/live/*` | **PASS** |
| 9 | Database Storage | Active DB is **SQLite `backend/railai_dev.db`** at Alembic `0004_live_railway_data (head)` (PostgreSQL port `5432` is NOT running on this machine). Schema is PostgreSQL-compatible & keeps live rows strictly separate from historical dataset, ML predictions, SHAP, calibration, and conformal intervals | **SQLite PASS / PostgreSQL NOT RUNNING** |
| 10 | Open-Meteo Weather Integration | Verified live `GET /api/live/weather?station=NDLS&refresh=true` → `200`, `18.1 °C`, feels `19.6 °C`, humidity `86%`, wind `3.3 km/h`, `Partly cloudy`, observed `27-12-2026 00:15` IST | **PASS (LIVE)** |

**Real RailCore Quota Remaining / Request ID:** *Not yet available — no `RAILCORE_KEY` is currently set in `backend/.env`, so zero live requests have been sent to `https://ir.railcore.tech/v1`.*

**Automated Pytest Suite:** `pytest tests/test_railcore.py tests/test_live_railway.py -v` → **`11 passed, 1 warning in 10.80s`**.

---

## 6. Remaining Steps to Go Live

1. Generate your replacement Free-plan API key in the RailCore dashboard.
2. Paste it into **`backend/.env`**:
   ```env
   RAILWAY_PROVIDER=railcore
   RAILCORE_KEY=your_new_regenerated_key_here
   RAILCORE_API_BASE_URL=https://ir.railcore.tech/v1
   ```
3. Restart FastAPI (`http://127.0.0.1:8000`).
4. Open **http://localhost:5173/live** and click **Verify Connection** (`POST /api/live/providers/verify`) to confirm `CONNECTED`, inspect your real `X-RailCore-Request-ID`, and view `credits_remaining`.
5. *(Optional — PostgreSQL)* Start local PostgreSQL on port `5432`, set `DATABASE_URL=postgresql+psycopg://...` in `backend/.env`, and run `python -m alembic upgrade head`.
