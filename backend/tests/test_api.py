from __future__ import annotations

import csv
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.database.connection import init_db
from app.main import create_app
from app.services.dataset_service import DatasetService, reset_dataset_service


SAMPLE_DICT = [
    ("journey_id", "string", "Unique journey ID"),
    ("train_number", "string", "5-digit IR train number"),
    ("train_type", "category", "Type of train"),
    ("zone", "category", "IR zone"),
    ("zone_abbr", "category", "Zone abbr"),
    ("delay_minutes", "int", "Actual delay"),
    ("is_delayed", "binary", "1 if > 15m late"),
]

SAMPLE_ROWS = [
    {
        "journey_id": "IR00000001",
        "train_number": "12952",
        "train_type": "Rajdhani Express",
        "departure_date": "2023-01-15",
        "year": "2023",
        "month": "1",
        "day_of_week": "6",
        "departure_hour": "16",
        "season": "Winter/Fog",
        "zone": "Western Railway (WR)",
        "zone_abbr": "WR",
        "source_station_category": "A1",
        "destination_station_category": "A1",
        "distance_km": "1384",
        "num_scheduled_stops": "7",
        "scheduled_travel_hours": "15.5",
        "traction_type": "Electric (25kV AC)",
        "is_electrified": "1",
        "has_lhb_coaches": "1",
        "late_incoming_rake": "0",
        "primary_delay_cause": "On Time",
        "delay_minutes": "5",
        "is_delayed": "0",
    },
    {
        "journey_id": "IR00000002",
        "train_number": "12302",
        "train_type": "Rajdhani Express",
        "departure_date": "2023-07-20",
        "year": "2023",
        "month": "7",
        "day_of_week": "3",
        "departure_hour": "20",
        "season": "Monsoon",
        "zone": "Eastern Railway (ER)",
        "zone_abbr": "ER",
        "source_station_category": "A1",
        "destination_station_category": "A",
        "distance_km": "1451",
        "num_scheduled_stops": "8",
        "scheduled_travel_hours": "17.2",
        "traction_type": "Electric (25kV AC)",
        "is_electrified": "1",
        "has_lhb_coaches": "1",
        "late_incoming_rake": "1",
        "primary_delay_cause": "Heavy Rain",
        "delay_minutes": "52",
        "is_delayed": "1",
    },
    {
        "journey_id": "IR00000003",
        "train_number": "12302",
        "train_type": "Rajdhani Express",
        "departure_date": "2024-01-10",
        "year": "2024",
        "month": "1",
        "day_of_week": "2",
        "departure_hour": "6",
        "season": "Winter/Fog",
        "zone": "Eastern Railway (ER)",
        "zone_abbr": "ER",
        "source_station_category": "A",
        "destination_station_category": "B",
        "distance_km": "1451",
        "num_scheduled_stops": "8",
        "scheduled_travel_hours": "17.2",
        "traction_type": "",
        "is_electrified": "1",
        "has_lhb_coaches": "1",
        "late_incoming_rake": "1",
        "primary_delay_cause": "Fog",
        "delay_minutes": "110",
        "is_delayed": "1",
    },
]


@pytest.fixture()
def client(tmp_path: Path):
    # Write synthetic test CSVs (strictly for unit/integration test isolation)
    train_csv = tmp_path / "ir_train.csv"
    test_csv = tmp_path / "ir_test.csv"
    dict_csv = tmp_path / "ir_data_dictionary.csv"

    fields = list(SAMPLE_ROWS[0].keys())
    with train_csv.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(SAMPLE_ROWS)

    test_fields = [c for c in fields if c not in {"primary_delay_cause", "delay_minutes", "is_delayed"}]
    with test_csv.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=test_fields)
        w.writeheader()
        w.writerow({k: SAMPLE_ROWS[0][k] for k in test_fields})

    with dict_csv.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["column", "type", "description"])
        w.writerows(SAMPLE_DICT)

    settings = Settings(dataset_dir=tmp_path, max_analytics_rows=0)
    reset_dataset_service(DatasetService(settings=settings))
    init_db()

    app = create_app()
    with TestClient(app) as tc:
        yield tc

    reset_dataset_service(None)


def test_root_and_system_endpoints(client: TestClient):
    assert client.get("/").status_code == 200
    h = client.get("/api/health")
    assert h.status_code == 200
    data = h.json()
    assert data["dataset_available"] is True
    assert data["models_loaded"]["regression"] is False
    assert data["models_loaded"]["propagation"] is False

    assert client.get("/api/system/status").status_code == 200
    assert client.get("/api/system/info").status_code == 200
    assert client.get("/api/system/dataset-status").status_code == 200


def test_cors_headers(client: TestClient):
    resp = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_dataset_endpoints_and_filtering(client: TestClient):
    info = client.get("/api/dataset/info").json()
    assert info["files"][0]["exists"] is True

    schema = client.get("/api/dataset/schema").json()
    assert len(schema["items"]) == len(SAMPLE_DICT)

    cols = client.get("/api/dataset/columns").json()
    assert "is_delayed" in cols["train_columns"]
    assert "is_delayed" not in cols["test_columns"]

    missing = client.get("/api/dataset/missing-values").json()["items"]
    traction_missing = next(x for x in missing if x["column"] == "traction_type")
    assert traction_missing["missing_count"] == 1

    rec = client.get("/api/dataset/records", params={"zone_abbr": "ER", "page": 1, "page_size": 1})
    assert rec.status_code == 200
    body = rec.json()
    assert body["total"] == 2
    assert len(body["items"]) == 1
    assert body["has_next"] is True

    detail = client.get("/api/dataset/records/IR00000002")
    assert detail.status_code == 200
    assert detail.json()["record"]["primary_delay_cause"] == "Heavy Rain"

    search = client.post(
        "/api/dataset/search",
        json={"is_delayed": 1, "sort_by": "delay_minutes", "sort_order": "desc"},
    )
    assert search.status_code == 200
    assert search.json()["items"][0]["journey_id"] == "IR00000003"


def test_validation_and_not_found_errors(client: TestClient):
    assert client.get("/api/dataset/records/INVALID").status_code == 400
    assert client.get("/api/dataset/records/IR99999999").status_code == 404
    assert client.get("/api/trains/abc").status_code == 400
    assert client.get("/api/trains/99999").status_code == 404
    assert client.get("/api/stations/ZZ").status_code == 400
    assert client.get("/api/dataset/records", params={"page": 0}).status_code == 422


def test_train_and_station_apis(client: TestClient):
    trains = client.get("/api/trains").json()
    assert trains["total"] == 2

    t_detail = client.get("/api/trains/12302").json()
    assert t_detail["journeys_recorded"] == 2
    assert t_detail["delayed_count"] == 2

    t_hist = client.get("/api/trains/history/12302").json()
    assert t_hist["count"] == 2

    delays = client.get("/api/trains/delays", params={"min_avg_delay": 30}).json()
    assert delays["total"] == 1

    stations = client.get("/api/stations").json()
    assert stations["total"] >= 2
    a1 = client.get("/api/stations/A1").json()
    assert a1["origin_journeys"] == 2
    a1_hist = client.get("/api/stations/history/A1").json()
    assert a1_hist["count"] == 2


def test_descriptive_analytics_apis(client: TestClient):
    overview = client.get("/api/analytics/overview").json()
    assert overview["scanned_rows"] == 3
    assert overview["total_delayed_journeys"] == 2
    assert overview["max_delay_minutes"] == 110
    assert overview["model_roc_auc"] is None

    assert len(client.get("/api/analytics/monthly").json()["items"]) == 2
    assert len(client.get("/api/analytics/delay-distribution").json()["items"]) == 4
    assert client.get("/api/analytics/train-performance").status_code == 200
    assert client.get("/api/analytics/station-performance").status_code == 200
    assert client.get("/api/analytics/time-patterns").status_code == 200

    combined = client.get("/api/analytics").json()
    assert combined["feature_importance"] == []
    assert combined["summary"]["model_roc_auc"] is None


def test_prediction_and_model_placeholders(client: TestClient):
    for ep in (
        "/api/predict/complete",
        "/api/predict/propagation-risk",
    ):
        resp = client.post(ep, json={"train_number": "12952"})
        assert resp.status_code == 503
        body = resp.json()
        assert body["configured"] is False

    # Verify placeholder requests were logged into DB
    logs = client.get("/api/predictions").json()
    assert len(logs) >= 2

    assert client.get("/api/explainability/status").json()["available"] is False
    assert client.get("/api/reliability/status").json()["available"] is False


def test_missing_dataset_returns_503(tmp_path: Path):
    empty_settings = Settings(dataset_dir=tmp_path / "does_not_exist")
    reset_dataset_service(DatasetService(settings=empty_settings))
    app = create_app()
    with TestClient(app) as tc:
        health = tc.get("/api/health").json()
        assert health["dataset_available"] is False
        assert health["status"] == "degraded"
        assert tc.get("/api/trains").status_code == 503
        assert tc.get("/api/dataset/records").status_code == 503
    reset_dataset_service(None)
