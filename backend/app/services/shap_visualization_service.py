from __future__ import annotations

import base64
import io
from pathlib import Path
from typing import Any, Dict, List

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap

NAVY = "#071B35"
BLUE = "#145DA0"
CYAN = "#00B4D8"
GREEN = "#10B981"
RED = "#EF4444"
AMBER = "#F59E0B"
GRID = "#E2E8F0"


def _fig_to_bytes(fig: plt.Figure, dpi: int = 180) -> bytes:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=dpi, bbox_inches="tight", facecolor="#FFFFFF", pad_inches=0.14)
    plt.close(fig)
    buf.seek(0)
    return buf.getvalue()


def _bytes_to_data_uri(raw: bytes) -> str:
    return "data:image/png;base64," + base64.b64encode(raw).decode("ascii")


def _encode_display_matrix(df: pd.DataFrame, feature_names: List[str]) -> np.ndarray:
    """Safely convert numeric + string categorical columns into float matrix for SHAP color mapping."""
    cols = []
    for c in feature_names:
        s = df[c]
        if pd.api.types.is_numeric_dtype(s):
            cols.append(pd.to_numeric(s, errors="coerce").fillna(0.0).to_numpy(dtype=np.float64))
        else:
            codes = pd.Categorical(s.astype(str)).codes.astype(np.float64)
            cols.append(codes)
    return np.column_stack(cols) if cols else np.zeros((len(df), 0))


class ShapVisualizationService:
    """Generates real SHAP plots (importance, summary, beeswarm, dependence, waterfall, local bar)."""

    def save_global_plots(
        self,
        out_dir: Path,
        task: str,
        model_key: str,
        model_name: str,
        shap_values: np.ndarray,
        base_values: np.ndarray,
        display_df: pd.DataFrame,
        feature_names: List[str],
    ) -> List[str]:
        out_dir.mkdir(parents=True, exist_ok=True)
        unit = "log-odds" if task == "classification" else "minutes"
        saved: List[str] = []

        mean_abs = np.mean(np.abs(shap_values), axis=0)
        order = np.argsort(mean_abs)[::-1]
        top_idx = order[:15]
        color_mat = _encode_display_matrix(display_df, feature_names)

        # 1. Global Feature Importance Bar Chart
        fig, ax = plt.subplots(figsize=(7.2, 4.1))
        top_names = [feature_names[i] for i in top_idx][::-1]
        top_vals = [float(mean_abs[i]) for i in top_idx][::-1]
        bars = ax.barh(top_names, top_vals, color=BLUE if task == "classification" else GREEN, height=0.68, zorder=3)
        ax.grid(axis="x", color=GRID, linestyle="--", linewidth=0.6, zorder=0)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.set_xlabel(f"Mean |SHAP value| ({unit})", fontsize=9)
        ax.set_title(f"{model_name} — Global Feature Importance (Top 15)", fontsize=10.5, fontweight="bold", color=NAVY, loc="left", pad=8)
        ax.tick_params(axis="y", labelsize=8)
        ax.tick_params(axis="x", labelsize=8)
        xmax = max(top_vals) if top_vals else 1.0
        ax.set_xlim(0, xmax * 1.18)
        for bar, v in zip(bars, top_vals):
            ax.text(bar.get_width() + xmax * 0.015, bar.get_y() + bar.get_height() / 2, f"{v:.4f}", va="center", fontsize=7.2, color=NAVY)
        fig.tight_layout()
        p = out_dir / f"{task}_{model_key}_importance_bar.png"
        p.write_bytes(_fig_to_bytes(fig))
        saved.append("importance_bar")

        # 2. SHAP Summary Plot (real shap.summary_plot dot mode)
        plt.figure(figsize=(7.4, 4.6))
        shap.summary_plot(
            shap_values,
            color_mat,
            feature_names=feature_names,
            max_display=15,
            show=False,
            plot_type="dot",
            plot_size=(7.4, 4.6),
        )
        plt.title(f"{model_name} — SHAP Summary Plot ({unit})", fontsize=10.5, fontweight="bold", color=NAVY, pad=10)
        plt.xlabel(f"SHAP value (impact on {unit})", fontsize=8.8)
        plt.tight_layout()
        p = out_dir / f"{task}_{model_key}_summary.png"
        p.write_bytes(_fig_to_bytes(plt.gcf()))
        saved.append("summary")

        # 3. SHAP Beeswarm Plot (real shap.plots.beeswarm using Explanation object)
        exp = shap.Explanation(
            values=shap_values,
            base_values=base_values,
            data=color_mat,
            feature_names=feature_names,
        )
        plt.figure(figsize=(7.4, 4.6))
        shap.plots.beeswarm(exp, max_display=14, show=False)
        plt.title(f"{model_name} — SHAP Beeswarm Plot ({unit})", fontsize=10.5, fontweight="bold", color=NAVY, pad=10)
        plt.xlabel(f"SHAP value ({unit})", fontsize=8.8)
        plt.tight_layout()
        p = out_dir / f"{task}_{model_key}_beeswarm.png"
        p.write_bytes(_fig_to_bytes(plt.gcf()))
        saved.append("beeswarm")

        # 4. SHAP Dependence Plot (Top feature vs SHAP value, coloured by 2nd strongest feature)
        f1 = int(order[0])
        f2 = int(order[1]) if len(order) > 1 else f1
        fig, ax = plt.subplots(figsize=(7.0, 3.8))
        sc = ax.scatter(
            color_mat[:, f1],
            shap_values[:, f1],
            c=color_mat[:, f2],
            cmap="coolwarm",
            s=18,
            alpha=0.72,
            edgecolors="none",
            zorder=3,
        )
        ax.axhline(0.0, color=RED, linestyle="--", linewidth=0.9, zorder=2)
        ax.grid(color=GRID, linestyle="--", linewidth=0.6, zorder=0)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.set_xlabel(f"{feature_names[f1]} (encoded if categorical)", fontsize=8.8)
        ax.set_ylabel(f"SHAP value for {feature_names[f1]} ({unit})", fontsize=8.8)
        ax.set_title(f"{model_name} — SHAP Dependence Plot: {feature_names[f1]}", fontsize=10.2, fontweight="bold", color=NAVY, loc="left", pad=8)
        cb = fig.colorbar(sc, ax=ax, pad=0.02)
        cb.set_label(feature_names[f2], fontsize=8)
        fig.tight_layout()
        p = out_dir / f"{task}_{model_key}_dependence.png"
        p.write_bytes(_fig_to_bytes(fig))
        saved.append("dependence")

        # 5. Representative Held-Out Local Waterfall Plot (sample row with highest |total shift|)
        rep_idx = int(np.argmax(np.abs(np.sum(shap_values, axis=1))))
        rep_raw_vals = [display_df.iloc[rep_idx][c] for c in feature_names]
        wf_bytes = self._render_waterfall_bytes(
            task=task,
            model_name=f"{model_name} (Held-Out Sample)",
            base_value=float(base_values[rep_idx]),
            shap_values=shap_values[rep_idx],
            feature_values=rep_raw_vals,
            feature_names=feature_names,
        )
        p = out_dir / f"{task}_{model_key}_waterfall_sample.png"
        p.write_bytes(wf_bytes)
        saved.append("waterfall_sample")

        return saved

    def _render_waterfall_bytes(
        self,
        task: str,
        model_name: str,
        base_value: float,
        shap_values: np.ndarray,
        feature_values: List[Any],
        feature_names: List[str],
    ) -> bytes:
        unit = "log-odds" if task == "classification" else "min"
        str_vals = [
            v if isinstance(v, str) else f"{float(v):.2f}".rstrip("0").rstrip(".")
            for v in feature_values
        ]
        # shap.plots.waterfall handles string feature values nicely in Explanation.data
        exp = shap.Explanation(
            values=np.asarray(shap_values, dtype=np.float64),
            base_values=float(base_value),
            data=np.array(str_vals, dtype=object),
            feature_names=feature_names,
        )
        plt.figure(figsize=(7.6, 4.2))
        shap.plots.waterfall(exp, max_display=10, show=False)
        plt.title(f"{model_name} — Waterfall Explanation ({unit})", fontsize=10, fontweight="bold", color=NAVY, pad=10)
        plt.tight_layout()
        return _fig_to_bytes(plt.gcf(), dpi=165)

    def render_local_waterfall_b64(
        self,
        task: str,
        model_name: str,
        base_value: float,
        shap_values: np.ndarray,
        feature_values: List[Any],
        feature_names: List[str],
    ) -> str:
        raw = self._render_waterfall_bytes(task, model_name, base_value, shap_values, feature_values, feature_names)
        return _bytes_to_data_uri(raw)

    def render_local_contribution_bar_b64(
        self,
        task: str,
        model_name: str,
        top_features: List[Dict[str, Any]],
    ) -> str:
        unit = "log-odds" if task == "classification" else "min"
        items = list(reversed(top_features))
        labels = [f"{it['feature']} = {it['value']}" for it in items]
        vals = [float(it["shap_value"]) for it in items]
        colors = [RED if v > 0 else GREEN for v in vals]

        fig, ax = plt.subplots(figsize=(7.2, 3.6))
        ax.barh(labels, vals, color=colors, height=0.62, zorder=3)
        ax.axvline(0.0, color=NAVY, linewidth=0.9, zorder=4)
        ax.grid(axis="x", color=GRID, linestyle="--", linewidth=0.6, zorder=0)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.tick_params(axis="y", labelsize=7.5)
        ax.tick_params(axis="x", labelsize=8)
        ax.set_xlabel(f"Feature contribution ({unit}; red = higher delay, green = lower delay)", fontsize=8.2)
        ax.set_title(f"{model_name} — Top Local Contributions", fontsize=9.8, fontweight="bold", color=NAVY, loc="left", pad=8)
        fig.tight_layout()
        return _bytes_to_data_uri(_fig_to_bytes(fig, dpi=160))
