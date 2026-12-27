# RailAI — AI-Powered Railway Delay Prediction System

Enterprise-level railway analytics and machine-learning delay prediction frontend built with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, **Recharts**, **React Router DOM**, **Axios**, **React Hook Form**, **Zod**, and **Lucide Icons**.

## Features (All 10 Modules)

1. **Main Operations Dashboard** (`/`) — Full-width Vande Bharat Express hero banner, 6 KPI cards with animated counters, monthly trend line chart, on-time vs delayed donut, delay distribution, zone analysis, prediction activity area chart, and recent predictions table.
2. **AI Train Delay Prediction** (`/predict`) — Zod-validated form calling `POST /api/predict/classification`, displaying outcome, probability bar, confidence tier (explicitly distinguished from calibrated probability), and feature contributions.
3. **Delay Duration Forecast** (`/duration-forecast`) — Regression form calling `POST /api/predict/duration` with circular SVG progress gauge and hours/minutes conversion.
4. **Delay Propagation Risk** (`/propagation-risk`) — Experimental module marked clearly with scientific caveats, incoming-rake delay analysis, and Low/Medium/High risk visualization.
5. **Train Explorer** (`/trains`) — Searchable, sortable, paginated historical train table with filters for train number, source, destination, date, and delay category.
6. **Railway Analytics** (`/analytics`) — Multi-chart analytics suite (Area, Donut, Bar, Line, Heatmap, and Feature Importance).
7. **Prediction History** (`/history`) — Filterable, sortable, paginated audit table with record detail modal and CSV export.
8. **Model Performance** (`/models`) — Separate Classification (Accuracy, Precision, Recall, F1, ROC-AUC, Confusion Matrix) and Regression (MAE, RMSE, R²) monitoring dashboard showing `—` placeholders until `GET /api/models/metrics` responds.
9. **Reports & Exports** (`/reports`) — Date-range filtered executive summaries, downloadable CSV reports, and print-friendly layout (`window.print()`).
10. **Settings & Support** (`/settings`) — Profile, password UI, notification preferences, light/dark theme switcher, API info, FAQ, and authentic Indian Railways Wikimedia Commons photo credits.

## Data Honesty & Demo Mode

- **No fabricated live running status**: Live GPS/NTES running telemetry is never invented.
- **No random predictions**: Prediction endpoints never generate random outputs offline; users see a clear backend-unavailable banner and may explicitly click to inspect an illustrative placeholder card.
- **No invented ML metrics**: Model performance scores remain `—` until supplied by your FastAPI backend.

## Setup & Run

```bash
npm install
cp .env.example .env
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Expected FastAPI Backend Endpoints

Set `VITE_API_BASE_URL` in `.env` (default `http://localhost:8000`):

- `GET /api/health`
- `GET /api/analytics`
- `GET /api/trains`
- `GET /api/predictions`
- `GET /api/models/metrics`
- `POST /api/predict/classification`
- `POST /api/predict/duration`
- `POST /api/predict/propagation-risk`

## Photography Credits

Authentic Indian Railways photographs are sourced from Wikimedia Commons (verify specific file license terms before commercial deployment). All source pages are linked on each photo badge and under **Settings → Help, About & Credits**.
