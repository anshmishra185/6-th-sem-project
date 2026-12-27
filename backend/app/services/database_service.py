from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.core.logging import logger
from app.database.models import ApiActivityLog, DatasetMetadata, PredictionRequestLog


class DatabaseService:
    """Safe database persistence utilities (never crashes request flow on transient DB failure)."""

    @staticmethod
    def log_api_activity(
        db: Session,
        method: str,
        path: str,
        status_code: int,
        duration_ms: int,
        client_ip: Optional[str] = None,
    ) -> None:
        try:
            entry = ApiActivityLog(
                method=method,
                path=path[:255],
                status_code=status_code,
                duration_ms=duration_ms,
                client_ip=client_ip,
            )
            db.add(entry)
            db.commit()
        except Exception as exc:
            db.rollback()
            logger.debug("Skipped API activity DB log: %s", exc)

    @staticmethod
    def log_prediction_placeholder_request(
        db: Session,
        endpoint: str,
        payload: Dict[str, Any],
        message: str,
    ) -> bool:
        try:
            entry = PredictionRequestLog(
                endpoint=endpoint,
                train_number=str(payload.get("train_number")) if payload.get("train_number") else None,
                request_payload=payload,
                service_status="not_configured",
                message=message,
            )
            db.add(entry)
            db.commit()
            return True
        except Exception as exc:
            db.rollback()
            logger.warning("Could not persist prediction request log: %s", exc)
            return False

    @staticmethod
    def sync_dataset_metadata(db: Session, info: Dict[str, Any]) -> None:
        try:
            for f in info.get("files", []):
                name = f"indian_railways_{f['split']}"
                row = db.query(DatasetMetadata).filter_by(dataset_name=name).first()
                if row is None:
                    row = DatasetMetadata(
                        dataset_name=name,
                        file_name=f["file_name"],
                        file_path=f"{info['dataset_dir']}\\{f['file_name']}",
                    )
                    db.add(row)
                row.file_size_bytes = f["file_size_bytes"]
                row.column_count = f["column_count"]
                row.scanned_rows = f["scanned_rows"]
                row.status = "available" if f["exists"] else "missing"
                row.last_indexed_at = datetime.now(timezone.utc)
            db.commit()
        except Exception as exc:
            db.rollback()
            logger.debug("Skipped dataset metadata DB sync: %s", exc)
