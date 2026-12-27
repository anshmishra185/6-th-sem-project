# RailAI 2.0 — Phase 5 Live Railway Data Integration Implementation Report

**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Completed:** 26-12-2026  
**Database Migration:** `0004_live_railway_data (head)`  

---

## 1. Summary of What Was Built

Phase 5 connects RailAI 2.0 with verified, authorised external data sources while strictly preserving all 6 trained ML models, probability calibrators, split conformal intervals, SHAP caches, existing PDF exports, and the RailAI 2.0 UI design/theme/navigation (including `/duration-forecast`).

### Strict Honesty Compliance
- **Official Indian Railways / CRIS / NTES / IRCTC** do **not** provide a free public self-serve REST API. RailAI 2.0 **does not scrape**, bypass CAPTCHAs, or fabricate live train running statuses.
- When no authorised railway API key is configured (`RAILWAY_PROVIDER=none`, default), every railway endpoint returns an honest `not_configured` / `disconnected` status with zero mock records.
- **Open-Meteo Weather API** (keyless free REST API, CC-BY 4.0) **is actively integrated and verified live** against real Indian railway station coordinates (`16` major junctions).
- **Zero-fabrication ML gate:** Raw live weather metrics are NOT input columns in the trained 40-feature models. Incomplete live payloads are rejected with HTTP `422 MISSING_MODEL_FEATURES` rather than fabricating locomotive, coach, rake, maintenance, or historical corridor features.

---

## 2. Files Created & Modified

### Documentation & Config
- [RAILAI_RAILWAY_DATA_SOURCE_AUDIT.md](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/RAILAI_RAILWAY_DATA_SOURCE_AUDIT.md) — Researched provider audit (NTES, IRCTC PSP, `data.gov.in`, RapidAPI aggregators, Open-Meteo, OpenWeatherMap).
- [config.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/core/config.py) — Added Phase 5 env settings (`RAILWAY_PROVIDER`, `RAILWAY_API_KEY`, `RAILWAY_API_HOST`, `RAILWAY_API_BASE_URL`, `REQUEST_TIMEOUT_SECONDS`, `LIVE_CACHE_TTL_SECONDS`, `LIVE_STALE_AFTER_SECONDS`, `WEATHER_PROVIDER`, `OPENWEATHER_API_KEY`, `WEATHER_CACHE_TTL_SECONDS`).
- [.env.example](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/.env.example) — Safe template (zero real secrets).

### Database Schema & Alembic
- [models.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/database/models.py) — Added `RailwayDataSource`, `LiveTrainStatus`, `LiveStationEvent`, `LiveTrainSchedule`, and `WeatherObservation`.
- [0004_live_railway_data.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/alembic/versions/0004_live_railway_data.py) — Applied cleanly to `backend/railai_dev.db` (`0004_live_railway_data (head)`).

### Backend Live Services, Routes & PDF Export
- `backend/app/services/live_railway/`:
  - [schemas.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/schemas.py)
  - [validators.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/validators.py)
  - [providers.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/providers.py) (`UnconfiguredRailwayProvider`, `RapidApiIrctcProvider`, `CustomAuthorizedProvider`)
  - [weather_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/weather_service.py) (live keyless Open-Meteo + optional OpenWeatherMap, 16 verified station coordinates, DB caching & staleness status)
  - [compatibility_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/compatibility_service.py) (strict 40-feature gate calling existing calibrated classifiers & conformal regressors)
  - [service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/service.py)
- [live_railway_pdf_service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway_pdf_service.py) — Generates `RailAI_Live_Railway_Data_Report.pdf`.
- [live_railway.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/routes/live_railway.py) — Registered in [router.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/router.py).

### React Frontend
- [liveRailwayApi.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/services/liveRailwayApi.ts)
- [LiveRailwayCentre.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/pages/LiveRailwayCentre.tsx) — Unified page at `/live` with Train Search/Running Status/Schedule, Live Delay Snapshot, Real Live Station Weather (Open-Meteo), 40-Feature Compatibility Gate, Audited Providers Matrix, Data Freshness Monitoring, and PDF Download button.
- Wired `/live` in [App.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/App.tsx) and [navigation.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/components/layout/navigation.ts).

---

## 3. Verified Endpoints & Live Probe Results

Base URL: `http://127.0.0.1:8000` (Swagger: `http://127.0.0.1:8000/docs`)

| Endpoint | HTTP | Observed Live Result | Status |
|---|---|---|---|
| `GET /api/live/health` | `200` | `railway_connected: false`, `railway_status: "not_configured"`, `weather_connected: true`, `weather_provider: "open_meteo"` | **PASS** |
| `GET /api/live/providers/status` | `200` | Lists `railway_unconfigured`, `weather_open_meteo`, `ntes_official`, `data_gov_in` | **PASS** |
| `GET /api/live/trains/search?q=12951` | `200` | `connected: false`, `is_live: false`, `results: []` (honest empty) | **PASS** |
| `GET /api/live/weather?station=NDLS&refresh=true` | `200` | Real Open-Meteo: `19.3 °C`, feels `20.4 °C`, humidity `85%`, precip `0.0 mm`, wind `8.5 km/h`, `Overcast`, observed `26-12-2026 22:00` | **PASS (LIVE)** |
| `GET /api/live/weather?station=CSMT&refresh=true` | `200` | Real Open-Meteo: `23.3 °C`, feels `22.5 °C`, humidity `54%`, precip `0.0 mm`, wind `12.9 km/h`, `Overcast`, observed `26-12-2026 22:00` | **PASS (LIVE)** |
| `GET /api/live/data/freshness` | `200` | Returns TTL policies & cache counts (`railway_status_cache: 0`, `weather_cache: 3`, `cached_fresh`) | **PASS** |
| `POST /api/live/predict/compatibility` | `200` | `compatible: false`, `present: 1 / 40`, `missing: 39`, `non_model_weather_fields_ignored: ["temperature_c"]` | **PASS** |
| `POST /api/live/predict/classification` | `422` | `error_code: "MISSING_MODEL_FEATURES"` (refuses to fabricate missing features) | **PASS** |
| `POST /api/live/report/generate` | `200` | `application/pdf`, `8,931 B`, `3` pages, magic `%PDF-`, generated in `0.23 s` | **PASS** |

*Note on `weather_cache: 3` during probe:* `test_live_railway.py::test_weather_open_meteo_mocked_and_unsupported_station` inserted 1 mocked `NDLS` row into `backend/railai_dev.db` before the live `NDLS` and `CSMT` refreshes ran (both live refreshes overwrote the latest NDLS/CSMT state cleanly with real Open-Meteo observations).

---

## 4. Test & Build Verification

| Check | Result | Status |
|---|---|---|
| Alembic migration `0004_live_railway_data` | `upgrade head` succeeded | **PASS** |
| `backend/tests/test_live_railway.py` (6 tests) | `6 passed` | **PASS** |
| Full `pytest -v` | `38 passed` inside sandbox (`test_api_analytics_date_filters_and_prediction_timestamps` needed access to external `DATASET_DIR`); re-run of `tests/test_datetime_system.py` with dataset access returned `3 passed in 13.77s` (**39/39 verified**) | **PASS** |
| Frontend `npm run build` (`tsc -b && vite build`) | Exit code `0`, `2750 modules transformed`, `29.97 s` | **PASS** |
| Browser visual screenshot QA (`DevToolsActivePort`) | Not enabled on host | **NOT TESTED** |

---

## 5. How to Enable a Live Railway API Provider

Edit `backend/.env` (never commit real secrets):

```env
# Option A: RapidAPI Indian Railways Aggregator (3rd-party, not CRIS/IRCTC)
RAILWAY_PROVIDER=rapidapi_irctc
RAILWAY_API_KEY=your_key_here
RAILWAY_API_HOST=your_rapidapi_host_here

# Option B: Custom Authorised Institutional / Licensed Provider
RAILWAY_PROVIDER=custom_http
RAILWAY_API_BASE_URL=https://api.your-provider.example
RAILWAY_API_KEY=your_bearer_token_here
```

Restart FastAPI on port `8000` and `/api/live/providers/status` plus `http://localhost:5173/live` will switch to connected mode automatically.

---

## 6. Running Links

- **Frontend — Live Railway & Weather Data Centre:** http://localhost:5173/live
- **Frontend — Main App:** http://localhost:5173/
- **Frontend — Prediction Reliability:** http://localhost:5173/reliability
- **Frontend — Explainable AI (SHAP):** http://localhost:5173/explainability
- **Frontend — Delay Duration Forecast:** http://localhost:5173/duration-forecast
- **Backend FastAPI:** http://127.0.0.1:8000/
- **Backend Swagger Docs:** http://127.0.0.1:8000/docs
- **Live PDF Download:** http://127.0.0.1:8000/api/live/report/generate
