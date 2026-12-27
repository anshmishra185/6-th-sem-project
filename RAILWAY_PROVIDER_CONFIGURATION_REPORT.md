# RailAI 2.0 — Railway Provider Configuration & Diagnosis Report

**Date:** 26-12-2026  
**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Status:** Honest `NOT_CONFIGURED` Mode (Open-Meteo Weather remains **LIVE & untouched**)

---

## 1. Root Cause Analysis

Inspecting `backend/.env`, `backend/app/core/config.py`, and `backend/app/services/live_railway/` revealed the exact reasons why Railway Feed showed `NOT_CONFIGURED`, Live Train Search showed `DISCONNECTED`, and live status/schedules were unavailable:

1. **Missing environment variables in `backend/.env`:**  
   `backend/.env` contains only core backend keys (`APP_NAME`, `APP_VERSION`, `ENVIRONMENT`, `API_PREFIX`, `LOG_LEVEL`, `DATABASE_URL`, `DATASET_DIR`, `MAX_ANALYTICS_ROWS`, `CORS_ORIGINS`). None of the railway provider keys (`RAILWAY_PROVIDER`, `RAILWAY_API_KEY`, `RAILWAY_API_HOST`, `RAILWAY_API_BASE_URL`) are set, so `RAILWAY_PROVIDER` defaults to `"none"` and `build_railway_provider()` selects `UnconfiguredRailwayProvider`.
2. **Code defects fixed during this audit:**
   - **False-positive `CONNECTED` before verification:** Previously `RapidApiIrctcProvider.status_info()` and `CustomAuthorizedProvider.status_info()` reported `connected=True` purely from non-empty env strings without verifying authentication or rate-limit health.
   - **Status overwrite on passive reads:** Previously `get_providers_status()` did not preserve `AUTHENTICATION_FAILED` or `RATE_LIMITED` states recorded in `railway_data_sources`.
   - **Inconsistent status casing / missing `AUTHENTICATION_FAILED` state:** Standardized to the 5 canonical states: `CONNECTED`, `DISCONNECTED`, `NOT_CONFIGURED`, `AUTHENTICATION_FAILED`, and `RATE_LIMITED`.
   - **Limited diagnostics:** Added `missing_env_vars`, `configuration_hint`, `error_code`, startup warning log, and active verification endpoint `POST /api/live/providers/verify` (`GET /api/live/providers/status?verify=true`).

---

## 2. Exact Environment Variables Required

Add one of the following blocks to **`backend/.env`** (template in [backend/.env.example](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/.env.example); never commit real secrets), then **restart FastAPI**:

### Option A — RapidAPI Indian Railways Aggregator *(3rd-party, NOT official CRIS/IRCTC)*
```env
RAILWAY_PROVIDER=rapidapi_irctc
RAILWAY_API_KEY=your_x_rapidapi_key_here
RAILWAY_API_HOST=irctc1.p.rapidapi.com
```
*(Verify exact endpoint paths & host against your subscribed API's RapidAPI Hub playground.)*

### Option B — Custom Authorised Institutional / Licensed Provider
```env
RAILWAY_PROVIDER=custom_http
RAILWAY_API_BASE_URL=https://api.your-authorised-provider.example
RAILWAY_API_KEY=your_bearer_token_here
```

### Optional Tuning (already defaulted)
```env
REQUEST_TIMEOUT_SECONDS=12
LIVE_CACHE_TTL_SECONDS=300
LIVE_STALE_AFTER_SECONDS=900
WEATHER_PROVIDER=open_meteo          # Keyless live weather (unchanged)
WEATHER_CACHE_TTL_SECONDS=600
```

---

## 3. Verified Provider Documentation, Auth, Pricing & Permissions

| Provider | Official Status | Auth | Pricing / Free Tier | Rate Limits | Compliance Notes |
|---|---|---|---|---|---|
| **Official CRIS / NTES / IRCTC** ([enquiry.indianrail.gov.in](https://enquiry.indianrail.gov.in/), [irctc.co.in](https://www.irctc.co.in/)) | Official | Enterprise PSP license / MoU / TIES agreement (static IP, VPN, audits) | Commercial; historically high security/bank-guarantee requirements (e.g. ₹50L+ for PSP ticketing) | Contract-based | **No public self-serve REST API.** Automated scraping prohibited. RailAI 2.0 does NOT scrape NTES/IRCTC. |
| **RapidAPI IRCTC Wrappers** ([rapidapi.com](https://rapidapi.com/)) | **Unofficial 3rd-party** | Headers: `X-RapidAPI-Key` + `X-RapidAPI-Host` | Limited free tier; USD monthly paid tiers | Plan-dependent (often e.g. 1,000 req/hr or monthly quota; HTTP `429` on excess) | No centralized official IRCTC docs; endpoint paths vary by publisher. Confirm in RapidAPI playground. |
| **IndianRailAPI.com** ([indianrailapi.com](https://indianrailapi.com/)) | **Unofficial 3rd-party** | API key in account dashboard | Free/student tier for academic coursework & hackathons; paid tiers pro-rata | Account-tier dependent | Explicitly not for commercial resale on free tier. |
| **RailKit** ([railkit.in](https://railkit.in/)) | **Unofficial 3rd-party** | SDK/REST key by tier | Free tier focused on Node.js SDK; Advance/Scale for direct REST | Plan-dependent | Independent wrapper; not affiliated with CRIS/IRCTC. |
| **Open-Meteo** ([open-meteo.com/en/docs](https://open-meteo.com/en/docs)) | Open REST Weather API | **Keyless** | **Free** (non-commercial, CC-BY 4.0) | `600/min`, `5,000/hr`, `10,000/day` per IP | **ACTIVE & LIVE** (unchanged). |

---

## 4. Provider States Implemented

| State | Meaning |
|---|---|
| `CONNECTED` | Credentials present **and** live verification probe succeeded (`HTTP 200`). |
| `DISCONNECTED` | Credentials loaded but not yet verified, OR network/timeout/HTTP 5xx/404 error occurred. |
| `NOT_CONFIGURED` | `RAILWAY_PROVIDER=none`, unknown provider name, or missing required env var(s). |
| `AUTHENTICATION_FAILED` | Provider rejected credentials (`HTTP 401` or `HTTP 403`). |
| `RATE_LIMITED` | Provider quota exceeded (`HTTP 429`). |

---

## 5. Files Modified

- [schemas.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/schemas.py) — Added canonical 5-state `ProviderState`, `missing_env_vars`, and `configuration_hint`.
- [providers.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/providers.py) — Added `missing_env_vars()`, active `check_connection()`, honest unverified `DISCONNECTED` state, HTTP `401/403`→`AUTHENTICATION_FAILED`, HTTP `429`→`RATE_LIMITED`, timeout/5xx→`DISCONNECTED`, unknown provider handling, and safe redacted logs.
- [service.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/services/live_railway/service.py) — Added `_hydrate_railway_status()`, `verify_provider_connection()`, preserved failure states in DB, and added `error_code`, `missing_env_vars`, and `configuration_hint` to train search/status/schedule responses.
- [live_railway.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/api/routes/live_railway.py) — Added `?verify=true` on `/api/live/health` and `/api/live/providers/status`, plus `POST /api/live/providers/verify`.
- [main.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/main.py) — Added startup provider initialization log (warning when `NOT_CONFIGURED`, zero secrets logged).
- [liveRailwayApi.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/services/liveRailwayApi.ts) — Added `verifyRailwayProvider()` and typed diagnostic fields.
- [LiveRailwayCentre.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/pages/LiveRailwayCentre.tsx) — Added **Verify Connection** button, canonical 5-state badges & banners, and `error_code` / `configuration_hint` display. Existing design, sidebar, theme, GSAP animations, and navigation preserved.
- [test_live_railway.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/tests/test_live_railway.py) — Added `test_provider_all_five_states` verifying all 5 canonical states.
- **Unchanged:** `weather_service.py` (Open-Meteo weather functionality untouched).

---

## 6. Test & Live Verification Results

| Check | Result | Status |
|---|---|---|
| `pytest tests/test_live_railway.py -v` | `7 passed, 1 warning in 9.37s` (tests all 5 states: `CONNECTED`, `DISCONNECTED`, `NOT_CONFIGURED`, `AUTHENTICATION_FAILED`, `RATE_LIMITED`) | **PASS** |
| `GET /api/live/health` | `200`, `railway_status: "NOT_CONFIGURED"`, `railway_missing_env_vars: [...]`, `weather_connected: true` | **PASS** |
| `POST /api/live/providers/verify` | `200`, `railway_status: "NOT_CONFIGURED"` with `configuration_hint` | **PASS** |
| `GET /api/live/trains/search?q=12951` | `200`, `provider_status: "NOT_CONFIGURED"`, `error_code: "RAILWAY_PROVIDER_NOT_CONFIGURED"`, `results: []` | **PASS** |
| `GET /api/live/trains/12951/status` | `200`, `provider_status: "NOT_CONFIGURED"`, `error_code: "RAILWAY_PROVIDER_NOT_CONFIGURED"`, `status: null` | **PASS** |
| `GET /api/live/trains/12951/schedule` | `200`, `provider_status: "NOT_CONFIGURED"`, `error_code: "RAILWAY_PROVIDER_NOT_CONFIGURED"`, `schedule: null` | **PASS** |
| `GET /api/live/weather?station=NDLS&refresh=true` | Live Open-Meteo verified: `19.2 °C`, feels `20.2 °C`, humidity `85%`, wind `8.9 km/h`, `Overcast`, observed `26-12-2026 22:15` | **PASS (LIVE)** |
| `npm run build` | Exit code `0`, `2750 modules transformed`, `22.73 s` | **PASS** |
| Live test with authorised railway API key | No credentials present in `backend/.env` | **NOT TESTED (NO CREDENTIALS)** |

---

## 7. Remaining Steps for You

1. Obtain an authorised API key (e.g., RapidAPI Indian Railways aggregator, IndianRailAPI academic key, or licensed institutional feed).
2. Add the provider variables from Section 2 to **`backend/.env`**.
3. Restart the FastAPI backend (`http://127.0.0.1:8000`).
4. Open **http://localhost:5173/live** and click **Verify Connection** (`POST /api/live/providers/verify`) to confirm `CONNECTED` status before querying live trains.
5. Note: If your chosen RapidAPI publisher uses different endpoint paths than `/api/v1/searchTrain`, `/api/v1/liveTrainStatus`, `/api/v3/getLiveStation`, or `/api/v1/getTrainSchedule`, adjust those exact paths in `RapidApiIrctcProvider` to match that publisher's official playground documentation.
