from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_propagation_health_summary_and_ingest():
    ing = client.post("/api/propagation/ingest")
    assert ing.status_code == 200
    ib = ing.json()
    assert ib["unique_runs_processed"] >= 1
    assert ib["station_entries_stored"] >= 100

    hr = client.get("/api/propagation/health")
    assert hr.status_code == 200
    hb = hr.json()
    assert hb["status"] == "ok"
    assert hb["network_graph_ready"] is True
    assert hb["ml_propagation_status"] == "DATA_INSUFFICIENT"
    assert hb["ml_training_supported"] is False

    sr = client.get("/api/propagation/summary")
    assert sr.status_code == 200
    sb = sr.json()
    assert sb["audit"]["historical_kaggle_dataset"]["supported_for_propagation"] is False
    assert sb["audit"]["live_railcore_observations"]["unique_observed_runs"] >= 1
    assert sb["network_summary"]["node_count"] > 0


def test_propagation_timeline_and_downstream_impact():
    tl = client.get("/api/propagation/trains/12951/timeline", params={"date": "2026-12-26"})
    assert tl.status_code == 200
    tb = tl.json()
    assert tb["train_number"] == "12951"
    assert tb["observed_points"] > 0
    assert tb["total_points"] >= tb["observed_points"]
    # Verify monotonic station sequences (no duplicates)
    seqs = [p["station_sequence"] for p in tb["points"]]
    assert seqs == sorted(set(seqs))

    ds = client.get("/api/propagation/trains/12951/downstream-impact", params={"date": "2026-12-26"})
    assert ds.status_code == 200
    db = ds.json()
    assert db["net_delay_change_min"] is not None
    assert "largest_increases" in db
    assert "largest_recoveries" in db


def test_propagation_stations_and_networkx_graph():
    st = client.get("/api/propagation/stations", params={"observed_only": True})
    assert st.status_code == 200
    assert st.json()["count"] > 0
    first_code = st.json()["stations"][0]["station_code"]

    one = client.get(f"/api/propagation/stations/{first_code}/impact")
    assert one.status_code == 200
    assert one.json()["station_code"] == first_code

    net = client.get("/api/propagation/network")
    assert net.status_code == 200
    nb = net.json()
    assert nb["available"] is True
    assert "networkx" in nb["graph_library"]
    assert nb["node_count"] > 0
    assert nb["edge_count"] > 0


def test_propagation_honest_data_insufficient_gates_and_validation():
    ms = client.get("/api/propagation/models/status")
    assert ms.status_code == 200
    assert ms.json()["status"] == "DATA_INSUFFICIENT"
    assert ms.json()["trainable"] is False
    assert ms.json()["existing_six_models_preserved"] is True

    pred = client.post("/api/propagation/predict")
    assert pred.status_code == 503
    assert pred.json()["error_code"] == "DATA_INSUFFICIENT"

    xai = client.get("/api/propagation/xai/global")
    assert xai.status_code == 200
    assert xai.json()["available"] is False
    assert xai.json()["status"] == "DATA_INSUFFICIENT"

    xai_post = client.post("/api/propagation/xai/explain")
    assert xai_post.status_code == 503
    assert xai_post.json()["error_code"] == "DATA_INSUFFICIENT"

    rel = client.get("/api/propagation/reliability")
    assert rel.status_code == 200
    assert rel.json()["available"] is False

    bad_t = client.get("/api/propagation/trains/ABC/timeline")
    assert bad_t.status_code == 400

    bad_d = client.get("/api/propagation/trains/12951/timeline", params={"date": "2026-02-30"})
    assert bad_d.status_code == 400


def test_propagation_pdf_report_export():
    res = client.post("/api/propagation/report/generate", params={"train": "12951"})
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert res.content.startswith(b"%PDF-")
    assert len(res.content) > 5000
