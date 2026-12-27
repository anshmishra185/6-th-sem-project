from __future__ import annotations

import math
from typing import Any, Dict, List, Sequence, TypeVar

T = TypeVar("T")


def paginate_items(
    items: Sequence[T],
    page: int = 1,
    page_size: int = 20,
) -> Dict[str, Any]:
    total = len(items)
    safe_page_size = max(1, min(page_size, 200))
    total_pages = max(1, math.ceil(total / safe_page_size)) if total > 0 else 1
    safe_page = max(1, min(page, total_pages))
    start = (safe_page - 1) * safe_page_size
    end = start + safe_page_size
    return {
        "items": list(items[start:end]),
        "total": total,
        "page": safe_page,
        "page_size": safe_page_size,
        "total_pages": total_pages,
        "has_next": safe_page < total_pages,
        "has_prev": safe_page > 1,
    }


def sort_items(
    items: List[Dict[str, Any]],
    sort_by: str | None,
    sort_order: str = "asc",
) -> List[Dict[str, Any]]:
    if not sort_by:
        return items
    reverse = sort_order.lower() == "desc"

    def _key(row: Dict[str, Any]) -> Any:
        val = row.get(sort_by)
        if val is None or val == "":
            return (1, "")
        try:
            return (0, float(val))
        except (TypeError, ValueError):
            return (0, str(val).lower())

    return sorted(items, key=_key, reverse=reverse)
