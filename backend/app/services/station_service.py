from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.core.exceptions import DatasetUnavailableError, NotFoundError
from app.services.dataset_service import DatasetService, get_dataset_service
from app.utils.pagination import paginate_items, sort_items

CATEGORY_LABELS = {
    "A1": "Category A1 (Highest-volume major hub tier)",
    "A": "Category A (Major passenger station tier)",
    "B": "Category B (Important regional station tier)",
    "C": "Category C (Suburban / commuter station tier)",
    "D": "Category D (Medium station tier)",
    "E": "Category E (Smaller / rural station tier)",
}


class StationService:
    """
    Exposes REAL station category aggregations (A1, A, B, C, D, E) from the Kaggle dataset.
    Does NOT invent station names, codes, or unverified station-to-station topology.
    """

    def __init__(self, dataset_service: Optional[DatasetService] = None) -> None:
        self.dataset_service = dataset_service or get_dataset_service()

    def _serialize(self, agg: Dict[str, Any]) -> Dict[str, Any]:
        orig = agg["origin_journeys"]
        dest = agg["destination_journeys"]
        cat = agg["category"]
        return {
            "station_id": cat,
            "category": cat,
            "label": CATEGORY_LABELS.get(cat, f"Station Category {cat}"),
            "origin_journeys": orig,
            "destination_journeys": dest,
            "total_journeys": orig + dest,
            "avg_origin_delay_min": round(agg["origin_delay_sum"] / orig, 1) if orig else 0.0,
            "avg_destination_delay_min": round(agg["destination_delay_sum"] / dest, 1) if dest else 0.0,
            "origin_on_time_pct": round((agg["origin_on_time"] / orig) * 100, 1) if orig else 0.0,
            "zones_observed": sorted(agg["zones"]),
            "data_note": "Aggregated by source_station_category/destination_station_category (individual station names are absent from CSV).",
        }

    def list_stations(
        self,
        q: Optional[str] = None,
        zone_abbr: Optional[str] = None,
        sort_by: Optional[str] = "total_journeys",
        sort_order: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> Dict[str, Any]:
        if not self.dataset_service.is_available():
            raise DatasetUnavailableError("Dataset is unavailable. Check DATASET_DIR in backend/.env.")
        items: List[Dict[str, Any]] = [
            self._serialize(agg) for agg in self.dataset_service.get_station_aggregates().values()
        ]
        if q:
            ql = q.strip().lower()
            items = [
                s
                for s in items
                if ql in s["category"].lower()
                or ql in s["label"].lower()
                or any(ql in z.lower() for z in s["zones_observed"])
            ]
        if zone_abbr:
            za = zone_abbr.strip().upper()
            items = [s for s in items if za in s["zones_observed"]]

        items = sort_items(items, sort_by, sort_order)
        paged = paginate_items(items, page, page_size)
        paged["meta"] = {
            "source": "dataset",
            "honesty_note": (
                "The Kaggle dataset contains station categories (A1, A, B, C, D, E) only — "
                "no individual station names or station-code graph relationships are invented."
            ),
        }
        return paged

    def get_station(self, category: str) -> Dict[str, Any]:
        agg = self.dataset_service.get_station_aggregates().get(category.upper())
        if not agg:
            raise NotFoundError(f"Station category '{category}' not found in indexed dataset.")
        return self._serialize(agg)

    def get_station_history(self, category: str, limit: int = 50) -> Dict[str, Any]:
        safe_limit = max(1, min(limit, 200))
        records = self.dataset_service.get_records_for_station_category(category.upper(), limit=safe_limit)
        if not records:
            raise NotFoundError(f"No journey records found for station category '{category}'.")
        return {
            "station_id": category.upper(),
            "count": len(records),
            "records": records,
            "source": "dataset",
        }
