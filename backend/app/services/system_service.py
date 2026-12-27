from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict

from app.core.config import get_settings
from app.database.connection import check_db_connection
from app.services.dataset_service import get_dataset_service


class SystemService:
    """Reports honest backend, database, dataset, and ML placeholder status."""

    def health(self) -> Dict[str, Any]:
        settings = get_settings()
        db_ok, _ = check_db_connection()
        ds_ok = get_dataset_service().is_available()
        from app.ml.model_loader import get_model_loader

        clf_ready = get_model_loader().is_ready
        status = "ok" if db_ok and ds_ok else "degraded"
        return {
            "status": status,
            "version": settings.app_version,
            "environment": settings.environment,
            "database_connected": db_ok,
            "dataset_available": ds_ok,
            "ml_configured": clf_ready,
            "models_loaded": {
                "classification": clf_ready,
                "regression": False,
                "propagation": False,
            },
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    def status(self) -> Dict[str, Any]:
        db_ok, db_msg = check_db_connection()
        settings = get_settings()
        ds = get_dataset_service()
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "environment": settings.environment,
            "database": {
                "connected": db_ok,
                "dialect": "postgresql" if settings.is_postgres else "sqlite",
                "detail": db_msg,
            },
            "dataset": {
                "available": ds.is_available(),
                "directory": str(settings.dataset_dir),
            },
            "ml_services": {
                "classification": "not_configured",
                "regression": "not_configured",
                "explainability": "not_configured",
                "reliability": "not_configured",
                "propagation": "not_configured",
            },
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    def info(self) -> Dict[str, Any]:
        settings = get_settings()
        return {
            "name": settings.app_name,
            "version": settings.app_version,
            "api_prefix": settings.api_prefix,
            "scope": "Backend REST API, database integration, dataset access, and descriptive analytics only.",
            "ml_policy": "No ML training, inference, SHAP, calibration, or evaluation is performed in this backend phase.",
            "docs_url": "/docs",
            "redoc_url": "/redoc",
            "cors_origins": settings.cors_origins,
        }

    def dataset_status(self) -> Dict[str, Any]:
        return get_dataset_service().get_info()
