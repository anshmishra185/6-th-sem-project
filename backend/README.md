# RailAI 2.0 — Backend REST API

Modular FastAPI backend providing **dataset management, PostgreSQL/SQLAlchemy persistence, descriptive historical railway analytics, and honest ML interface placeholders**.

> **Strict Scope Notice:** This backend performs **NO** machine learning training, inference, hyperparameter tuning, SHAP explainability, calibration, conformal prediction, or neural networks. All ML routes return honest `503 Service Not Configured` / `available: false` responses until ML integration is added separately.

## Architecture

```
backend/
  app/
    main.py                # FastAPI entrypoint, CORS, lifespan, middleware
    core/                  # Config (.env loader), logging, global exceptions
    database/              # SQLAlchemy 2.x Base, engine/session, ORM models
    schemas/               # Pydantic request & response schemas
    services/              # Dataset, Train, Station, Analytics, Database, System
    api/routes/            # System, Dataset, Trains, Stations, Analytics, Placeholders
    utils/                 # Pagination, sorting, input validators
  alembic/                 # Database migrations (0001_initial_schema)
  dataset/                 # ir_data_dictionary.csv (+ place train/test CSVs or set DATASET_DIR)
  tests/                   # Pytest + FastAPI TestClient suite
  Dockerfile
  docker-compose.yml
```

## Quick Start (Local Development)

1. Install dependencies (optional if already installed globally):
   ```bash
   cd backend
   pip install -r requirements.txt
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   - Set `DATASET_DIR` to the folder containing `ir_train.csv`, `ir_test.csv`, and `ir_data_dictionary.csv`.
   - Set `DATABASE_URL` to your PostgreSQL URL (`postgresql+psycopg://postgres:PASSWORD@localhost:5432/railai_db`) or use SQLite (`sqlite:///./railai_dev.db`) for zero-setup dev/testing.
3. Run Alembic migrations:
   ```bash
   alembic upgrade head
   ```
4. Start the FastAPI server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```

## Local URLs
- API Root: `http://localhost:8000`
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health Check: `http://localhost:8000/api/health`

## Docker Compose (PostgreSQL 16 + FastAPI)
```bash
cd backend
docker compose up --build
```

## REST API Endpoints

### System
- `GET /api/health`
- `GET /api/system/status`
- `GET /api/system/info`
- `GET /api/system/dataset-status`

### Dataset Management
- `GET /api/dataset/info`
- `GET /api/dataset/schema`
- `GET /api/dataset/columns`
- `GET /api/dataset/summary`
- `GET /api/dataset/missing-values`
- `GET /api/dataset/records` (filters, sorting, pagination)
- `GET /api/dataset/records/{record_id}`
- `POST /api/dataset/search`

### Train Information (real CSV columns only)
- `GET /api/trains`
- `GET /api/trains/search`
- `GET /api/trains/delays`
- `GET /api/trains/history/{train_id}`
- `GET /api/trains/{train_id}`

### Station Categories (`A1`–`E` only — no invented station names)
- `GET /api/stations`
- `GET /api/stations/search`
- `GET /api/stations/history/{station_id}`
- `GET /api/stations/{station_id}`

### Historical Descriptive Analytics
- `GET /api/analytics` (frontend-compatible combined summary)
- `GET /api/analytics/overview`
- `GET /api/analytics/monthly`
- `GET /api/analytics/delay-distribution`
- `GET /api/analytics/train-performance`
- `GET /api/analytics/station-performance`
- `GET /api/analytics/time-patterns`

### Prediction & Model Interface Placeholders (NO ML)
- `POST /api/predict/classification` → HTTP `503`
- `POST /api/predict/duration` → HTTP `503`
- `POST /api/predict/complete` → HTTP `503`
- `POST /api/predict/propagation-risk` → HTTP `503`
- `GET /api/predictions` (logged placeholder requests from DB)
- `GET /api/models`, `/api/models/status`, `/api/models/versions`, `/api/models/metrics`, `/api/models/comparison`
- `GET /api/explainability/status`, `/api/reliability/status`

## Running Tests
```bash
cd backend
pytest -v
```

## Troubleshooting
- **`DATASET_UNAVAILABLE`**: Verify `DATASET_DIR` points to the directory holding `ir_train.csv` and `ir_test.csv`.
- **PostgreSQL connection error**: Ensure PostgreSQL is running or switch `DATABASE_URL` to `sqlite:///./railai_dev.db` for local testing.
- **CORS issues**: Add your frontend origin to `CORS_ORIGINS` in `backend/.env`.
