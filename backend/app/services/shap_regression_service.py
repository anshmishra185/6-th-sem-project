from __future__ import annotations

from typing import Any, Dict

from app.core.exceptions import ServiceNotConfiguredError
from app.services.shap_service import ShapCoreService


class ShapRegressionService:
    """SHAP explainability facade for CatBoost, XGBoost & LightGBM Regressors (minutes scale)."""

    def __init__(self) -> None:
        self.core = ShapCoreService()

    def get_global(self, model_key: str) -> Dict[str, Any]:
        cached = self.core.load_global_cache("regression", model_key)
        if not cached:
            raise ServiceNotConfiguredError(
                f"Global SHAP cache not available for regression model '{model_key}'. Run scripts/precompute_shap_global.py."
            )
        return cached

    def get_feature_importance(self, model_key: str) -> Dict[str, Any]:
        data = self.get_global(model_key)
        return {
            "task": "regression",
            "model_key": model_key,
            "model_name": data["model_name"],
            "model_version": data["model_version"],
            "output_scale": data["output_scale"],
            "sample_size": data["sample_size"],
            "feature_importance": data["feature_importance"],
            "disclaimer": data["disclaimer"],
        }

    def explain_prediction(self, model_key: str, payload: Dict[str, Any], top_k: int = 12) -> Dict[str, Any]:
        return self.core.explain_local("regression", model_key, payload, top_k=top_k)

    def compare_models(self, top_n: int = 12) -> Dict[str, Any]:
        return self.core.get_comparison_importance("regression", top_n=top_n)

    def get_plot_path(self, model_key: str, plot_name: str):
        p = self.core.plot_path("regression", model_key, plot_name)
        return p if p.is_file() else None
