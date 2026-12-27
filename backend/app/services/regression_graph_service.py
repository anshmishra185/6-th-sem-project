from __future__ import annotations

import io
from typing import Any, Dict, List, Optional

import matplotlib

matplotlib.use("Agg")
import matplotlib.patches as mpatches
import matplotlib.pyplot as plt
import numpy as np

# Consistent RailAI 2.0 enterprise palette
NAVY = "#071B35"
BLUE = "#145DA0"
CYAN = "#00B4D8"
GREEN = "#10B981"
AMBER = "#F59E0B"
RED = "#EF4444"
SLATE = "#64748B"
LIGHT_BG = "#F8FAFC"
GRID = "#E2E8F0"

MODEL_COLORS = {
    "catboost": "#145DA0",
    "xgboost": "#00B4D8",
    "lightgbm": "#10B981",
}


def _apply_style() -> None:
    plt.rcParams.update(
        {
            "font.family": "DejaVu Sans",
            "axes.edgecolor": "#CBD5E1",
            "axes.linewidth": 0.8,
            "axes.facecolor": "#FFFFFF",
            "figure.facecolor": "#FFFFFF",
            "text.color": "#0F172A",
            "axes.labelcolor": "#334155",
            "xtick.color": "#475569",
            "ytick.color": "#475569",
        }
    )


def _fig_to_png_buf(fig: plt.Figure, dpi: int = 220) -> io.BytesIO:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=dpi, bbox_inches="tight", facecolor="#FFFFFF", pad_inches=0.14)
    plt.close(fig)
    buf.seek(0)
    return buf


class RegressionGraphService:
    """Generates crisp, print-ready Matplotlib charts & diagrams from real evaluation metadata."""

    def generate_all(self, data: Dict[str, Any]) -> Dict[str, Optional[io.BytesIO]]:
        _apply_style()
        models = [m for m in data.get("models", []) if m.get("loaded") and m.get("rmse") is not None]

        return {
            "preprocessing_diagram": self._preprocessing_workflow_diagram(),
            "architecture_diagram": self._system_architecture_diagram(),
            "mae_chart": self._single_metric_bar(
                models, "mae", "Graph 1: Mean Absolute Error (MAE) Comparison", "MAE (minutes) — Lower is better", " min", lower_is_better=True
            ),
            "rmse_chart": self._single_metric_bar(
                models, "rmse", "Graph 2: Root Mean Squared Error (RMSE) Comparison", "RMSE (minutes) — Lower is better", " min", lower_is_better=True
            ),
            "r2_chart": self._single_metric_bar(
                models, "r2", "Graph 3: R² Score Comparison (Variance Explained)", "R² Score — Higher is better", "", lower_is_better=False
            ),
            "actual_vs_predicted": self._actual_vs_predicted_chart(models),
            "residual_distribution": self._residual_distribution_chart(models),
            "residual_vs_predicted": self._residual_vs_predicted_chart(models),
            "error_buckets": self._error_buckets_chart(models),
            "inference_latency": self._single_metric_bar(
                models,
                "batch_inference_ms_214k",
                "Graph 8: Batch Inference Latency (214,247 Held-Out Rows)",
                "Latency (ms) — Lower is faster",
                " ms",
                lower_is_better=True,
            ),
        }

    def _single_metric_bar(
        self,
        models: List[Dict[str, Any]],
        metric_key: str,
        title: str,
        ylabel: str,
        unit: str,
        lower_is_better: bool,
    ) -> Optional[io.BytesIO]:
        valid = [m for m in models if m.get(metric_key) is not None]
        if not valid:
            return None

        labels = [m["display_name"].replace(" Regressor", "\nRegressor") for m in valid]
        vals = [float(m[metric_key]) for m in valid]
        colors = [MODEL_COLORS.get(m["model_key"], BLUE) for m in valid]
        best_val = min(vals) if lower_is_better else max(vals)

        fig, ax = plt.subplots(figsize=(6.8, 3.05))
        bars = ax.bar(labels, vals, width=0.52, color=colors, edgecolor="none", zorder=3)
        ax.grid(axis="y", color=GRID, linestyle="--", linewidth=0.7, zorder=0)
        ax.set_axisbelow(True)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)

        ax.set_title(title, fontsize=11, fontweight="bold", color=NAVY, pad=12, loc="left")
        ax.set_ylabel(ylabel, fontsize=9)
        ax.tick_params(axis="x", labelsize=9)
        ax.tick_params(axis="y", labelsize=8.5)

        y_max = max(vals)
        min_v = min(0.0, min(vals))
        pad = max(abs(y_max) * 0.22, 0.05)
        ax.set_ylim(min_v, y_max + pad)

        for bar, v in zip(bars, vals):
            fmt = f"{v:.4f}" if metric_key == "r2" else (f"{v:.1f}{unit}" if metric_key == "batch_inference_ms_214k" else f"{v:.3f}{unit}")
            badge = " ★" if v == best_val else ""
            ax.text(
                bar.get_x() + bar.get_width() / 2,
                bar.get_height() + (pad * 0.16),
                f"{fmt}{badge}",
                ha="center",
                va="bottom",
                fontsize=8.5,
                fontweight="bold" if v == best_val else "normal",
                color=NAVY if v == best_val else "#334155",
            )

        fig.tight_layout()
        return _fig_to_png_buf(fig)

    def _actual_vs_predicted_chart(self, models: List[Dict[str, Any]]) -> Optional[io.BytesIO]:
        valid = [m for m in models if (m.get("diagnostics") or {}).get("actual_vs_predicted_sample")]
        if not valid:
            return None

        fig, axes = plt.subplots(1, len(valid), figsize=(7.6, 3.25), sharey=True)
        if len(valid) == 1:
            axes = [axes]

        for ax, m in zip(axes, valid):
            pts = m["diagnostics"]["actual_vs_predicted_sample"]
            actual = np.array([float(p["actual"]) for p in pts])
            pred = np.array([float(p["predicted"]) for p in pts])
            lim = max(float(actual.max()), float(pred.max()), 200.0) * 1.05
            color = MODEL_COLORS.get(m["model_key"], BLUE)

            ax.scatter(actual, pred, s=13, alpha=0.65, color=color, edgecolors="none", zorder=3, label="Test sample")
            ax.plot([0, lim], [0, lim], color=RED, linestyle="--", linewidth=1.1, zorder=4, label="Ideal (y = x)")
            ax.set_xlim(0, lim)
            ax.set_ylim(0, lim)
            ax.grid(color=GRID, linestyle="--", linewidth=0.6, zorder=0)
            ax.spines["top"].set_visible(False)
            ax.spines["right"].set_visible(False)
            ax.set_title(f"{m['display_name']}\n(R²={m['r2']:.4f})", fontsize=8.8, fontweight="bold", color=NAVY)
            ax.set_xlabel("Actual Delay (min)", fontsize=8)
            ax.tick_params(labelsize=7.5)

        axes[0].set_ylabel("Predicted Delay (min)", fontsize=8)
        axes[-1].legend(fontsize=7, loc="upper left", frameon=True, facecolor="#FFFFFF", edgecolor=GRID)
        fig.suptitle("Graph 4: Actual vs Predicted Delay — Held-Out 2024 Sample (n = 180)", fontsize=10.5, fontweight="bold", color=NAVY, y=1.03, x=0.02, ha="left")
        fig.tight_layout()
        return _fig_to_png_buf(fig)

    def _residual_distribution_chart(self, models: List[Dict[str, Any]]) -> Optional[io.BytesIO]:
        valid = [m for m in models if (m.get("diagnostics") or {}).get("residual_histogram")]
        if not valid:
            return None

        bins = [b["bin"].replace(" to ", "–").replace("m", "") for b in valid[0]["diagnostics"]["residual_histogram"]]
        x = np.arange(len(bins))
        width = 0.27

        fig, ax = plt.subplots(figsize=(7.4, 3.25))
        for i, m in enumerate(valid):
            pcts = [float(b["pct"]) for b in m["diagnostics"]["residual_histogram"]]
            offset = (i - (len(valid) - 1) / 2) * width
            ax.bar(
                x + offset,
                pcts,
                width=width,
                color=MODEL_COLORS.get(m["model_key"], BLUE),
                label=m["display_name"],
                zorder=3,
            )

        ax.grid(axis="y", color=GRID, linestyle="--", linewidth=0.6, zorder=0)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.set_xticks(x)
        ax.set_xticklabels(bins, rotation=32, ha="right", fontsize=7.5)
        ax.set_ylabel("Share of Test Journeys (%)", fontsize=8.5)
        ax.set_xlabel("Residual Bin: Actual − Predicted (minutes)", fontsize=8.5)
        ax.set_title("Graph 5: Residual Distribution Across All Three Regressors (2024 Test)", fontsize=10.5, fontweight="bold", color=NAVY, loc="left", pad=10)
        ax.legend(fontsize=7.8, frameon=True, facecolor="#FFFFFF", edgecolor=GRID)
        fig.tight_layout()
        return _fig_to_png_buf(fig)

    def _residual_vs_predicted_chart(self, models: List[Dict[str, Any]]) -> Optional[io.BytesIO]:
        valid = [m for m in models if (m.get("diagnostics") or {}).get("actual_vs_predicted_sample")]
        if not valid:
            return None

        fig, axes = plt.subplots(1, len(valid), figsize=(7.6, 3.1), sharey=True)
        if len(valid) == 1:
            axes = [axes]

        for ax, m in zip(axes, valid):
            pts = m["diagnostics"]["actual_vs_predicted_sample"]
            pred = np.array([float(p["predicted"]) for p in pts])
            res = np.array([float(p["residual"]) for p in pts])
            color = MODEL_COLORS.get(m["model_key"], BLUE)

            ax.scatter(pred, res, s=13, alpha=0.65, color=color, edgecolors="none", zorder=3)
            ax.axhline(0.0, color=RED, linestyle="--", linewidth=1.1, zorder=4)
            ax.grid(color=GRID, linestyle="--", linewidth=0.6, zorder=0)
            ax.spines["top"].set_visible(False)
            ax.spines["right"].set_visible(False)
            rs = m["diagnostics"]["residual_stats"]
            ax.set_title(f"{m['display_name']}\n(mean={rs['mean']}m, std={rs['std']}m)", fontsize=8.3, fontweight="bold", color=NAVY)
            ax.set_xlabel("Predicted Delay (min)", fontsize=8)
            ax.tick_params(labelsize=7.5)

        axes[0].set_ylabel("Residual: Actual − Pred (min)", fontsize=8)
        fig.suptitle("Graph 6: Residual Analysis (Residuals vs Predicted Values, n = 180)", fontsize=10.5, fontweight="bold", color=NAVY, y=1.03, x=0.02, ha="left")
        fig.tight_layout()
        return _fig_to_png_buf(fig)

    def _error_buckets_chart(self, models: List[Dict[str, Any]]) -> Optional[io.BytesIO]:
        valid = [m for m in models if (m.get("diagnostics") or {}).get("error_buckets")]
        if not valid:
            return None

        buckets = [b["bucket"] for b in valid[0]["diagnostics"]["error_buckets"]]
        x = np.arange(len(buckets))
        width = 0.26

        fig, ax = plt.subplots(figsize=(7.2, 3.05))
        for i, m in enumerate(valid):
            vals = [float(b["pct"]) for b in m["diagnostics"]["error_buckets"]]
            offset = (i - (len(valid) - 1) / 2) * width
            bars = ax.bar(
                x + offset,
                vals,
                width=width,
                color=MODEL_COLORS.get(m["model_key"], BLUE),
                label=m["display_name"],
                zorder=3,
            )
            for bar, v in zip(bars, vals):
                ax.text(
                    bar.get_x() + bar.get_width() / 2,
                    bar.get_height() + 0.6,
                    f"{v:.1f}%",
                    ha="center",
                    va="bottom",
                    fontsize=6.5,
                    color="#334155",
                )

        ax.grid(axis="y", color=GRID, linestyle="--", linewidth=0.6, zorder=0)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.set_xticks(x)
        ax.set_xticklabels(buckets, fontsize=8.5)
        ax.set_ylabel("Share of 2024 Test Set (%)", fontsize=8.5)
        ax.set_ylim(0, max(float(b["pct"]) for m in valid for b in m["diagnostics"]["error_buckets"]) + 8)
        ax.set_title("Graph 7: Prediction Error Distribution by Absolute Error Bucket", fontsize=10.5, fontweight="bold", color=NAVY, loc="left", pad=10)
        ax.legend(fontsize=7.8, frameon=True, facecolor="#FFFFFF", edgecolor=GRID)
        fig.tight_layout()
        return _fig_to_png_buf(fig)

    def _preprocessing_workflow_diagram(self) -> io.BytesIO:
        fig, ax = plt.subplots(figsize=(7.4, 2.55))
        ax.set_xlim(0, 10)
        ax.set_ylim(0, 3.2)
        ax.axis("off")

        steps = [
            (0.2, "1. Raw CSV\nir_train.csv\n1.5M rows"),
            (2.15, "2. Leakage Filter\nDrop ID, cause,\nis_delayed & target"),
            (4.1, "3. Chronological\nTrain: 2018–22\nVal: '23 | Test: '24"),
            (6.05, "4. Train-Only Fit\nMedians, Modes,\nZone Lookup"),
            (8.0, "5. Model Encoding\nCB Native | XGB Ord.\nLGB Categorical"),
        ]

        colors = [NAVY, "#0F3D6E", BLUE, "#0088B4", "#0F766E"]
        for (x, text), col in zip(steps, colors):
            box = mpatches.FancyBboxPatch(
                (x, 0.95),
                1.68,
                1.45,
                boxstyle="round,pad=0.06,rounding_size=0.14",
                facecolor=col,
                edgecolor="#FFFFFF",
                linewidth=1.2,
            )
            ax.add_patch(box)
            ax.text(x + 0.84, 1.67, text, ha="center", va="center", color="#FFFFFF", fontsize=7.2, fontweight="bold", linespacing=1.45)

        for x_start in (1.94, 3.89, 5.84, 7.79):
            ax.annotate("", xy=(x_start + 0.18, 1.67), xytext=(x_start - 0.02, 1.67), arrowprops=dict(arrowstyle="->", color=CYAN, lw=1.8))

        ax.text(
            5.0,
            0.38,
            "Zero Leakage Guarantee: All imputation statistics, encoders & category levels are learned strictly on the 2018–2022 training split.",
            ha="center",
            va="center",
            fontsize=7.3,
            color="#334155",
            bbox=dict(boxstyle="round,pad=0.35", facecolor="#F1F5F9", edgecolor="#CBD5E1"),
        )
        ax.set_title("Preprocessing & Feature Engineering Pipeline", fontsize=10.5, fontweight="bold", color=NAVY, loc="left", pad=4)
        fig.tight_layout()
        return _fig_to_png_buf(fig)

    def _system_architecture_diagram(self) -> io.BytesIO:
        fig, ax = plt.subplots(figsize=(6.8, 5.45))
        ax.set_xlim(0, 10)
        ax.set_ylim(0, 9.8)
        ax.axis("off")

        nodes = [
            (8.85, "Dataset Layer — Kaggle Indian Railways (ir_train.csv, 1.5M rows)", NAVY),
            (7.75, "Data Preprocessing — Missing Values, Type Casting & Leakage Removal", "#0E345E"),
            (6.65, "Feature Engineering — 40 Pre-Departure Features (8 Cat + 32 Num/Bin)", BLUE),
            (5.55, "Regression Model Training — Chronological 250k / 60k / 214,247 Split", "#0B72A3"),
            (4.45, "Three Independent Models — CatBoost  |  XGBoost  |  LightGBM Regressors", "#0088B4"),
            (3.35, "Model Evaluation — MAE, RMSE, R², Median AE, Residuals & Latency", "#0F766E"),
            (2.25, "FastAPI Backend — /api/regression/* REST APIs + SQLAlchemy DB Registry", "#1E3A5F"),
            (1.15, "React / Vite Dashboard — Delay Duration Forecast & Intelligence Centre", "#145DA0"),
            (0.05, "ReportLab + Matplotlib PDF Export — RailAI_Regression_Analysis_Report.pdf", NAVY),
        ]

        for y, label, col in nodes:
            box = mpatches.FancyBboxPatch(
                (1.15, y),
                7.7,
                0.76,
                boxstyle="round,pad=0.05,rounding_size=0.14",
                facecolor=col,
                edgecolor=CYAN,
                linewidth=0.9,
            )
            ax.add_patch(box)
            ax.text(5.0, y + 0.38, label, ha="center", va="center", color="#FFFFFF", fontsize=8.0, fontweight="bold")
            if y > 0.1:
                ax.annotate(
                    "",
                    xy=(5.0, y - 0.02),
                    xytext=(5.0, y - 0.32),
                    arrowprops=dict(arrowstyle="<-", color=CYAN, lw=1.7),
                )

        # Side annotation badges
        ax.text(0.55, 4.83, "Saved\nModels\n(.cbm /\n.json /\n.txt)", ha="center", va="center", fontsize=6.4, color=NAVY,
                bbox=dict(boxstyle="round,pad=0.25", facecolor="#E0F2FE", edgecolor=BLUE, lw=0.7))
        ax.text(9.45, 2.63, "SQLite /\nPostgres\nAlembic\n0003", ha="center", va="center", fontsize=6.4, color=NAVY,
                bbox=dict(boxstyle="round,pad=0.25", facecolor="#ECFDF5", edgecolor=GREEN, lw=0.7))

        ax.set_title("RailAI 2.0 — End-to-End Delay Duration Regression Architecture", fontsize=10.5, fontweight="bold", color=NAVY, loc="left", pad=8)
        fig.tight_layout()
        return _fig_to_png_buf(fig)
