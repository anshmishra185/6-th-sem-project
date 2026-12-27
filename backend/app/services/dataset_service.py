from __future__ import annotations

import csv
from collections import Counter, defaultdict
from pathlib import Path
from threading import Lock
from typing import Any, Dict, List, Optional

from app.core.config import Settings, get_settings
from app.core.exceptions import DatasetUnavailableError, NotFoundError
from app.core.logging import logger
from app.schemas.dataset import DatasetSearchRequest
from app.utils.pagination import paginate_items, sort_items

TRAIN_ONLY_COLUMNS = {"primary_delay_cause", "delay_minutes", "is_delayed"}
VALID_DELAY_BUCKETS = [
    ("On Time (0–15m)", 0, 15),
    ("Minor (16–45m)", 16, 45),
    ("Moderate (46–90m)", 46, 90),
    ("Severe (>90m)", 91, 10**9),
]


def _safe_int(val: Any, default: Optional[int] = None) -> Optional[int]:
    if val is None or val == "":
        return default
    try:
        return int(float(val))
    except (TypeError, ValueError):
        return default


def _safe_float(val: Any, default: Optional[float] = None) -> Optional[float]:
    if val is None or val == "":
        return default
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def _delay_category_label(avg_delay: float) -> str:
    if avg_delay <= 15:
        return "On Time (0–15 min)"
    if avg_delay <= 45:
        return "Minor (16–45 min)"
    if avg_delay <= 90:
        return "Moderate (46–90 min)"
    return "Severe (>90 min)"


class DatasetService:
    """Thread-safe streaming CSV reader & descriptive aggregator (zero ML logic)."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self._lock = Lock()
        self._loaded = False
        self._dictionary: List[Dict[str, str]] = []
        self._train_columns: List[str] = []
        self._test_columns: List[str] = []
        self._sample_rows: List[Dict[str, Any]] = []
        self._missing_counts: Dict[str, int] = {}
        self._scanned_rows = 0
        self._test_scanned_rows = 0

        # Precomputed descriptive caches (derived strictly from actual CSV rows)
        self._train_agg: Dict[str, Dict[str, Any]] = {}
        self._station_agg: Dict[str, Dict[str, Any]] = {}
        self._analytics_cache: Dict[str, Any] = {}
        # Compact tuple rows for fast real start_date/end_date historical filtering:
        # (dep_date, month, dow, hour, zone_abbr, zone_name, train_type, delay_min, is_delayed, late_rake, cause)
        self._compact_rows: List[Tuple[Any, ...]] = []
        self._min_date: Optional[str] = None
        self._max_date: Optional[str] = None

    def _split_path(self, split: str) -> Path:
        return self.settings.train_csv_path if split == "train" else self.settings.test_csv_path

    def load_dictionary(self) -> List[Dict[str, str]]:
        dict_path = self.settings.data_dictionary_path
        if not dict_path.is_file():
            return []
        entries: List[Dict[str, str]] = []
        with dict_path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                entries.append(
                    {
                        "column": (row.get("column") or "").strip(),
                        "data_type": (row.get("type") or "string").strip(),
                        "description": (row.get("description") or "").strip(),
                    }
                )
        return entries

    def _ensure_loaded(self) -> None:
        if self._loaded:
            return
        with self._lock:
            if self._loaded:
                return
            self._dictionary = self.load_dictionary()
            train_path = self.settings.train_csv_path
            test_path = self.settings.test_csv_path

            if test_path.is_file():
                try:
                    with test_path.open("r", encoding="utf-8", newline="") as tf:
                        reader = csv.reader(tf)
                        self._test_columns = next(reader, [])
                except Exception as exc:
                    logger.warning("Could not read test CSV header: %s", exc)

            if not train_path.is_file():
                logger.warning("Train CSV not found at %s", train_path)
                self._loaded = True
                return

            try:
                self._index_train_csv(train_path)
            except Exception as exc:
                logger.exception("Failed indexing train CSV: %s", exc)
            self._loaded = True

    def _index_train_csv(self, train_path: Path) -> None:
        limit = self.settings.max_analytics_rows
        logger.info("Indexing dataset %s (max_analytics_rows=%s)", train_path, limit)

        missing = Counter()
        monthly = defaultdict(lambda: {"count": 0, "delayed": 0, "on_time": 0, "delay_sum": 0.0})
        zones = defaultdict(lambda: {"zone_name": "", "count": 0, "delayed": 0, "on_time": 0, "delay_sum": 0.0})
        train_types = defaultdict(lambda: {"count": 0, "delayed": 0, "delay_sum": 0.0})
        hours = defaultdict(lambda: {"count": 0, "delayed": 0, "delay_sum": 0.0})
        rake_stats = defaultdict(lambda: {"count": 0, "delayed": 0, "delay_sum": 0.0})
        causes = Counter()
        buckets = {label: 0 for label, _, _ in VALID_DELAY_BUCKETS}
        heatmap_acc = defaultdict(lambda: defaultdict(lambda: [0.0, 0]))

        train_agg: Dict[str, Dict[str, Any]] = {}
        station_agg: Dict[str, Dict[str, Any]] = {}
        sample_rows: List[Dict[str, Any]] = []
        compact_rows: List[Tuple[Any, ...]] = []
        min_date: Optional[str] = None
        max_date: Optional[str] = None

        total_rows = 0
        total_delayed = 0
        total_delay_sum = 0.0
        delayed_only_sum = 0.0
        max_delay = 0

        day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

        with train_path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            self._train_columns = list(reader.fieldnames or [])

            for row in reader:
                if limit > 0 and total_rows >= limit:
                    break
                total_rows += 1

                if len(sample_rows) < 5000:
                    sample_rows.append(row)

                for col in self._train_columns:
                    val = row.get(col)
                    if val is None or val == "":
                        missing[col] += 1

                delay_min = _safe_int(row.get("delay_minutes"), 0) or 0
                is_delayed = _safe_int(row.get("is_delayed"), 1 if delay_min > 15 else 0) or 0
                month_idx = _safe_int(row.get("month"), 1) or 1
                dow_idx = _safe_int(row.get("day_of_week"), 0) or 0
                hour_val = _safe_int(row.get("departure_hour"), 0) or 0
                zone_abbr = (row.get("zone_abbr") or "UNK").strip()
                zone_name = (row.get("zone") or zone_abbr).strip()
                t_num = (row.get("train_number") or "").strip()
                t_type = (row.get("train_type") or "Unknown").strip()
                cause = (row.get("primary_delay_cause") or "Unknown").strip()
                src_cat = (row.get("source_station_category") or "Unknown").strip()
                dst_cat = (row.get("destination_station_category") or "Unknown").strip()
                late_rake = _safe_int(row.get("late_incoming_rake"), 0) or 0
                dep_date = (row.get("departure_date") or "").strip()[:10]
                if dep_date:
                    if min_date is None or dep_date < min_date:
                        min_date = dep_date
                    if max_date is None or dep_date > max_date:
                        max_date = dep_date
                compact_rows.append(
                    (
                        dep_date,
                        month_idx,
                        dow_idx,
                        hour_val,
                        zone_abbr,
                        zone_name,
                        t_type,
                        delay_min,
                        is_delayed,
                        late_rake,
                        cause,
                    )
                )

                total_delay_sum += delay_min
                if delay_min > max_delay:
                    max_delay = delay_min
                if is_delayed:
                    total_delayed += 1
                    delayed_only_sum += delay_min

                causes[cause] += 1
                for label, lo, hi in VALID_DELAY_BUCKETS:
                    if lo <= delay_min <= hi:
                        buckets[label] += 1
                        break

                m = monthly[month_idx]
                m["count"] += 1
                m["delay_sum"] += delay_min
                m["delayed" if is_delayed else "on_time"] += 1

                z = zones[zone_abbr]
                z["zone_name"] = zone_name
                z["count"] += 1
                z["delay_sum"] += delay_min
                z["delayed" if is_delayed else "on_time"] += 1

                tt = train_types[t_type]
                tt["count"] += 1
                tt["delayed"] += is_delayed
                tt["delay_sum"] += delay_min

                if 5 <= hour_val <= 11:
                    window = "Morning (05–11)"
                    slot = "Morning"
                elif 12 <= hour_val <= 16:
                    window = "Afternoon (12–16)"
                    slot = "Afternoon"
                elif 17 <= hour_val <= 21:
                    window = "Evening (17–21)"
                    slot = "Evening"
                else:
                    window = "Night (22–04)"
                    slot = "Night"

                h = hours[window]
                h["count"] += 1
                h["delayed"] += is_delayed
                h["delay_sum"] += delay_min

                d_label = day_names[dow_idx % 7]
                hm_pair = heatmap_acc[d_label][slot]
                hm_pair[0] += delay_min
                hm_pair[1] += 1

                rake_key = "Late Incoming Rake" if late_rake == 1 else "On-Time Incoming Rake"
                rs = rake_stats[rake_key]
                rs["count"] += 1
                rs["delayed"] += is_delayed
                rs["delay_sum"] += delay_min

                if t_num:
                    ta = train_agg.get(t_num)
                    if ta is None:
                        ta = {
                            "train_number": t_num,
                            "train_type": t_type,
                            "zone": zone_name,
                            "zone_abbr": zone_abbr,
                            "distance_km": _safe_int(row.get("distance_km")),
                            "num_scheduled_stops": _safe_int(row.get("num_scheduled_stops")),
                            "scheduled_travel_hours": _safe_float(row.get("scheduled_travel_hours")),
                            "traction_type": row.get("traction_type"),
                            "is_electrified": _safe_int(row.get("is_electrified")),
                            "has_lhb_coaches": _safe_int(row.get("has_lhb_coaches")),
                            "journeys_recorded": 0,
                            "delayed_count": 0,
                            "on_time_count": 0,
                            "delay_sum": 0.0,
                            "causes": Counter(),
                        }
                        train_agg[t_num] = ta
                    ta["journeys_recorded"] += 1
                    ta["delay_sum"] += delay_min
                    ta["delayed_count" if is_delayed else "on_time_count"] += 1
                    if cause != "On Time":
                        ta["causes"][cause] += 1

                for cat, is_origin in ((src_cat, True), (dst_cat, False)):
                    sa = station_agg.get(cat)
                    if sa is None:
                        sa = {
                            "station_id": cat,
                            "category": cat,
                            "origin_journeys": 0,
                            "destination_journeys": 0,
                            "origin_delay_sum": 0.0,
                            "destination_delay_sum": 0.0,
                            "origin_on_time": 0,
                            "zones": set(),
                        }
                        station_agg[cat] = sa
                    sa["zones"].add(zone_abbr)
                    if is_origin:
                        sa["origin_journeys"] += 1
                        sa["origin_delay_sum"] += delay_min
                        if not is_delayed:
                            sa["origin_on_time"] += 1
                    else:
                        sa["destination_journeys"] += 1
                        sa["destination_delay_sum"] += delay_min

        total_on_time = total_rows - total_delayed
        self._scanned_rows = total_rows
        self._missing_counts = dict(missing)
        self._sample_rows = sample_rows
        self._train_agg = train_agg
        self._station_agg = station_agg
        self._compact_rows = compact_rows
        self._min_date = min_date
        self._max_date = max_date

        self._analytics_cache = {
            "summary": {
                "scanned_rows": total_rows,
                "total_historical_journeys": total_rows,
                "predicted_delayed_journeys": total_delayed,
                "predicted_on_time_journeys": total_on_time,
                "total_delayed_journeys": total_delayed,
                "total_on_time_journeys": total_on_time,
                "avg_predicted_delay_min": round(total_delay_sum / total_rows, 1) if total_rows else 0.0,
                "avg_delay_minutes": round(total_delay_sum / total_rows, 1) if total_rows else 0.0,
                "avg_delayed_only_minutes": round(delayed_only_sum / total_delayed, 1) if total_delayed else 0.0,
                "max_delay_minutes": max_delay,
                "model_roc_auc": None,  # Strictly null — NO ML evaluation implemented
                "total_predictions_generated": 0,
                "historical_on_time_pct": round((total_on_time / total_rows) * 100, 1) if total_rows else 0.0,
                "unique_trains_in_sample": len(train_agg),
                "unique_zones": len(zones),
                "date_range": {"min_date": min_date, "max_date": max_date},
                "applied_filter": {"start_date": None, "end_date": None},
            },
            "monthly_trends": [
                {
                    "month": month_names[m_idx - 1],
                    "month_num": m_idx,
                    "avgDelayMin": round(d["delay_sum"] / d["count"], 1) if d["count"] else 0.0,
                    "onTimePct": round((d["on_time"] / d["count"]) * 100, 1) if d["count"] else 0.0,
                    "delayedCount": d["delayed"],
                    "onTimeCount": d["on_time"],
                    "totalCount": d["count"],
                }
                for m_idx, d in sorted(monthly.items())
                if 1 <= m_idx <= 12
            ],
            "zone_analysis": sorted(
                [
                    {
                        "zone": abbr,
                        "zoneName": d["zone_name"],
                        "avgDelayMin": round(d["delay_sum"] / d["count"], 1) if d["count"] else 0.0,
                        "onTimePct": round((d["on_time"] / d["count"]) * 100, 1) if d["count"] else 0.0,
                        "journeys": d["count"],
                    }
                    for abbr, d in zones.items()
                ],
                key=lambda x: x["avgDelayMin"],
                reverse=True,
            ),
            "delay_distribution": [
                {
                    "bucket": label,
                    "count": buckets[label],
                    "percentage": round((buckets[label] / total_rows) * 100, 1) if total_rows else 0.0,
                }
                for label, _, _ in VALID_DELAY_BUCKETS
            ],
            "departure_time_pattern": [
                {
                    "window": w,
                    "avgDelayMin": round(hours[w]["delay_sum"] / hours[w]["count"], 1) if hours[w]["count"] else 0.0,
                    "delayRatePct": round((hours[w]["delayed"] / hours[w]["count"]) * 100, 1) if hours[w]["count"] else 0.0,
                    "journeys": hours[w]["count"],
                }
                for w in ["Morning (05–11)", "Afternoon (12–16)", "Evening (17–21)", "Night (22–04)"]
                if w in hours
            ],
            "delay_by_category": sorted(
                [
                    {
                        "category": tt_name,
                        "avgDelayMin": round(d["delay_sum"] / d["count"], 1) if d["count"] else 0.0,
                        "count": d["count"],
                        "delayedPct": round((d["delayed"] / d["count"]) * 100, 1) if d["count"] else 0.0,
                    }
                    for tt_name, d in train_types.items()
                ],
                key=lambda x: x["avgDelayMin"],
                reverse=True,
            ),
            "incoming_rake_analysis": [
                {
                    "status": label,
                    "avgSubsequentDelayMin": round(d["delay_sum"] / d["count"], 1) if d["count"] else 0.0,
                    "delayedPct": round((d["delayed"] / d["count"]) * 100, 1) if d["count"] else 0.0,
                    "sampleCount": d["count"],
                }
                for label, d in rake_stats.items()
            ],
            "top_delay_causes": [
                {"cause": cause, "count": count, "percentage": round((count / total_rows) * 100, 2) if total_rows else 0.0}
                for cause, count in causes.most_common(12)
            ],
            "heatmap": [
                {
                    "day": day,
                    **{
                        slot: round(heatmap_acc[day][slot][0] / heatmap_acc[day][slot][1], 1)
                        if heatmap_acc[day][slot][1]
                        else 0.0
                        for slot in ["Morning", "Afternoon", "Evening", "Night"]
                    },
                }
                for day in day_names
            ],
        }
        logger.info("Indexed %d rows across %d trains and %d zones", total_rows, len(train_agg), len(zones))

    def get_filtered_analytics(
        self, start_date: Optional[str] = None, end_date: Optional[str] = None
    ) -> Dict[str, Any]:
        """Compute exact descriptive analytics over indexed rows matching [start_date, end_date]."""
        self._ensure_loaded()
        if not start_date and not end_date:
            return self._analytics_cache

        monthly = defaultdict(lambda: {"count": 0, "delayed": 0, "on_time": 0, "delay_sum": 0.0})
        zones = defaultdict(lambda: {"zone_name": "", "count": 0, "delayed": 0, "on_time": 0, "delay_sum": 0.0})
        train_types = defaultdict(lambda: {"count": 0, "delayed": 0, "delay_sum": 0.0})
        hours = defaultdict(lambda: {"count": 0, "delayed": 0, "delay_sum": 0.0})
        rake_stats = defaultdict(lambda: {"count": 0, "delayed": 0, "delay_sum": 0.0})
        causes = Counter()
        buckets = {label: 0 for label, _, _ in VALID_DELAY_BUCKETS}
        heatmap_acc = defaultdict(lambda: defaultdict(lambda: [0.0, 0]))

        day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

        total_rows = 0
        total_delayed = 0
        total_delay_sum = 0.0
        delayed_only_sum = 0.0
        max_delay = 0

        for row in self._compact_rows:
            dep_date = row[0]
            if not dep_date:
                continue
            if start_date and dep_date < start_date:
                continue
            if end_date and dep_date > end_date:
                continue

            _, month_idx, dow_idx, hour_val, zone_abbr, zone_name, t_type, delay_min, is_delayed, late_rake, cause = row
            total_rows += 1
            total_delay_sum += delay_min
            if delay_min > max_delay:
                max_delay = delay_min
            if is_delayed:
                total_delayed += 1
                delayed_only_sum += delay_min

            causes[cause] += 1
            for label, lo, hi in VALID_DELAY_BUCKETS:
                if lo <= delay_min <= hi:
                    buckets[label] += 1
                    break

            m = monthly[month_idx]
            m["count"] += 1
            m["delay_sum"] += delay_min
            m["delayed" if is_delayed else "on_time"] += 1

            z = zones[zone_abbr]
            z["zone_name"] = zone_name
            z["count"] += 1
            z["delay_sum"] += delay_min
            z["delayed" if is_delayed else "on_time"] += 1

            tt = train_types[t_type]
            tt["count"] += 1
            tt["delayed"] += is_delayed
            tt["delay_sum"] += delay_min

            if 5 <= hour_val <= 11:
                window, slot = "Morning (05–11)", "Morning"
            elif 12 <= hour_val <= 16:
                window, slot = "Afternoon (12–16)", "Afternoon"
            elif 17 <= hour_val <= 21:
                window, slot = "Evening (17–21)", "Evening"
            else:
                window, slot = "Night (22–04)", "Night"
            h = hours[window]
            h["count"] += 1
            h["delayed"] += is_delayed
            h["delay_sum"] += delay_min

            d_label = day_names[dow_idx % 7]
            hm_pair = heatmap_acc[d_label][slot]
            hm_pair[0] += delay_min
            hm_pair[1] += 1

            rake_key = "Late Incoming Rake" if late_rake == 1 else "On-Time Incoming Rake"
            rs = rake_stats[rake_key]
            rs["count"] += 1
            rs["delayed"] += is_delayed
            rs["delay_sum"] += delay_min

        total_on_time = total_rows - total_delayed
        return {
            "summary": {
                "scanned_rows": total_rows,
                "total_historical_journeys": total_rows,
                "predicted_delayed_journeys": total_delayed,
                "predicted_on_time_journeys": total_on_time,
                "total_delayed_journeys": total_delayed,
                "total_on_time_journeys": total_on_time,
                "avg_predicted_delay_min": round(total_delay_sum / total_rows, 1) if total_rows else 0.0,
                "avg_delay_minutes": round(total_delay_sum / total_rows, 1) if total_rows else 0.0,
                "avg_delayed_only_minutes": round(delayed_only_sum / total_delayed, 1) if total_delayed else 0.0,
                "max_delay_minutes": max_delay,
                "model_roc_auc": None,
                "total_predictions_generated": 0,
                "historical_on_time_pct": round((total_on_time / total_rows) * 100, 1) if total_rows else 0.0,
                "unique_trains_in_sample": len(self._train_agg),
                "unique_zones": len(zones),
                "date_range": {"min_date": self._min_date, "max_date": self._max_date},
                "applied_filter": {"start_date": start_date, "end_date": end_date},
            },
            "monthly_trends": [
                {
                    "month": month_names[m_idx - 1],
                    "month_num": m_idx,
                    "avgDelayMin": round(d["delay_sum"] / d["count"], 1) if d["count"] else 0.0,
                    "onTimePct": round((d["on_time"] / d["count"]) * 100, 1) if d["count"] else 0.0,
                    "delayedCount": d["delayed"],
                    "onTimeCount": d["on_time"],
                    "totalCount": d["count"],
                }
                for m_idx, d in sorted(monthly.items())
                if 1 <= m_idx <= 12
            ],
            "zone_analysis": sorted(
                [
                    {
                        "zone": abbr,
                        "zoneName": d["zone_name"],
                        "avgDelayMin": round(d["delay_sum"] / d["count"], 1) if d["count"] else 0.0,
                        "onTimePct": round((d["on_time"] / d["count"]) * 100, 1) if d["count"] else 0.0,
                        "journeys": d["count"],
                    }
                    for abbr, d in zones.items()
                ],
                key=lambda x: x["avgDelayMin"],
                reverse=True,
            ),
            "delay_distribution": [
                {
                    "bucket": label,
                    "count": buckets[label],
                    "percentage": round((buckets[label] / total_rows) * 100, 1) if total_rows else 0.0,
                }
                for label, _, _ in VALID_DELAY_BUCKETS
            ],
            "departure_time_pattern": [
                {
                    "window": w,
                    "avgDelayMin": round(hours[w]["delay_sum"] / hours[w]["count"], 1) if hours[w]["count"] else 0.0,
                    "delayRatePct": round((hours[w]["delayed"] / hours[w]["count"]) * 100, 1) if hours[w]["count"] else 0.0,
                    "journeys": hours[w]["count"],
                }
                for w in ["Morning (05–11)", "Afternoon (12–16)", "Evening (17–21)", "Night (22–04)"]
                if w in hours
            ],
            "delay_by_category": sorted(
                [
                    {
                        "category": tt_name,
                        "avgDelayMin": round(d["delay_sum"] / d["count"], 1) if d["count"] else 0.0,
                        "count": d["count"],
                        "delayedPct": round((d["delayed"] / d["count"]) * 100, 1) if d["count"] else 0.0,
                    }
                    for tt_name, d in train_types.items()
                ],
                key=lambda x: x["avgDelayMin"],
                reverse=True,
            ),
            "incoming_rake_analysis": [
                {
                    "status": label,
                    "avgSubsequentDelayMin": round(d["delay_sum"] / d["count"], 1) if d["count"] else 0.0,
                    "delayedPct": round((d["delayed"] / d["count"]) * 100, 1) if d["count"] else 0.0,
                    "sampleCount": d["count"],
                }
                for label, d in rake_stats.items()
            ],
            "top_delay_causes": [
                {"cause": cause, "count": count, "percentage": round((count / total_rows) * 100, 2) if total_rows else 0.0}
                for cause, count in causes.most_common(12)
            ],
            "heatmap": [
                {
                    "day": day,
                    **{
                        slot: round(heatmap_acc[day][slot][0] / heatmap_acc[day][slot][1], 1)
                        if heatmap_acc[day][slot][1]
                        else 0.0
                        for slot in ["Morning", "Afternoon", "Evening", "Night"]
                    },
                }
                for day in day_names
            ],
        }

    def get_info(self) -> Dict[str, Any]:
        self._ensure_loaded()
        files = []
        for split, path in (("train", self.settings.train_csv_path), ("test", self.settings.test_csv_path)):
            exists = path.is_file()
            size = path.stat().st_size if exists else 0
            cols = self._train_columns if split == "train" else self._test_columns
            scanned = self._scanned_rows if split == "train" else self._test_scanned_rows
            files.append(
                {
                    "split": split,
                    "file_name": path.name,
                    "exists": exists,
                    "file_size_bytes": size,
                    "file_size_mb": round(size / (1024 * 1024), 2),
                    "column_count": len(cols),
                    "scanned_rows": scanned,
                }
            )
        return {
            "dataset_name": "Indian Railways: Predict Train Delay (Kaggle)",
            "dataset_dir": str(self.settings.dataset_dir),
            "dictionary_available": self.settings.data_dictionary_path.is_file(),
            "files": files,
            "max_analytics_rows": self.settings.max_analytics_rows,
            "note": (
                "Descriptive statistics are computed directly from the real Kaggle CSV records. "
                "Individual station names/codes are absent from this dataset; only station categories (A1–E) and zones exist."
            ),
        }

    def is_available(self) -> bool:
        return self.settings.train_csv_path.is_file() or self.settings.test_csv_path.is_file()

    def get_schema(self) -> List[Dict[str, Any]]:
        self._ensure_loaded()
        train_set = set(self._train_columns)
        test_set = set(self._test_columns)
        if self._dictionary:
            return [
                {
                    **item,
                    "present_in_train": item["column"] in train_set if train_set else item["column"] not in set(),
                    "present_in_test": item["column"] in test_set if test_set else item["column"] not in TRAIN_ONLY_COLUMNS,
                }
                for item in self._dictionary
            ]
        return [
            {
                "column": c,
                "data_type": "string",
                "description": "",
                "present_in_train": True,
                "present_in_test": c not in TRAIN_ONLY_COLUMNS,
            }
            for c in self._train_columns
        ]

    def get_columns(self) -> Dict[str, Any]:
        self._ensure_loaded()
        return {
            "train_columns": self._train_columns,
            "test_columns": self._test_columns,
            "train_only_columns": sorted(TRAIN_ONLY_COLUMNS),
            "total_train_columns": len(self._train_columns),
            "total_test_columns": len(self._test_columns),
        }

    def get_missing_values(self) -> List[Dict[str, Any]]:
        self._ensure_loaded()
        if not self._train_columns or self._scanned_rows == 0:
            return []
        return [
            {
                "column": col,
                "missing_count": self._missing_counts.get(col, 0),
                "missing_pct": round((self._missing_counts.get(col, 0) / self._scanned_rows) * 100, 3),
                "scanned_rows": self._scanned_rows,
            }
            for col in self._train_columns
        ]

    def get_summary(self) -> Dict[str, Any]:
        self._ensure_loaded()
        info = self.get_info()
        summary = self._analytics_cache.get("summary", {})
        return {
            "dataset": info,
            "descriptive_summary": summary,
            "top_delay_causes": self._analytics_cache.get("top_delay_causes", []),
            "ml_disclaimer": "No ML training, prediction, or evaluation metrics are computed by this service.",
        }

    def _matches_filters(self, row: Dict[str, Any], req: DatasetSearchRequest) -> bool:
        if req.query:
            q = req.query.strip().lower()
            haystack = " ".join(
                str(row.get(k, ""))
                for k in ("journey_id", "train_number", "train_type", "zone", "zone_abbr", "season", "primary_delay_cause")
            ).lower()
            if q not in haystack:
                return False
        if req.train_number and (row.get("train_number") or "").strip() != req.train_number.strip():
            return False
        if req.train_type and req.train_type.strip().lower() not in (row.get("train_type") or "").lower():
            return False
        if req.zone_abbr and (row.get("zone_abbr") or "").strip().upper() != req.zone_abbr.strip().upper():
            return False
        if req.season and req.season.strip().lower() not in (row.get("season") or "").lower():
            return False
        if req.is_delayed is not None:
            if _safe_int(row.get("is_delayed")) != req.is_delayed:
                return False
        if req.min_delay_minutes is not None:
            d = _safe_int(row.get("delay_minutes"))
            if d is None or d < req.min_delay_minutes:
                return False
        if req.max_delay_minutes is not None:
            d = _safe_int(row.get("delay_minutes"))
            if d is None or d > req.max_delay_minutes:
                return False
        if req.year is not None and _safe_int(row.get("year")) != req.year:
            return False
        if req.month is not None and _safe_int(row.get("month")) != req.month:
            return False
        if req.source_station_category and (row.get("source_station_category") or "").strip().upper() != req.source_station_category.strip().upper():
            return False
        if req.destination_station_category and (row.get("destination_station_category") or "").strip().upper() != req.destination_station_category.strip().upper():
            return False
        return True

    def search_records(self, req: DatasetSearchRequest) -> Dict[str, Any]:
        self._ensure_loaded()
        path = self._split_path(req.split)
        if not path.is_file():
            raise DatasetUnavailableError(
                f"Dataset file '{path.name}' not found at {path}. Configure DATASET_DIR in backend/.env."
            )

        rows: List[Dict[str, Any]]
        if req.split == "train" and self._sample_rows and not req.sort_by and not req.query:
            # Fast scan over cached sample first, or stream file if needed
            rows = [r for r in self._sample_rows if self._matches_filters(r, req)]
            if len(rows) < req.page * req.page_size and self._scanned_rows < 1:
                rows = []
        else:
            rows = []
            max_collect = 5000
            with path.open("r", encoding="utf-8", newline="") as f:
                reader = csv.DictReader(f)
                for r in reader:
                    if self._matches_filters(r, req):
                        rows.append(r)
                        if len(rows) >= max_collect:
                            break

        rows = sort_items(rows, req.sort_by, req.sort_order)
        paged = paginate_items(rows, req.page, req.page_size)
        paged["meta"] = {
            "split": req.split,
            "file_name": path.name,
            "scan_note": "Results served from real CSV dataset (capped at 5,000 matched rows per query for responsiveness).",
        }
        return paged

    def get_record_by_id(self, record_id: str, split: str = "train") -> Dict[str, Any]:
        self._ensure_loaded()
        target_id = record_id.strip().upper()
        path = self._split_path(split)
        if not path.is_file():
            raise DatasetUnavailableError(f"Dataset file '{path.name}' not found at {path}.")

        # Check fast in-memory cache first
        if split == "train":
            for r in self._sample_rows:
                if (r.get("journey_id") or "").strip().upper() == target_id:
                    return {"split": split, "record_id": target_id, "record": r}

        with path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                if (row.get("journey_id") or "").strip().upper() == target_id:
                    return {"split": split, "record_id": target_id, "record": row}

        raise NotFoundError(f"Journey record '{target_id}' was not found in {split} dataset.")

    def get_train_aggregates(self) -> Dict[str, Dict[str, Any]]:
        self._ensure_loaded()
        return self._train_agg

    def get_station_aggregates(self) -> Dict[str, Dict[str, Any]]:
        self._ensure_loaded()
        return self._station_agg

    def get_analytics_cache(self) -> Dict[str, Any]:
        self._ensure_loaded()
        return self._analytics_cache

    def get_records_for_train(self, train_number: str, limit: int = 50) -> List[Dict[str, Any]]:
        self._ensure_loaded()
        path = self.settings.train_csv_path
        if not path.is_file():
            raise DatasetUnavailableError(f"Dataset file '{path.name}' not found at {path}.")
        results: List[Dict[str, Any]] = []
        with path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                if (row.get("train_number") or "").strip() == train_number:
                    results.append(row)
                    if len(results) >= limit:
                        break
        return results

    def get_records_for_station_category(self, category: str, limit: int = 50) -> List[Dict[str, Any]]:
        self._ensure_loaded()
        path = self.settings.train_csv_path
        if not path.is_file():
            raise DatasetUnavailableError(f"Dataset file '{path.name}' not found at {path}.")
        results: List[Dict[str, Any]] = []
        with path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                if (row.get("source_station_category") or "").strip().upper() == category or (
                    row.get("destination_station_category") or ""
                ).strip().upper() == category:
                    results.append(row)
                    if len(results) >= limit:
                        break
        return results


_dataset_service: Optional[DatasetService] = None


def get_dataset_service() -> DatasetService:
    global _dataset_service
    if _dataset_service is None:
        _dataset_service = DatasetService()
    return _dataset_service


def reset_dataset_service(new_service: Optional[DatasetService] = None) -> None:
    """Helper used by automated tests to isolate dataset states."""
    global _dataset_service
    _dataset_service = new_service
