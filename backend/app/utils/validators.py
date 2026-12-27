from __future__ import annotations

import re

from app.core.exceptions import AppException

VALID_STATION_CATEGORIES = {"A1", "A", "B", "C", "D", "E"}
_TRAIN_NUMBER_RE = re.compile(r"^\d{3,6}$")
_JOURNEY_ID_RE = re.compile(r"^IR\d{6,10}$", re.IGNORECASE)


def validate_train_number(train_id: str) -> str:
    cleaned = train_id.strip()
    if not _TRAIN_NUMBER_RE.match(cleaned):
        raise AppException(
            f"Invalid train_id '{train_id}'. Expected a numeric Indian Railways train number (3–6 digits).",
            status_code=400,
            error_code="INVALID_TRAIN_ID",
        )
    return cleaned


def validate_journey_id(record_id: str) -> str:
    cleaned = record_id.strip().upper()
    if not _JOURNEY_ID_RE.match(cleaned):
        raise AppException(
            f"Invalid record_id '{record_id}'. Expected format like IR01717809.",
            status_code=400,
            error_code="INVALID_RECORD_ID",
        )
    return cleaned


def validate_station_category(station_id: str) -> str:
    cleaned = station_id.strip().upper()
    if cleaned not in VALID_STATION_CATEGORIES:
        raise AppException(
            f"Invalid station category '{station_id}'. This dataset supports categories: A1, A, B, C, D, E.",
            status_code=400,
            error_code="INVALID_STATION_CATEGORY",
        )
    return cleaned


def validate_dataset_split(split: str) -> str:
    cleaned = split.strip().lower()
    if cleaned not in {"train", "test"}:
        raise AppException(
            "Invalid split parameter. Expected 'train' or 'test'.",
            status_code=400,
            error_code="INVALID_SPLIT",
        )
    return cleaned
