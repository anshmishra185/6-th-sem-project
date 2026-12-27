# RailAI 2.0 — Railway & Weather Data Source Audit

**Phase:** 5 — Live Railway Data Integration  
**Project:** RailAI 2.0 – Explainable AI-Powered Railway Delay Prediction and Intelligence Platform  
**Audit Date:** 26-12-2026  

---

## 1. Executive Summary

RailAI 2.0 strictly distinguishes **verified live data**, **cached snapshots**, **historical dataset records (Kaggle 2018–2024)**, and **AI-generated predictions**. Before building the Phase 5 live connector, legitimate Indian railway and weather data sources were researched for API availability, authentication requirements, pricing/free-tier limits, rate limits, and permitted usage.

**Key honest finding:**
- **Official Indian Railways / CRIS / NTES / IRCTC** do **not** publish a free, self-serve public REST API for live train running status. Official API access requires B2B Principal Service Provider (PSP) licensing with IRCTC or an institutional MoU with CRIS / Ministry of Railways.
- **RailAI 2.0 therefore NEVER scrapes NTES/IRCTC, bypasses CAPTCHAs, or fabricates live train running status.** When no authorised railway API key is configured, the railway connector explicitly reports `disconnected` / `not_configured`.
- **Open-Meteo Weather API** *is* a legitimate, free, keyless REST API (non-commercial tier) and is **actively integrated and live** for current weather observations at Indian railway stations (`temperature`, `precipitation`, `wind_speed`, `relative_humidity`, `weather_code`, `is_day`).

---

## 2. Researched Data Sources Matrix

| Provider / Source | Category | Official / Docs URL | Public Open API? | Auth Required | Free Tier / Pricing | Rate Limits | Train Search | Live Running Status | Station Info | Schedule | Historical | Permitted Usage & Integration Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **NTES (National Train Enquiry System)** | Official Indian Railways (CRIS) | https://enquiry.indianrail.gov.in/ | **No** (web/app UI only) | Institutional CRIS agreement | N/A | N/A | Web UI only | Web UI only | Web UI only | Web UI only | No | Automated scraping prohibited. **NOT integrated via scraping.** |
| **IRCTC Official API** | Official Indian Railways PSP | https://www.irctc.co.in/ | **No** (B2B PSP only) | Enterprise PSP licence + signed agreements | Commercial fee + annual maintenance | Contract-based | Licensed PSP | Licensed PSP | Licensed PSP | Licensed PSP | Limited | Only for licensed PSP partners. **NOT configured.** |
| **data.gov.in (OGD Platform India)** | Official Govt Open Data | https://data.gov.in/ | Yes (static datasets) | Free API key (`data.gov.in` signup) | Free | Portal-enforced per key | Static CSV/JSON | **No** | Static CSV/JSON | Static timetable snapshots | Snapshots | Public open-data licence. Suitable for reference enrichment, **not** live running status. |
| **RapidAPI — IRCTC / Indian Railways Aggregators** | Unofficial 3rd-party API | https://rapidapi.com/ (various providers) | Yes (via RapidAPI) | `X-RapidAPI-Key` + `X-RapidAPI-Host` | Limited free tier; paid tiers for higher quota | Plan-dependent (e.g. 20–500 req/day free) | Yes (varies) | Yes (varies) | Yes | Yes | No | **Not affiliated with CRIS/IRCTC.** Supported via `RapidApiIrctcProvider` adapter when user supplies own `RAILWAY_API_KEY` + `RAILWAY_API_HOST`. |
| **Custom Authorised Provider (e.g. RailKit / RailRadar / IndianRailAPI / Institutional Endpoint)** | 3rd-party / Institutional | Provider-specific docs | Yes (keyed) | API key / Bearer token | Provider-specific | Provider-specific | Provider-specific | Provider-specific | Provider-specific | Provider-specific | Rare | Supported via `CustomAuthorizedProvider` adapter using `RAILWAY_API_BASE_URL` + `RAILWAY_API_KEY`. |
| **Open-Meteo Forecast API** | Open Weather REST API | https://open-meteo.com/en/docs | **Yes (Keyless)** | **None** (non-commercial) | **Free** (non-commercial) | `600/min`, `5,000/hr`, `10,000/day` per IP | N/A | N/A | Coords-based | N/A | Archive API available | CC-BY 4.0 attribution. **ACTIVELY INTEGRATED & LIVE** in RailAI 2.0. |
| **OpenWeatherMap Current Weather** | Commercial Weather API | https://openweathermap.org/current | Yes | `OPENWEATHER_API_KEY` | Free tier (`60 req/min`, `1M/mo` varies) | Key-tier dependent | N/A | N/A | City/Coords | N/A | Paid | Optional fallback adapter supported when `OPENWEATHER_API_KEY` is configured. |

---

## 3. Compliance & Data Integrity Decisions

1. **Zero Unauthorized Scraping:** NTES, IRCTC, and Trainman/WhereIsMyTrain internal endpoints are NOT scraped, reverse-engineered, or queried via headless browsers.
2. **Zero Credential Exposure:** API keys are loaded strictly from environment variables (`backend/.env`, excluded from version control; template provided in `backend/.env.example`). Keys are never returned in API responses, error messages, PDFs, or frontend bundles.
3. **Honest Disconnected State:** When `RAILWAY_PROVIDER=none` (default) or credentials are missing/invalid, every railway endpoint returns an honest structured status (`connected: false`, `provider_status: "not_configured"` or `"disconnected"`), never mock trains or fabricated delay figures.
4. **Live Weather Independence & ML Schema Honesty:**
   - Open-Meteo supplies real-time atmospheric observations for major Indian railway stations using verified station latitude/longitude coordinates.
   - **Important ML compatibility note:** The 6 trained RailAI 2.0 models (CatBoost, XGBoost, LightGBM × Classification/Regression) expect **40 exact pre-departure features** (`8` categorical + `32` numerical/binary). Raw weather metrics (`temperature_c`, `precipitation_mm`, `wind_speed_kmh`) are **NOT** columns in the trained 40-feature schema (the models use `season`, `is_monsoon_season`, `is_fog_risk`, `fog_risk_score`, `season_severity_score`).
   - Therefore, live weather is displayed as operational context alongside journeys and stations, and the Live AI Prediction compatibility gate explicitly refuses to fabricate missing rolling/asset features (e.g., `loco_age_years`, `coach_age_years`, `maintenance_score`, `seat_utilisation_pct`, `route_historical_ontime_pct`, `psr_count`).

---

## 4. Supported Environment Configuration

Users who obtain an authorised API key can activate a live railway provider immediately without modifying code:

```env
RAILWAY_PROVIDER=none              # Options: none | rapidapi_irctc | custom_http
RAILWAY_API_KEY=                   # Secret key (leave empty when disconnected)
RAILWAY_API_HOST=                  # e.g. irctc1.p.rapidapi.com (for rapidapi_irctc)
RAILWAY_API_BASE_URL=              # Base URL for custom_http provider
REQUEST_TIMEOUT_SECONDS=12
LIVE_CACHE_TTL_SECONDS=300         # 5 minutes fresh cache window
LIVE_STALE_AFTER_SECONDS=900       # 15 minutes before marking cached data as STALE
WEATHER_PROVIDER=open_meteo        # Options: open_meteo | openweather | none
OPENWEATHER_API_KEY=               # Optional; required only if WEATHER_PROVIDER=openweather
```

---

## 5. Attribution

- Weather observations powered by **[Open-Meteo](https://open-meteo.com/)** (CC-BY 4.0) when `WEATHER_PROVIDER=open_meteo`.
- RailAI 2.0 is an independent academic project and is **not** affiliated with, endorsed by, or an official product of Indian Railways, CRIS, NTES, or IRCTC.
