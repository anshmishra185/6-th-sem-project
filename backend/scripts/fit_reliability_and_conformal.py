"""
RailAI 2.0 — Phase 4: Probability Calibration & Split Conformal Prediction Fitting.

Uses STRICTLY UNSEEN 2023 head records (2023-01-01 to 2023-09-19, n = 60,000 rows)
that were NEVER used in base model training (2018-2022) OR early stopping (2023 tail 60k),
and NEVER touches the final held-out 2024 test set (214,247 rows) during fitting.

Saves:
  backend/trained_models/calibrators/catboost_calibrator.pkl
  backend/trained_models/calibrators/xgboost_calibrator.pkl
  backend/trained_models/calibrators/lightgbm_calibrator.pkl
  backend/trained_models/calibrators/reliability_metadata.json
  backend/trained_models/calibrators/plots/*.png

Zero existing model files are modified or overwritten.
"""
from __future__ import annotations

import json
import math
import pickle
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Tuple

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from catboost import Pool
from sklearn.isotonic import IsotonicRegression
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    brier_score_loss,
    f1_score,
    log_loss,
    mean_absolute_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    root_mean_squared_error,
)

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.core.timezone_utils import format_ist_datetime, to_utc_iso, utc_now
from app.ml.lightgbm.model_loader import get_lightgbm_loader
from app.ml.model_loader import get_model_loader
from app.ml.preprocessing import CATEGORICAL_FEATURES, FEATURE_COLUMNS, NUMERIC_FEATURES, preprocess_dataframe
from app.ml.regression.model_loader import (
    get_catboost_regressor_loader,
    get_lightgbm_regressor_loader,
    get_xgboost_regressor_loader,
)
from app.ml.xgboost.model_loader import get_xgboost_loader

OUT_DIR = BACKEND_DIR / "trained_models" / "calibrators"
PLOTS_DIR = OUT_DIR / "plots"

NAVY = "#071B35"
BLUE = "#145DA0"
CYAN = "#00B4D8"
GREEN = "#10B981"
AMBER = "#F59E0B"
RED = "#EF4444"
GRID = "#E2E8F0"

CALIB_FIT_N = 40_000
CALIB_SEL_N = 20_000
ECE_BINS = 10
COVERAGES = [0.80, 0.90, 0.95]


def _predict_clf_prob(model_key: str, loader, clean_df: pd.DataFrame) -> np.ndarray:
    meta = loader.metadata or {}
    if model_key == "catboost":
        pool = Pool(clean_df, cat_features=CATEGORICAL_FEATURES)
        probs = np.asarray(loader.model.predict_proba(pool)[:, 1], dtype=np.float64)
    elif model_key == "xgboost":
        enc = clean_df.copy()
        enc[CATEGORICAL_FEATURES] = loader.encoder.transform(clean_df[CATEGORICAL_FEATURES].astype(str))
        for c in FEATURE_COLUMNS:
            enc[c] = enc[c].astype(np.float32)
        probs = np.asarray(loader.model.predict_proba(enc)[:, 1], dtype=np.float64)
    else:
        enc = clean_df.copy()
        cat_levels = meta.get("category_levels", {})
        for c in CATEGORICAL_FEATURES:
            allowed = list(cat_levels.get(c, []))
            s = enc[c].astype(str).where(enc[c].astype(str).isin(set(allowed)), pd.NA)
            enc[c] = pd.Categorical(s, categories=allowed)
        for c in NUMERIC_FEATURES:
            enc[c] = pd.to_numeric(enc[c], errors="coerce").astype(np.float32)
        probs = np.asarray(loader.model.predict(enc), dtype=np.float64)
    return np.clip(probs, 1e-6, 1.0 - 1e-6)


def _predict_reg(model_key: str, loader, clean_df: pd.DataFrame) -> np.ndarray:
    meta = loader.metadata or {}
    if model_key == "catboost":
        pool = Pool(clean_df, cat_features=CATEGORICAL_FEATURES)
        preds = np.asarray(loader.model.predict(pool), dtype=np.float64)
    elif model_key == "xgboost":
        enc = clean_df.copy()
        enc[CATEGORICAL_FEATURES] = loader.encoder.transform(clean_df[CATEGORICAL_FEATURES].astype(str))
        for c in FEATURE_COLUMNS:
            enc[c] = enc[c].astype(np.float32)
        preds = np.asarray(loader.model.predict(enc), dtype=np.float64)
    else:
        enc = clean_df.copy()
        cat_levels = meta.get("category_levels", {})
        for c in CATEGORICAL_FEATURES:
            allowed = list(cat_levels.get(c, []))
            s = enc[c].astype(str).where(enc[c].astype(str).isin(set(allowed)), pd.NA)
            enc[c] = pd.Categorical(s, categories=allowed)
        for c in NUMERIC_FEATURES:
            enc[c] = pd.to_numeric(enc[c], errors="coerce").astype(np.float32)
        preds = np.asarray(loader.model.predict(enc), dtype=np.float64)
    return np.clip(preds, 0.0, None)


def _compute_ece_mce_bins(y_true: np.ndarray, probs: np.ndarray, n_bins: int = 10) -> Tuple[float, float, List[Dict[str, Any]]]:
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    mce = 0.0
    bins: List[Dict[str, Any]] = []
    n = len(y_true)
    for i in range(n_bins):
        lo, hi = float(edges[i]), float(edges[i + 1])
        mask = (probs >= lo) & (probs <= hi if i == n_bins - 1 else probs < hi)
        cnt = int(np.sum(mask))
        if cnt == 0:
            bins.append({
                "bin": f"{lo:.1f}–{hi:.1f}",
                "predicted_prob": round((lo + hi) / 2, 4),
                "observed_freq": None,
                "count": 0,
                "gap": None,
            })
            continue
        p_mean = float(np.mean(probs[mask]))
        y_mean = float(np.mean(y_true[mask]))
        gap = abs(y_mean - p_mean)
        ece += (cnt / n) * gap
        mce = max(mce, gap)
        bins.append({
            "bin": f"{lo:.1f}–{hi:.1f}",
            "predicted_prob": round(p_mean, 4),
            "observed_freq": round(y_mean, 4),
            "count": cnt,
            "gap": round(gap, 4),
        })
    return round(ece, 5), round(mce, 5), bins


def _clf_metrics(y_true: np.ndarray, probs: np.ndarray) -> Dict[str, Any]:
    p_clip = np.clip(probs, 1e-6, 1.0 - 1e-6)
    preds = (p_clip >= 0.5).astype(int)
    ece, mce, bins = _compute_ece_mce_bins(y_true, p_clip, ECE_BINS)
    hist_counts, hist_edges = np.histogram(p_clip, bins=10, range=(0.0, 1.0))
    return {
        "brier_score": round(float(brier_score_loss(y_true, p_clip)), 5),
        "log_loss": round(float(log_loss(y_true, p_clip)), 5),
        "ece": ece,
        "mce": mce,
        "roc_auc": round(float(roc_auc_score(y_true, p_clip)), 4),
        "precision": round(float(precision_score(y_true, preds)), 4),
        "recall": round(float(recall_score(y_true, preds)), 4),
        "f1_score": round(float(f1_score(y_true, preds)), 4),
        "reliability_bins": bins,
        "prob_histogram": [
            {"bin": f"{hist_edges[i]:.1f}–{hist_edges[i+1]:.1f}", "count": int(hist_counts[i]), "pct": round(float(hist_counts[i] / len(y_true) * 100), 2)}
            for i in range(10)
        ],
    }


def _apply_calibrator(cal_obj: Dict[str, Any], raw_probs: np.ndarray) -> np.ndarray:
    p = np.clip(raw_probs, 1e-6, 1.0 - 1e-6)
    if cal_obj["method"] == "platt_sigmoid":
        logits = np.log(p / (1.0 - p)).reshape(-1, 1)
        out = cal_obj["estimator"].predict_proba(logits)[:, 1]
    else:
        out = cal_obj["estimator"].predict(p)
    return np.clip(np.asarray(out, dtype=np.float64), 0.0, 1.0)


def _save_fig(fig: plt.Figure, filename: str) -> None:
    fig.savefig(PLOTS_DIR / filename, format="png", dpi=190, bbox_inches="tight", facecolor="#FFFFFF", pad_inches=0.14)
    plt.close(fig)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PLOTS_DIR.mkdir(parents=True, exist_ok=True)

    csv_path = get_settings().train_csv_path
    print(f"Loading 2023 (unseen head) & 2024 (held-out test) from {csv_path}...")
    usecols = list(dict.fromkeys(FEATURE_COLUMNS + ["departure_date", "year", "is_delayed", "delay_minutes"]))
    df = pd.read_csv(csv_path, usecols=usecols)

    df_2023 = df[df["year"] == 2023].sort_values("departure_date").reset_index(drop=True)
    # Strictly unseen 2023 head (base models only used tail 60,000 for early stopping!)
    df_unseen_2023 = df_2023.iloc[: len(df_2023) - 60_000].reset_index(drop=True)
    df_cal = df_unseen_2023.iloc[: CALIB_FIT_N + CALIB_SEL_N].reset_index(drop=True)
    df_test = df[df["year"] == 2024].sort_values("departure_date").reset_index(drop=True)

    print(f"Unseen 2023 Calibration: {len(df_cal):,} rows ({df_cal['departure_date'].min()} to {df_cal['departure_date'].max()})")
    print(f"Held-out 2024 Test:      {len(df_test):,} rows ({df_test['departure_date'].min()} to {df_test['departure_date'].max()})")

    y_cal_clf = df_cal["is_delayed"].astype(int).to_numpy()
    y_test_clf = df_test["is_delayed"].astype(int).to_numpy()
    y_cal_reg = df_cal["delay_minutes"].astype(float).to_numpy()
    y_test_reg = df_test["delay_minutes"].astype(float).to_numpy()

    now_utc = utc_now()
    clf_results: Dict[str, Any] = {}
    reg_results: Dict[str, Any] = {}

    # ==================================================================
    # PART A: CLASSIFICATION PROBABILITY CALIBRATION (Platt vs Isotonic)
    # ==================================================================
    print("\n=== CLASSIFICATION CALIBRATION ===")
    for key, display, loader in [
        ("catboost", "CatBoost Classifier", get_model_loader()),
        ("xgboost", "XGBoost Classifier", get_xgboost_loader()),
        ("lightgbm", "LightGBM Classifier", get_lightgbm_loader()),
    ]:
        t0 = time.perf_counter()
        assert loader.is_ready, f"{display} not loaded"
        defaults = (loader.metadata or {}).get("training_feature_defaults", {})
        X_cal = preprocess_dataframe(df_cal[FEATURE_COLUMNS], defaults)
        X_test = preprocess_dataframe(df_test[FEATURE_COLUMNS], defaults)

        p_cal = _predict_clf_prob(key, loader, X_cal)
        p_test_raw = _predict_clf_prob(key, loader, X_test)

        # Split calibration set: 40k fit / 20k select method
        p_fit, y_fit = p_cal[:CALIB_FIT_N], y_cal_clf[:CALIB_FIT_N]
        p_sel, y_sel = p_cal[CALIB_FIT_N:], y_cal_clf[CALIB_FIT_N:]

        # 1) Platt / Sigmoid scaling on log-odds
        logits_fit = np.log(p_fit / (1.0 - p_fit)).reshape(-1, 1)
        platt = LogisticRegression(C=1.0, solver="lbfgs")
        platt.fit(logits_fit, y_fit)
        platt_obj = {"method": "platt_sigmoid", "estimator": platt}
        platt_sel_p = _apply_calibrator(platt_obj, p_sel)
        platt_brier = float(brier_score_loss(y_sel, platt_sel_p))
        platt_ll = float(log_loss(y_sel, np.clip(platt_sel_p, 1e-6, 1 - 1e-6)))

        # 2) Isotonic Regression
        iso = IsotonicRegression(out_of_bounds="clip", y_min=0.0, y_max=1.0)
        iso.fit(p_fit, y_fit)
        iso_obj = {"method": "isotonic", "estimator": iso}
        iso_sel_p = _apply_calibrator(iso_obj, p_sel)
        iso_brier = float(brier_score_loss(y_sel, iso_sel_p))
        iso_ll = float(log_loss(y_sel, np.clip(iso_sel_p, 1e-6, 1 - 1e-6)))

        # Select winner strictly on 20k unseen 2023 selection split (lowest Brier, tie-break Log Loss)
        if (iso_brier, iso_ll) < (platt_brier, platt_ll):
            chosen_obj = iso_obj
            chosen_name = "isotonic"
        else:
            chosen_obj = platt_obj
            chosen_name = "platt_sigmoid"

        # Save calibrator artifact separately
        cal_payload = {
            "model_key": key,
            "model_name": (loader.metadata or {}).get("model_name", display),
            "model_version": f"v{(loader.metadata or {}).get('version', '1.0')}",
            "method": chosen_name,
            "estimator": chosen_obj["estimator"],
            "calibration_fit_rows": CALIB_FIT_N,
            "calibration_select_rows": CALIB_SEL_N,
            "fitted_at": to_utc_iso(now_utc),
        }
        with (OUT_DIR / f"{key}_calibrator.pkl").open("wb") as f:
            pickle.dump(cal_payload, f)

        # Final untouched 2024 held-out evaluation
        p_test_cal = _apply_calibrator(chosen_obj, p_test_raw)
        raw_m = _clf_metrics(y_test_clf, p_test_raw)
        cal_m = _clf_metrics(y_test_clf, p_test_cal)

        clf_results[key] = {
            "model_key": key,
            "display_name": display,
            "model_name": cal_payload["model_name"],
            "version": cal_payload["model_version"],
            "calibration_status": "available",
            "selected_method": chosen_name,
            "selection_comparison_2023": {
                "platt_sigmoid": {"brier": round(platt_brier, 5), "log_loss": round(platt_ll, 5)},
                "isotonic": {"brier": round(iso_brier, 5), "log_loss": round(iso_ll, 5)},
            },
            "calibration_rows": CALIB_FIT_N + CALIB_SEL_N,
            "test_rows": int(len(df_test)),
            "test_positive_rate_pct": round(float(np.mean(y_test_clf) * 100), 2),
            "ece_bins": ECE_BINS,
            "raw_metrics": raw_m,
            "calibrated_metrics": cal_m,
            "fitted_at": to_utc_iso(now_utc),
            "fitted_at_ist": format_ist_datetime(now_utc),
            "elapsed_s": round(time.perf_counter() - t0, 2),
        }

        # Per-model Reliability Diagram (Raw vs Calibrated)
        fig, ax = plt.subplots(figsize=(6.4, 4.0))
        r_pts = [(b["predicted_prob"], b["observed_freq"]) for b in raw_m["reliability_bins"] if b["observed_freq"] is not None]
        c_pts = [(b["predicted_prob"], b["observed_freq"]) for b in cal_m["reliability_bins"] if b["observed_freq"] is not None]
        ax.plot([0, 1], [0, 1], "--", color="#64748B", linewidth=1.2, label="Perfect Calibration")
        ax.plot([p[0] for p in r_pts], [p[1] for p in r_pts], "o-", color=AMBER, linewidth=2.0, markersize=5, label=f"Raw (ECE={raw_m['ece']:.4f})")
        ax.plot([p[0] for p in c_pts], [p[1] for p in c_pts], "s-", color=CYAN, linewidth=2.0, markersize=5, label=f"Calibrated ({chosen_name}, ECE={cal_m['ece']:.4f})")
        ax.set_xlim(0, 1)
        ax.set_ylim(0, 1)
        ax.grid(color=GRID, linestyle="--", linewidth=0.6)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.set_xlabel("Mean Predicted Probability (Delayed)", fontsize=9)
        ax.set_ylabel("Observed Positive Frequency", fontsize=9)
        ax.set_title(f"{display} — Reliability Diagram (2024 Test, n={len(df_test):,})", fontsize=10, fontweight="bold", color=NAVY, loc="left")
        ax.legend(fontsize=8, loc="upper left")
        fig.tight_layout()
        _save_fig(fig, f"clf_{key}_reliability.png")

        # Per-model Probability Distribution (Raw vs Calibrated)
        fig, ax = plt.subplots(figsize=(6.4, 3.2))
        labels = [b["bin"] for b in raw_m["prob_histogram"]]
        x = np.arange(len(labels))
        ax.bar(x - 0.19, [b["pct"] for b in raw_m["prob_histogram"]], width=0.38, color=AMBER, label="Raw")
        ax.bar(x + 0.19, [b["pct"] for b in cal_m["prob_histogram"]], width=0.38, color=BLUE, label="Calibrated")
        ax.set_xticks(x)
        ax.set_xticklabels(labels, rotation=28, ha="right", fontsize=8)
        ax.set_ylabel("Share of 2024 Test (%)", fontsize=8.5)
        ax.set_title(f"{display} — Probability Distribution (Raw vs Calibrated)", fontsize=10, fontweight="bold", color=NAVY, loc="left")
        ax.grid(axis="y", color=GRID, linestyle="--", linewidth=0.6)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.legend(fontsize=8)
        fig.tight_layout()
        _save_fig(fig, f"clf_{key}_prob_dist.png")

        print(
            f"[OK] {display:20s} | method={chosen_name:13s} "
            f"| Brier: {raw_m['brier_score']:.5f} -> {cal_m['brier_score']:.5f} "
            f"| LogLoss: {raw_m['log_loss']:.5f} -> {cal_m['log_loss']:.5f} "
            f"| ECE: {raw_m['ece']:.5f} -> {cal_m['ece']:.5f}"
        )

    # Combined Classification Brier & ECE comparison chart
    fig, axes = plt.subplots(1, 2, figsize=(7.6, 3.3))
    m_keys = ["catboost", "xgboost", "lightgbm"]
    m_lbls = ["CatBoost", "XGBoost", "LightGBM"]
    x = np.arange(3)
    for ax, metric, title in [
        (axes[0], "brier_score", "Brier Score (Lower Better)"),
        (axes[1], "ece", "Expected Calibration Error (ECE)"),
    ]:
        rv = [clf_results[k]["raw_metrics"][metric] for k in m_keys]
        cv = [clf_results[k]["calibrated_metrics"][metric] for k in m_keys]
        ax.bar(x - 0.19, rv, width=0.36, color=AMBER, label="Raw")
        ax.bar(x + 0.19, cv, width=0.36, color=CYAN, label="Calibrated")
        ax.set_xticks(x)
        ax.set_xticklabels(m_lbls, fontsize=8.5)
        ax.set_title(title, fontsize=9.5, fontweight="bold", color=NAVY)
        ax.grid(axis="y", color=GRID, linestyle="--", linewidth=0.6)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.legend(fontsize=7.5)
    fig.tight_layout()
    _save_fig(fig, "clf_brier_ece_comparison.png")

    # ==================================================================
    # PART B: REGRESSION SPLIT CONFORMAL PREDICTION (80%, 90%, 95%)
    # ==================================================================
    print("\n=== REGRESSION SPLIT CONFORMAL PREDICTION ===")
    for key, display, loader in [
        ("catboost", "CatBoost Regressor", get_catboost_regressor_loader()),
        ("xgboost", "XGBoost Regressor", get_xgboost_regressor_loader()),
        ("lightgbm", "LightGBM Regressor", get_lightgbm_regressor_loader()),
    ]:
        t0 = time.perf_counter()
        assert loader.is_ready, f"{display} not loaded"
        defaults = (loader.metadata or {}).get("training_feature_defaults", {})
        X_cal = preprocess_dataframe(df_cal[FEATURE_COLUMNS], defaults)
        X_test = preprocess_dataframe(df_test[FEATURE_COLUMNS], defaults)

        pred_cal = _predict_reg(key, loader, X_cal)
        pred_test = _predict_reg(key, loader, X_test)

        scores = np.abs(y_cal_reg - pred_cal)
        n_cal = len(scores)
        quantiles: Dict[str, float] = {}
        eval_by_cov: Dict[str, Dict[str, Any]] = {}

        for cov in COVERAGES:
            alpha = 1.0 - cov
            level = min(1.0, math.ceil((n_cal + 1) * (1.0 - alpha)) / n_cal)
            q_hat = float(np.quantile(scores, level))
            cov_key = str(int(round(cov * 100)))
            quantiles[cov_key] = round(q_hat, 3)

            lo = np.clip(pred_test - q_hat, 0.0, None)
            hi = pred_test + q_hat
            widths = hi - lo
            covered = (y_test_reg >= lo) & (y_test_reg <= hi)

            # Group coverage by late_incoming_rake (sufficient sample sizes)
            rake_arr = df_test["late_incoming_rake"].to_numpy()
            grp_cov = {
                "on_time_incoming_rake": round(float(np.mean(covered[rake_arr == 0]) * 100), 2),
                "late_incoming_rake": round(float(np.mean(covered[rake_arr == 1]) * 100), 2),
            }

            eval_by_cov[cov_key] = {
                "target_coverage_pct": int(round(cov * 100)),
                "q_hat_minutes": round(q_hat, 3),
                "empirical_coverage_pct": round(float(np.mean(covered) * 100), 2),
                "mean_interval_width_min": round(float(np.mean(widths)), 2),
                "median_interval_width_min": round(float(np.median(widths)), 2),
                "group_coverage_by_rake": grp_cov,
            }

        # Sample 60 real held-out 2024 intervals (90%) for frontend visualization
        q90 = quantiles["90"]
        step = max(1, len(y_test_reg) // 60)
        idx = np.arange(0, len(y_test_reg), step)[:60]
        interval_sample = [
            {
                "idx": int(i + 1),
                "actual": round(float(y_test_reg[j]), 1),
                "predicted": round(float(pred_test[j]), 1),
                "lower90": round(float(max(0.0, pred_test[j] - q90)), 1),
                "upper90": round(float(pred_test[j] + q90), 1),
                "covered": bool(max(0.0, pred_test[j] - q90) <= y_test_reg[j] <= pred_test[j] + q90),
            }
            for i, j in enumerate(idx)
        ]

        reg_results[key] = {
            "model_key": key,
            "display_name": display,
            "model_name": (loader.metadata or {}).get("model_name", display),
            "version": f"v{(loader.metadata or {}).get('version', '1.0')}",
            "uncertainty_status": "available",
            "method": "Split Conformal Prediction (Symmetric Absolute Residuals)",
            "calibration_rows": n_cal,
            "test_rows": int(len(df_test)),
            "mae": round(float(mean_absolute_error(y_test_reg, pred_test)), 3),
            "rmse": round(float(root_mean_squared_error(y_test_reg, pred_test)), 3),
            "r2": round(float(r2_score(y_test_reg, pred_test)), 4),
            "quantiles_minutes": quantiles,
            "coverage_evaluation": eval_by_cov,
            "interval_sample_90": interval_sample,
            "assumptions": (
                "Finite-sample split conformal coverage assumes approximate exchangeability between "
                "calibration (2023 head) and test (2024) journeys. Coverage is NOT guaranteed under "
                "arbitrary operational distribution shifts."
            ),
            "fitted_at": to_utc_iso(now_utc),
            "fitted_at_ist": format_ist_datetime(now_utc),
            "elapsed_s": round(time.perf_counter() - t0, 2),
        }

        # Plot 90% Prediction Interval sample band
        fig, ax = plt.subplots(figsize=(7.2, 3.2))
        xs = [p["idx"] for p in interval_sample]
        ax.fill_between(xs, [p["lower90"] for p in interval_sample], [p["upper90"] for p in interval_sample], color=CYAN, alpha=0.25, label="90% Conformal Interval")
        ax.plot(xs, [p["predicted"] for p in interval_sample], color=BLUE, linewidth=1.6, label="Predicted Delay (min)")
        ax.scatter(xs, [p["actual"] for p in interval_sample], color=NAVY, s=16, zorder=4, label="Actual Delay (min)")
        ax.set_xlabel("Sampled Held-Out 2024 Journey Index", fontsize=8.5)
        ax.set_ylabel("Delay Duration (minutes)", fontsize=8.5)
        ev90 = eval_by_cov["90"]
        ax.set_title(f"{display} — 90% Prediction Intervals (Empirical Coverage: {ev90['empirical_coverage_pct']}%)", fontsize=9.8, fontweight="bold", color=NAVY, loc="left")
        ax.grid(color=GRID, linestyle="--", linewidth=0.6)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.legend(fontsize=7.5, loc="upper right")
        fig.tight_layout()
        _save_fig(fig, f"reg_{key}_intervals90.png")

        print(
            f"[OK] {display:20s} | 80%: {eval_by_cov['80']['empirical_coverage_pct']}% (±{quantiles['80']}m) "
            f"| 90%: {eval_by_cov['90']['empirical_coverage_pct']}% (±{quantiles['90']}m) "
            f"| 95%: {eval_by_cov['95']['empirical_coverage_pct']}% (±{quantiles['95']}m)"
        )

    # Combined Coverage & Width comparison chart
    fig, axes = plt.subplots(1, 2, figsize=(7.6, 3.25))
    x = np.arange(3)
    m_keys = ["catboost", "xgboost", "lightgbm"]
    m_lbls = ["CatBoost", "XGBoost", "LightGBM"]
    axes[0].bar(x - 0.22, [reg_results[k]["coverage_evaluation"]["80"]["empirical_coverage_pct"] for k in m_keys], width=0.22, color=CYAN, label="Target 80%")
    axes[0].bar(x, [reg_results[k]["coverage_evaluation"]["90"]["empirical_coverage_pct"] for k in m_keys], width=0.22, color=BLUE, label="Target 90%")
    axes[0].bar(x + 0.22, [reg_results[k]["coverage_evaluation"]["95"]["empirical_coverage_pct"] for k in m_keys], width=0.22, color=GREEN, label="Target 95%")
    axes[0].axhline(90, color=RED, linestyle="--", linewidth=0.9)
    axes[0].set_ylim(70, 100)
    axes[0].set_xticks(x)
    axes[0].set_xticklabels(m_lbls, fontsize=8.5)
    axes[0].set_ylabel("Empirical Coverage (%)", fontsize=8.5)
    axes[0].set_title("2024 Empirical Coverage (%)", fontsize=9.5, fontweight="bold", color=NAVY)
    axes[0].legend(fontsize=7)
    axes[0].grid(axis="y", color=GRID, linestyle="--", linewidth=0.6)
    axes[0].spines["top"].set_visible(False)
    axes[0].spines["right"].set_visible(False)

    axes[1].bar(x - 0.22, [reg_results[k]["coverage_evaluation"]["80"]["mean_interval_width_min"] for k in m_keys], width=0.22, color=CYAN, label="80% PI")
    axes[1].bar(x, [reg_results[k]["coverage_evaluation"]["90"]["mean_interval_width_min"] for k in m_keys], width=0.22, color=BLUE, label="90% PI")
    axes[1].bar(x + 0.22, [reg_results[k]["coverage_evaluation"]["95"]["mean_interval_width_min"] for k in m_keys], width=0.22, color=GREEN, label="95% PI")
    axes[1].set_xticks(x)
    axes[1].set_xticklabels(m_lbls, fontsize=8.5)
    axes[1].set_ylabel("Mean Interval Width (minutes)", fontsize=8.5)
    axes[1].set_title("Mean Prediction Interval Width (min)", fontsize=9.5, fontweight="bold", color=NAVY)
    axes[1].legend(fontsize=7)
    axes[1].grid(axis="y", color=GRID, linestyle="--", linewidth=0.6)
    axes[1].spines["top"].set_visible(False)
    axes[1].spines["right"].set_visible(False)
    fig.tight_layout()
    _save_fig(fig, "reg_coverage_width_comparison.png")

    meta_out = {
        "generated_at": to_utc_iso(now_utc),
        "generated_at_ist": format_ist_datetime(now_utc),
        "calibration_split": {
            "source": "2023 head (strictly unseen by base training & early stopping)",
            "date_range": f"{df_cal['departure_date'].min()} to {df_cal['departure_date'].max()}",
            "rows": int(len(df_cal)),
            "clf_fit_rows": CALIB_FIT_N,
            "clf_select_rows": CALIB_SEL_N,
            "reg_conformal_rows": int(len(df_cal)),
        },
        "test_split": {
            "source": "Full 2024 held-out test set (untouched during base & calibration fitting)",
            "date_range": f"{df_test['departure_date'].min()} to {df_test['departure_date'].max()}",
            "rows": int(len(df_test)),
            "positive_rate_pct": round(float(np.mean(y_test_clf) * 100), 2),
        },
        "classification": clf_results,
        "regression": reg_results,
    }
    with (OUT_DIR / "reliability_metadata.json").open("w", encoding="utf-8") as f:
        json.dump(meta_out, f, indent=2)

    print(f"\nSaved calibrators, reliability_metadata.json & plots to {OUT_DIR}")


if __name__ == "__main__":
    main()
