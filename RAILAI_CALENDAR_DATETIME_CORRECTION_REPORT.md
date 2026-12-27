# RailAI 2.0 — Calendar, Date Picker, Time Picker & Date-Time System Correction Report

**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Date:** 25-12-2026 (Asia/Kolkata, IST)  
**Scope:** End-to-end audit and correction of calendars, date pickers, time pickers, real-time clock, UTC/IST timezone conversions, railway journey timelines, historical analytics date filters, and prediction timestamps across React frontend, FastAPI backend, and SQLAlchemy database serialization — without redesigning the UI, modifying trained ML models, or inventing live train timings.

---

## 1. Affected Files & Components

### New Files Created
- [src/utils/datetime.ts](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/utils/datetime.ts) — Central `Asia/Kolkata` (`IST`, `UTC+05:30`) date/time utility library.
- [src/components/common/DatePicker.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/components/common/DatePicker.tsx) — Reusable, keyboard-accessible, viewport-aware calendar popup (`DD-MM-YYYY` display, ISO `YYYY-MM-DD` value, leap-year accurate, month/year dropdowns & arrows).
- [src/components/common/TimePicker.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/components/common/TimePicker.tsx) — Reusable 24-hour `HH:MM` time picker.
- [src/components/common/DateTimePicker.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/components/common/DateTimePicker.tsx) — Combined `DD-MM-YYYY HH:MM` (IST) picker component for railway scheduling.
- [src/components/common/LiveIstClock.tsx](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/src/components/common/LiveIstClock.tsx) — Live auto-updating `Asia/Kolkata` Topbar clock with `clearInterval` cleanup.
- [backend/app/core/timezone_utils.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/app/core/timezone_utils.py) — Shared backend UTC/IST conversion, strict calendar/leap-year parser, and date-range validator.
- [backend/tests/test_datetime_system.py](file:///c:/Users/Ansh%20Mishra/OneDrive/Desktop/6%20th%20sem%20project/backend/tests/test_datetime_system.py) — Automated pytest suite covering UTC→IST conversions, leap years, invalid dates, analytics filtering, and API timestamp serialization.

### Existing Files Modified
- **Frontend:**
  - `src/utils/format.ts`
  - `src/components/layout/Topbar.tsx`
  - `src/components/forms/PredictionForm.tsx`
  - `src/pages/DelayForecast.tsx`
  - `src/pages/TrainPrediction.tsx`
  - `src/pages/PropagationRisk.tsx`
  - `src/pages/PredictionHistory.tsx`
  - `src/pages/Reports.tsx`
  - `src/pages/TrainExplorer.tsx`
  - `src/pages/Analytics.tsx`
  - `src/pages/ModelPerformance.tsx`
  - `src/pages/Dashboard.tsx`
  - `src/pages/ExplainableAI.tsx`
  - `src/services/analyticsService.ts`
  - `src/types/index.ts`
- **Backend:**
  - `backend/app/api/routes/predictions.py`
  - `backend/app/api/routes/analytics.py`
  - `backend/app/services/dataset_service.py`
  - `backend/app/services/analytics_service.py`
  - `backend/app/ml/preprocessing.py`
  - `backend/app/ml/inference_service.py`
  - `backend/app/ml/xgboost/inference_service.py`
  - `backend/app/ml/lightgbm/inference_service.py`
  - `backend/app/ml/multi_model_service.py`

---

## 2. Problems Identified During Phase 1 Audit

1. **Critical 5h30m SQLite Naive-UTC Timestamp Bug:** SQLite strips timezone suffixes on `DateTime(timezone=True)` columns (e.g. stored `2026-12-25 15:06:17.711722` instead of `+00:00`). `GET /api/predictions` called `r.created_at.isoformat()` without UTC awareness, causing browsers to interpret UTC timestamps as IST (`15:06` instead of `20:36 IST`).
2. **Inconsistent Display Formats & Missing `Asia/Kolkata` Conversion:** `src/utils/format.ts` used `month: 'short'` and 12-hour defaults without `timeZone: 'Asia/Kolkata'` or `hour12: false`.
3. **UTC Midnight Date Bug in Defaults & Filters:** `PredictionForm.tsx`, `DelayForecast.tsx`, `TrainPrediction.tsx`, `PropagationRisk.tsx`, and CSV export filenames used `new Date().toISOString().split('T')[0]`, shifting the default date back one day between `00:00` and `05:29 IST`. `PredictionHistory.tsx` and `Reports.tsx` filtered timestamps via `r.created_at.slice(0, 10)` (UTC date prefix instead of IST calendar day).
4. **Hardcoded / Frozen Dates:** `Reports.tsx` hardcoded `dateFrom = '2025-11-01'` and `dateTo = '2025-11-30'`, hiding 2026 predictions by default. `PredictionForm.tsx` froze `DEFAULT_DATE` at module load time and hardcoded `month: 12` independently of `departure_date`.
5. **Static Topbar Date (No Live Clock):** `Topbar.tsx` rendered a non-updating date without `Asia/Kolkata` or `DD-MM-YYYY HH:MM`.
6. **Native `<input type="date">` & Raw Hour Number Inputs:** Inconsistent locale display (`MM/DD/YYYY` on US browsers) across `PredictionForm`, `PredictionHistory`, `Reports`, and `TrainExplorer`; no shared calendar popup, leap-year enforcement, or `HH:MM` 24-hour picker.
7. **Silent Invalid-Date Swallowing in Backend:** `backend/app/ml/preprocessing.py` caught `ValueError` and silently ignored impossible dates like `2025-02-29` or `2026-02-30`.
8. **Missing Historical Analytics Date Filtering:** `GET /api/analytics` did not expose real `min_date`/`max_date` or accept `start_date`/`end_date` filters.
9. **`Invalid Date` Risk on Train Range Labels:** `analyticsService.ts` returned `journey_date: '2018–2024'`, which produced `Invalid Date` when passed to `new Date(...)` in `formatShortDate`.

---

## 3. Corrections Implemented

- **Unified Date/Time Format Standard:**
  - Date display: **`DD-MM-YYYY`** (e.g. `25-12-2026`)
  - Time display: **`HH:MM`** 24-hour (e.g. `20:46`)
  - Date-time display: **`DD-MM-YYYY HH:MM`** (with explicit `IST` suffix where displayed)
  - Wire/storage format: ISO **`YYYY-MM-DD`** dates & timezone-aware **UTC ISO-8601 (`+00:00`)** timestamps.
- **Timezone Implementation (`Asia/Kolkata`, `UTC+05:30`):**
  - Backend uses `zoneinfo.ZoneInfo("Asia/Kolkata")` with an exact `+05:30` fixed-offset fallback if host `tzdata` is absent (India observes no DST).
  - Naive datetimes read from SQLite are explicitly restored to UTC before serialization (`+00:00`) and conversion to IST.
  - Frontend `parseTimestampUtcAware()` treats naive ISO timestamps as UTC defensively so legacy records never drift by 5h30m.
- **Reusable Calendar, Date Picker & Time Picker Components:**
  - Built `DatePicker.tsx` (month/year selectors, `<`/`>` navigation, accurate leap-year grid, `Today (IST)` shortcut, manual `DD-MM-YYYY` validation, `Escape`/outside-click close, viewport-safe flip/align positioning, dark/light styling).
  - Built `TimePicker.tsx` (24-hour `HH:MM` dropdowns), `DateTimePicker.tsx`, and `LiveIstClock.tsx` (updates every second in IST with `clearInterval` cleanup).
- **Railway Journey Date & Time:**
  - `PredictionForm.tsx` auto-derives `day_of_week`, `month`, and `season` from the selected `departure_date`, uses `TimePicker` (`HH:MM 24h`), and previews a **Scheduled Journey Timeline** showing expected departure/arrival and `+1 day` / `+Nd` badges when a journey crosses midnight or spans multiple days.
  - `DelayForecast.tsx` shows formatted `DD-MM-YYYY HH:MM IST` departure and expected delayed departure with day offset.
- **Historical Analytics Date Filters:**
  - `DatasetService` builds a compact in-memory tuple index (`100,000` rows, `01-01-2018` to `30-12-2024`) exposing `date_range: { min_date, max_date }` and `get_filtered_analytics(start_date, end_date)`.
  - `Analytics.tsx` now includes `Start Date` / `End Date` `<DatePicker />` controls, **Apply Date Filter**, **Reset Filter**, `start <= end` validation, and a clear empty-state message when a valid range contains `0` records.
- **Prediction Timestamps:**
  - CatBoost, XGBoost, LightGBM, `multi-model`, and `compare-all` endpoints emit backend-generated UTC `timestamp` (`+00:00`), `timestamp_ist` (`DD-MM-YYYY HH:MM`), and `timezone: "Asia/Kolkata"`.
  - `GET /api/predictions` emits UTC-aware `created_at` (`+00:00`), `created_at_ist`, and `timezone: "Asia/Kolkata"`.

---

## 4. Database Changes

- **Schema migrations required:** `NOT REQUIRED` — existing `DateTime(timezone=True)` columns in SQLAlchemy (`users`, `dataset_metadata`, `prediction_request_logs`, `api_activity_logs`, `system_config`, `model_registry`) already use the proper timestamp types and all existing records were preserved intact.
- **Serialization fix:** Fixed SQLite naive-timestamp read behavior in `backend/app/core/timezone_utils.py` (`ensure_utc` / `to_utc_iso`) and `GET /api/predictions` so every row returns explicit `+00:00`.
- **PostgreSQL 16 live server:** Not running locally on port `5432` (local dev runs SQLite `backend/railai_dev.db`; `backend/docker-compose.yml` configures PostgreSQL 16).

---

## 5. Testing Results (Actual Measured Outputs)

### A. Frontend Build & Utility Tests
- **`npm run build` (`tsc -b && vite build`):** Exit code `0` (`2744 modules transformed`, built in `20.03s`).
- **Node.js `datetime.ts` unit test (`test_datetime_frontend.mjs`):** Exit code `0` — `ALL_FRONTEND_DATETIME_TESTS_PASSED` (`todayIst: '2026-12-25'`, `nowIst: '25-12-2026 20:44 IST'`):
  - Leap years (`2024`, `2000` = true; `2025`, `1900` = false), month lengths (`Feb 2024 = 29`, `Feb 2025 = 28`, `Apr 2026 = 30`, `Dec 2026 = 31`).
  - Invalid calendar dates rejected (`2025-02-29`, `2026-02-30`, `2026-04-31`, `24:00`, `12:60`).
  - Naive SQLite `2026-12-31 20:15:00.123456` → **`01-01-2027 01:45 IST`** (midnight + month + year rollover).
  - Midnight/leap-day `addMinutesToLocalIst('2024-02-28', '23:30', 90)` → `2024-02-29 01:00` (`dayOffset: 1`).
  - Multi-day rollover `addMinutesToLocalIst('2026-12-31', '22:00', 1800)` → `2027-01-02 04:00` (`dayOffset: 2`).
  - `diffMinutesLocalIst('2026-12-31', '23:15', '2027-01-01', '01:45')` → `150`.
  - Non-date range string `'2018–2024'` preserved cleanly without `Invalid Date`.

### B. Backend Automated Tests
- **`python -m pytest -v`:** **`25 passed, 4 warnings in 17.48s`** (exit code `0`) across:
  - `tests/test_api.py` (8 passed)
  - `tests/test_catboost_ml.py` (4 passed)
  - `tests/test_datetime_system.py` (3 passed — new!)
  - `tests/test_lightgbm_ml.py` (4 passed)
  - `tests/test_multi_model.py` (2 passed)
  - `tests/test_xgboost_ml.py` (4 passed)

### C. Live FastAPI Restart & Probe (`http://127.0.0.1:8000`, PID `35124`)
- `GET /api/analytics` → HTTP `200`, `100,000` journeys, `date_range: { min_date: "2018-01-01", max_date: "2024-12-30" }`
- `GET /api/analytics?start_date=01-01-2024&end_date=31-03-2024` → HTTP `200`, **`3,675`** journeys (`applied_filter: 2024-01-01 → 2024-03-31`)
- `GET /api/analytics?start_date=2030-01-01&end_date=2030-01-31` → HTTP `200`, **`0`** journeys
- `GET /api/analytics?start_date=2024-12-31&end_date=2024-01-01` → HTTP `400` (`INVALID_DATE_RANGE`)
- `GET /api/analytics?start_date=2025-02-29` → HTTP `400` (`INVALID_CALENDAR_DATE`)
- `POST /api/predict/classification` (`departure_date: "2026-02-30"`) → HTTP `400` (`INVALID_CALENDAR_DATE`)
- `POST /api/predict/multi-model` (`departure_date: "29-02-2024"`) → HTTP `200`, `timestamp: "2026-12-25T15:16:36.257479+00:00"`, `timestamp_ist: "25-12-2026 20:46"`, `timezone: "Asia/Kolkata"`
- `POST /api/predict/compare-all` (`departure_date: "25-12-2026"`) → HTTP `200`, `timestamp: "2026-12-25T15:16:36.385865+00:00"`, `timestamp_ist: "25-12-2026 20:46"`, `timezone: "Asia/Kolkata"`, agreement: `Disagreement: 1 Delayed vs 2 On Time`
- `GET /api/predictions` → HTTP `200`, `100` rows, **`utc_suffix_all_valid: true`**, latest row `id=241`: `created_at: "2026-12-25T15:16:36.386610+00:00"`, `created_at_ist: "25-12-2026 20:46"`, `timezone: "Asia/Kolkata"`.

---

## 6. Remaining Issues / Honest Disclosures

- **Live visual browser inspection of calendar popups & responsive viewport flipping:** `NOT TESTED` (Chrome remote debugging / `DevToolsActivePort` is not enabled on this host).
- **Live PostgreSQL 16 timestamp round-trip test:** `NOT TESTED` (PostgreSQL port `5432` is not running locally; verified on SQLite dev DB with identical SQLAlchemy `DateTime(timezone=True)` models).
- **Non-blocking warnings:** 4 pre-existing pytest warnings (Starlette `httpx` deprecation + `Pandas4Warning` in LightGBM preprocessing); Vite `> 500 kB` bundle chunk advisory.

---

## 7. Final Implementation Status

Allowed statuses: `PASS`, `FAIL`, `NOT IMPLEMENTED`, `NOT TESTED`, `NOT REQUIRED`.

| Requirement | Status | Notes |
| --- | --- | --- |
| Current date & live clock accuracy (`Asia/Kolkata`) | PASS | `LiveIstClock` updates every second in `DD-MM-YYYY HH:MM IST` with cleanup |
| Calendar month/year navigation & leap years | PASS | Verified `2024`/`2000` leap, `2025`/`1900` non-leap, month boundaries |
| Date format standard (`DD-MM-YYYY`) | PASS | Shared `DatePicker`, `format.ts`, and `datetime.ts` |
| Time format standard (`HH:MM`, 24-hour) | PASS | Shared `TimePicker` and `formatTimeHHMM` |
| UTC → IST timezone conversion (incl. SQLite naive fix) | PASS | Fixed 5h30m drift across API and frontend; verified midnight/year rollover |
| Invalid date & range validation | PASS | HTTP `400` on invalid calendar dates and `start_date > end_date` |
| Midnight crossing & multi-day journey timelines | PASS | Verified `+1d` leap-day and `+2d` year-boundary calculations |
| Historical analytics date filters | PASS | Real filtering over `100,000` indexed CSV rows (`2018-01-01` to `2024-12-30`) |
| Prediction timestamps (CatBoost/XGBoost/LightGBM/Multi-Model) | PASS | Backend-generated UTC `+00:00` + exact `timestamp_ist` |
| Database schema migration | NOT REQUIRED | Existing `DateTime(timezone=True)` columns preserved |
| PostgreSQL 16 live server verification | NOT TESTED | Port `5432` not running locally (`sqlite` dev DB verified) |
| Interactive browser popup/viewport test (Chrome DevTools) | NOT TESTED | Chrome remote debugging not enabled on host |
| Backend restart & ML regression (`pytest`) | PASS | `25 passed, 4 warnings in 17.48s`; PID `35124` live |
| Frontend TypeScript & production build | PASS | `npm run build` exited with code `0` (`2744 modules`) |
