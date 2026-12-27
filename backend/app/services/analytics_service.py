from __future__ import annotations

from typing import Any, Dict, Optional

from app.core.exceptions import DatasetUnavailableError
from app.core.timezone_utils import validate_date_range
from app.services.dataset_service import DatasetService, get_dataset_service
from app.services.station_service import StationService


class AnalyticsService:
    """Computes strictly descriptive historical statistics from actual CSV records (no ML)."""

    def __init__(self, dataset_service: Optional[DatasetService] = None) -> None:
        self.dataset_service = dataset_service or get_dataset_service()
        self.station_service = StationService(self.dataset_service)

    def _cache(
        self, start_date: Optional[str] = None, end_date: Optional[str] = None
    ) -> Dict[str, Any]:
        if not self.dataset_service.is_available():
            raise DatasetUnavailableError("Dataset is unavailable. Configure DATASET_DIR in backend/.env.")
        norm_start, norm_end = validate_date_range(start_date, end_date)
        return self.dataset_service.get_filtered_analytics(norm_start, norm_end)

    def overview(
        self, start_date: Optional[str] = None, end_date: Optional[str] = None
    ) -> Dict[str, Any]:
        cache = self._cache(start_date, end_date)
        summary = cache.get("summary", {})
        return {
            **summary,
            "top_delay_causes": cache.get("top_delay_causes", []),
            "source": "dataset",
            "data_note": (
                "Descriptive historical summary computed directly from the uploaded Kaggle dataset "
                f"({summary.get('scanned_rows', 0):,} indexed rows). No ML predictions or evaluation metrics."
            ),
        }

    def monthly(self) -> Dict[str, Any]:
        return {
            "items": self._cache().get("monthly_trends", []),
            "source": "dataset",
        }

    def delay_distribution(self) -> Dict[str, Any]:
        return {
            "items": self._cache().get("delay_distribution", []),
            "top_delay_causes": self._cache().get("top_delay_causes", []),
            "source": "dataset",
        }

    def train_performance(self) -> Dict[str, Any]:
        return {
            "by_train_type": self._cache().get("delay_by_category", []),
            "by_zone": self._cache().get("zone_analysis", []),
            "source": "dataset",
        }

    def station_performance(self) -> Dict[str, Any]:
        return self.station_service.list_stations(page=1, page_size=50)

    def time_patterns(self) -> Dict[str, Any]:
        cache = self._cache()
        return {
            "departure_time_pattern": cache.get("departure_time_pattern", []),
            "heatmap": cache.get("heatmap", []),
            "incoming_rake_analysis": cache.get("incoming_rake_analysis", []),
            "source": "dataset",
        }

    def combined_dashboard_payload(
        self, start_date: Optional[str] = None, end_date: Optional[str] = None
    ) -> Dict[str, Any]:
        """Matches existing RailAI frontend GET /api/analytics shape with real descriptive stats."""
        cache = self._cache(start_date, end_date)
        summary = cache.get("summary", {})
        return {
            "summary": summary,
            "delay_distribution": cache.get("delay_distribution", []),
            "monthly_trends": cache.get("monthly_trends", []),
            "zone_analysis": cache.get("zone_analysis", []),
            "departure_time_pattern": cache.get("departure_time_pattern", []),
            "prediction_activity": [],  # No live ML predictions yet
            "delay_by_category": cache.get("delay_by_category", []),
            "incoming_rake_analysis": cache.get("incoming_rake_analysis", []),
            "feature_importance": [],  # Strictly empty — NO ML/SHAP implemented
            "heatmap": cache.get("heatmap", []),
            "source": "live",
            "data_note": (
                f"Real descriptive statistics from Kaggle CSV ({summary.get('scanned_rows', 0):,} indexed rows). "
                "ML predictions, ROC-AUC, and feature importance remain empty until ML integration is added."
            ),
        }
