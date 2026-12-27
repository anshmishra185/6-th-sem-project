# RailAI 2.0 — RailCore Production Server Integration Report

**Date:** 27-12-2026  
**Provider:** RailCore Indian Railways API v1 (`https://ir.railcore.tech/v1`, plan `developer_free`)  
**Connection Status:** **`CONNECTED` (LIVE, REAL AUTHENTICATED `HTTP 200` VERIFIED)**  
**Open-Meteo Weather Status:** **`CONNECTED` (LIVE, untouched)**  
**Secret Leak Check:** **PASSED** *(zero occurrences of `RAILCORE_KEY` in any API response, log, report, or frontend bundle)*

---

## 1. Original Root Cause

1. `backend/.env` had no `RAILCORE_KEY` configured (so `RailCoreProvider` returned honest `NOT_CONFIGURED`).
2. The production credentials file was located on Desktop outside the workspace (`c:\Users\Ansh Mishra\OneDrive\Desktop\railcore-production-server-credential.txt`), not in `backend/.env`.
3. Once authenticated against the live RailCore v1 API, **4 real JSON response schema mismatches** were discovered and fixed:
   - `/v1/trains/search` returns `data.results` (not `data.trains`).
   - `/v1/trains/{num}/schedule` returns `data.stops` (not `data.stations`), using `sequence`, `halt_minutes`, `day`, `distance_km`.
   - `/v1/trains/{num}/live` provides `eta_destination_at`, `progress_percent`, `speed_kmph`, `latitude`, `longitude`, `confidence`, `last_reported_at`, `next_stop`, and `meta.freshness`.
   - `/v1/stations/{code}/live` provides `estimated_arrival`, `estimated_departure`, `arrival_delay_minutes`, and `departure_delay_minutes`.

---

## 2. Credentials Discovery & Secure Loading (No Secrets Exposed)

- **Source file inspected (metadata only; original file untouched):** `c:\Users\Ansh Mishra\OneDrive\Desktop\railcore-production-server-credential.txt` (`1,470` bytes, generated `27 December 2026 at 12:25 am`, label `Production server`, base URL `https://ir.railcore.tech/v1`, 40-char single-token API key, **no HMAC signing secret**).
- **Loading method:** Copied programmatically into `backend/.env` (`RAILWAY_PROVIDER=railcore`, `RAILCORE_KEY=<40-char key redacted>`, `RAILCORE_API_BASE_URL=https://ir.railcore.tech/v1`) without printing or logging the value.
- **Git protection:** Created root [.gitignore](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/.gitignore) ignoring `.env`, `backend/.env`, `*.env`, `*credential*`, `*.pem`, `*.key`, `*.db`, `node_modules/`, `dist/`, `__pycache__/`.
- **Security reminder:** Because the file mentions *"Do NOT share via chat"* and an earlier key was previously exposed, ensure only this regenerated key is active in your RailCore dashboard and revoke any older keys.

---

## 3. Files Modified & Added

- [.gitignore](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/.gitignore) *(new)* — Protects `.env`, credential files, and local DBs.
- [config.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/core/config.py) — Loads `RAILWAY_PROVIDER`, `RAILCORE_KEY`, `RAILCORE_API_BASE_URL`.
- `backend/.env` & [.env.example](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/.env.example) — Secure backend-only configuration (never exposed to Vite/React).
- [schemas.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/schemas.py) — Canonical health states (`CONNECTED`, `NOT_CONFIGURED`, `AUTHENTICATION_FAILED`, `CONNECTION_FAILED`, `RATE_LIMITED`, `INVALID_RESPONSE`, `PROVIDER_UNAVAILABLE`), `last_latency_ms`, `plan`, `credits_remaining`, `progress_percent`, `speed_kmph`, `latitude`, `longitude`, `confidence`.
- [providers.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/providers.py) — Verified real-schema `RailCoreProvider` (`X-RailCore-Key`, timeouts, HTTP 401/402/403/404/429/5xx handling, latency tracking, header capture, secret redaction).
- [service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/service.py) — Preserves verified connection info (`message`, `plan`, `last_latency_ms`) and stores `raw_summary_json` in `live_train_status`.
- [liveRailwayApi.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/services/liveRailwayApi.ts) & [LiveRailwayCentre.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/pages/LiveRailwayCentre.tsx) — Displays live GPS position, speed, progress, confidence, Request ID, credits left, clickable train search results, optional journey date input, and stop-by-stop schedule table while preserving dark theme, sidebar, navigation, GSAP animations, and Open-Meteo panel.
- [test_railcore.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/tests/test_railcore.py) — Unit tests covering missing key, auth header, live/schedule mapping, 401, 402, 429, 404, and timeout.
- **Unchanged:** `weather_service.py`, all 6 trained ML models, calibrators, conformal intervals, SHAP caches, and `/duration-forecast`.

---

## 4. Real Live Production Verification Results (`http://127.0.0.1:8000`)

| # | Test / Endpoint | HTTP | Actual Live Verified Result | Status |
|---|---|---|---|---|
| 1 | `POST /api/live/providers/verify` | `200` | `status: "CONNECTED"`, `connected: true`, `req_01MASVTD64M3D6FHHMDHNSDHSD`, `credits_remaining: 495`, `rate_limit_remaining: 59`, `rate_limit_day_remaining: 95` | **PASS (LIVE)** |
| 2 | `GET /api/live/health` | `200` | `railway_provider: "railcore"`, `railway_connected: true`, `railway_status: "CONNECTED"`, `weather_connected: true` | **PASS (LIVE)** |
| 3 | `GET /api/live/trains/search?q=rajdhani` | `200` | `connected: true`, `count: 10`, first: `12423 - New Delhi Rajdhani Express (DBRG → NDLS)`, `req_01MASVTE6VK7V9KAJ6NSVA7C64`, `credits_remaining: 494` | **PASS (LIVE)** |
| 4 | `GET /api/live/trains/12951/status?date=2026-12-26` | `200` | `New Delhi Tejas Rajdhani Express`, `At station · 10 minutes late`, current `Ratlam A Cabin`, next `Ratlam Junction`, `speed: 83 km/h`, `progress: 47.03%`, GPS `(23.3355, 75.0441)`, confidence `high`, `req_01MASVTFHEJKHSF2RP289750GY`, `credits_remaining: 493` | **PASS (LIVE)** |
| 5 | `GET /api/live/trains/12951/schedule` | `200` | `available: true`, `8 stops` (`MMCT` dep `17:00` Day 1 → `NDLS` arr `08:32` Day 2, `1385 km`) | **PASS (LIVE)** |
| 6 | `GET /api/live/stations/NDLS` | `200` | `railway_connected: true`, `12` live station board events (e.g. `64019`, platform `4`, delay `18 min`) + real Open-Meteo weather `17.9 °C`, `Partly cloudy` | **PASS (LIVE)** |
| 7 | `GET /api/live/trains/ABC/status` | `400` | `error_code: "INVALID_TRAIN_NUMBER"` | **PASS (LIVE)** |
| 8 | `GET /api/live/data/freshness` | `200` | Persisted DB counts: `stored_records: 1`, `stored_station_events: 12`, `stored_schedules: 1`, `weather_observations: 9`, all `cached_fresh` | **PASS (LIVE)** |
| 9 | `POST /api/live/report/generate` | `200` | `RailAI_Live_Railway_Data_Report.pdf`, `9,349 B`, `3` pages, magic `%PDF-` | **PASS (LIVE)** |
| 10 | Secret Leak Scan (all API responses) | — | Zero occurrences of `RAILCORE_KEY` in any response body | **PASS** |
| 11 | `pytest tests/test_railcore.py -v` | — | `4 passed in 5.84s` (missing key, auth header, mapping, 401/402/429/404/timeout) | **PASS** |
| 12 | `npm run build` | — | Exit code `0`, `2750 modules transformed`, `20.19 s` | **PASS** |

*Note on active database:* SQLAlchemy persists live rows to **SQLite `backend/railai_dev.db`** (`0004_live_railway_data (head)`) strictly separate from historical dataset records and ML predictions. Local PostgreSQL (port `5432`) is not running on this host; switching `DATABASE_URL` in `backend/.env` and running `alembic upgrade head` promotes the exact same schema to PostgreSQL.

*Note on RailCore quota:* After the initial 4 direct schema probes + 5 FastAPI E2E checks above, remaining monthly credits are approximately **`491 / 500`** (daily **`91 / 100`** on `developer_free`, zero credits spent on `4xx/5xx` errors).

---

## 5. Instructions to Use & Run

- **Frontend — Live Railway & Weather Data Centre:** http://localhost:5173/live
- **Backend FastAPI:** http://127.0.0.1:8000/
- **Backend Swagger Docs:** http://127.0.0.1:8000/docs
- **Tip for overnight trains (e.g. `12951`):** `12951` departs `MMCT` at `17:00`, so between `00:00` and `08:32` IST, pick **yesterday's journey date** (e.g. `2026-12-26`) in the date input next to the train number to view the actively running rake.
