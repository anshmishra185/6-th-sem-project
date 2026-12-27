from __future__ import annotations

import io
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.database.connection import SessionLocal
from app.database.models import ImportedPropagationDataset, PropagationObservation
from app.main import app
from app.services.propagation.collector_service import ObservationCollectorService

client = TestClient(app)


def test_suitability_ten_metrics_and_strict_train_gate():
    res = client.get("/api/propagation/suitability")
    assert res.status_code == 200
    body = res.json()
    assert body["eligible_for_training"] is False
    assert body["lifecycle_state"] in ("DATA_INSUFFICIENT", "DATA_COLLECTION_IN_PROGRESS")
    for key in (
        "total_unique_journeys",
        "valid_observed_journeys",
        "total_station_observations",
        "valid_reported_timings",
        "missing_station_timestamps",
        "duplicate_observations_skipped",
        "incomplete_journeys",
        "data_freshness",
        "eligible_training_records",
        "remaining_data_requirements",
        "blockers",
    ):
        assert key in body
    # Confirm thresholds were NOT lowered
    assert body["remaining_data_requirements"]["min_unique_observed_journeys"] == 50
    assert body["remaining_data_requirements"]["min_directly_reported_observations"] == 500

    tr = client.post("/api/propagation/train")
    assert tr.status_code == 503
    assert tr.json()["error_code"] == "DATA_INSUFFICIENT"


def test_import_schema_and_rejects_journey_level_kaggle_csv():
    sch = client.get("/api/propagation/import/schema")
    assert sch.status_code == 200
    assert "station_code" in sch.json()["required_columns"]
    assert "station_sequence" in sch.json()["required_columns"]

    # Journey-level CSV (like Kaggle ir_train.csv) MUST be rejected
    bad_csv = b"journey_id,train_number,departure_date,delay_minutes\nIR00000001,12951,2024-01-01,15\n"
    res = client.post(
        "/api/propagation/import",
        files={"file": ("ir_train_sample.csv", io.BytesIO(bad_csv), "text/csv")},
    )
    assert res.status_code == 400
    assert res.json()["error_code"] == "MISSING_REQUIRED_COLUMNS"


def test_import_valid_station_csv_dedup_and_cleanup():
    # Use a test train/date strictly cleaned up right after assertions
    csv_data = (
        "train_number,journey_date,station_code,station_sequence,scheduled_arrival,actual_arrival,arrival_delay_minutes,timing_basis\n"
        "99901,2025-01-10,AAA,1,2025-01-10T10:00:00+05:30,2025-01-10T10:05:00+05:30,5,reported\n"
        "99901,2025-01-10,BBB,2,2025-01-10T11:00:00+05:30,2025-01-10T11:12:00+05:30,12,reported\n"
        "99901,2025-01-10,BBB,2,2025-01-10T11:00:00+05:30,2025-01-10T11:12:00+05:30,12,reported\n"
        "BAD,2025-01-10,CCC,3,,,,reported\n"
    ).encode("utf-8")

    import_id = None
    try:
        res = client.post(
            "/api/propagation/import",
            files={"file": ("test_temp_station.csv", io.BytesIO(csv_data), "text/csv")},
        )
        assert res.status_code == 200
        body = res.json()
        import_id = body["id"]
        assert body["rows_received"] == 4
        assert body["rows_valid"] == 2
        assert body["duplicates_skipped"] == 1
        assert body["rows_rejected"] == 1
        assert body["status"] == "PARTIAL"
        assert body["reported_rows_imported"] == 2

        tl = client.get("/api/propagation/trains/99901/timeline", params={"date": "2025-01-10"})
        assert tl.status_code == 200
        pts = tl.json()["points"]
        assert len(pts) == 2
        assert pts[1]["delay_change_minutes"] == 7.0
    finally:
        db = SessionLocal()
        try:
            db.execute(delete(PropagationObservation).where(PropagationObservation.train_number == "99901"))
            if import_id is not None:
                db.execute(delete(ImportedPropagationDataset).where(ImportedPropagationDataset.id == import_id))
            db.commit()
        finally:
            db.close()


def test_collector_status_and_unconfigured_guard():
    st = client.get("/api/propagation/collection/status")
    assert st.status_code == 200
    assert "default_watchlist" in st.json()
    assert "total_attempts" in st.json()

    svc = ObservationCollectorService()
    with patch.object(svc.live_svc.provider, "is_configured", return_value=False):
        db = SessionLocal()
        try:
            out = svc.collect(db, train_numbers=["12951"], max_requests=1)
        finally:
            db.close()
    assert out["status"] == "NOT_CONFIGURED"
    assert out["collected_count"] == 0
