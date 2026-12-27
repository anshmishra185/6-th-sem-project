from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.core.exceptions import DatasetUnavailableError, NotFoundError
from app.services.dataset_service import DatasetService, _delay_category_label, get_dataset_service
from app.utils.pagination import paginate_items, sort_items


class TrainService:
    """Exposes real train-number aggregations supported strictly by the uploaded CSV."""

    def __init__(self, dataset_service: Optional[DatasetService] = None) -> None:
        self.dataset_service = dataset_service or get_dataset_service()

    def _serialize(self, agg: Dict[str, Any]) -> Dict[str, Any]:
        total = agg["journeys_recorded"]
        avg_delay = round(agg["delay_sum"] / total, 1) if total else 0.0
        on_time_pct = round((agg["on_time_count"] / total) * 100, 1) if total else 0.0
        top_cause = agg["causes"].most_common(1)[0][0] if agg["causes"] else "On Time"
        return {
            "train_number": agg["train_number"],
            "train_type": agg["train_type"],
            "zone": agg["zone"],
            "zone_abbr": agg["zone_abbr"],
            "distance_km": agg["distance_km"],
            "num_scheduled_stops": agg["num_scheduled_stops"],
            "scheduled_travel_hours": agg["scheduled_travel_hours"],
            "traction_type": agg["traction_type"],
            "is_electrified": agg["is_electrified"],
            "has_lhb_coaches": agg["has_lhb_coaches"],
            "journeys_recorded": total,
            "delayed_count": agg["delayed_count"],
            "on_time_count": agg["on_time_count"],
            "avg_delay_minutes": avg_delay,
            "on_time_rate_pct": on_time_pct,
            "top_delay_cause": top_cause,
            "delay_category": _delay_category_label(avg_delay),
        }

    def list_trains(
        self,
        q: Optional[str] = None,
        zone_abbr: Optional[str] = None,
        train_type: Optional[str] = None,
        min_avg_delay: Optional[float] = None,
        sort_by: Optional[str] = "journeys_recorded",
        sort_order: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> Dict[str, Any]:
        if not self.dataset_service.is_available():
            raise DatasetUnavailableError("Dataset is unavailable. Check DATASET_DIR in backend/.env.")

        items: List[Dict[str, Any]] = [
            self._serialize(agg) for agg in self.dataset_service.get_train_aggregates().values()
        ]

        if q:
            ql = q.strip().lower()
            items = [
                t
                for t in items
                if ql in t["train_number"].lower()
                or ql in t["train_type"].lower()
                or ql in t["zone"].lower()
                or ql in t["zone_abbr"].lower()
            ]
        if zone_abbr:
            za = zone_abbr.strip().upper()
            items = [t for t in items if t["zone_abbr"].upper() == za]
        if train_type:
            tl = train_type.strip().lower()
            items = [t for t in items if tl in t["train_type"].lower()]
        if min_avg_delay is not None:
            items = [t for t in items if t["avg_delay_minutes"] >= min_avg_delay]

        items = sort_items(items, sort_by, sort_order)
        paged = paginate_items(items, page, page_size)
        paged["meta"] = {
            "source": "dataset",
            "note": "Train records expose only fields present in the Kaggle dataset (no fabricated train names or live status).",
        }
        return paged

    def get_train(self, train_number: str) -> Dict[str, Any]:
        aggs = self.dataset_service.get_train_aggregates()
        agg = aggs.get(train_number)
        if not agg:
            raise NotFoundError(f"Train '{train_number}' was not found in the indexed dataset sample.")
        return self._serialize(agg)

    def get_train_history(self, train_number: str, limit: int = 50) -> Dict[str, Any]:
        safe_limit = max(1, min(limit, 200))
        records = self.dataset_service.get_records_for_train(train_number, limit=safe_limit)
        if not records:
            raise NotFoundError(f"No historical journey records found for train '{train_number}'.")
        return {
            "train_number": train_number,
            "count": len(records),
            "records": records,
            "source": "dataset",
        }
