from __future__ import annotations

import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import logger
from app.database.connection import SessionLocal, init_db
from app.services.database_service import DatabaseService
from app.services.dataset_service import get_dataset_service


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    logger.info("Starting %s v%s (%s)", settings.app_name, settings.app_version, settings.environment)
    try:
        init_db()
        logger.info("Database schema ensured (%s)", "postgresql" if settings.is_postgres else "sqlite")
    except Exception as exc:
        logger.warning("Database initialization skipped (will retry per request): %s", exc)

    try:
        info = get_dataset_service().get_info()
        db = SessionLocal()
        try:
            DatabaseService.sync_dataset_metadata(db, info)
            from app.ml.multi_model_service import MultiModelService
            from app.ml.regression.service import RegressionService
            from app.services.live_railway.service import LiveRailwayService

            MultiModelService().sync_registry_to_db(db)
            RegressionService().sync_registry_to_db(db)
            live_status = LiveRailwayService().get_providers_status(db)
            if live_status["railway_status"] == "NOT_CONFIGURED":
                logger.warning(
                    "Live Railway provider is NOT_CONFIGURED (missing: %s). "
                    "Open-Meteo weather remains %s. See RAILWAY_PROVIDER_CONFIGURATION_REPORT.md.",
                    ", ".join(live_status.get("railway_missing_env_vars", [])),
                    live_status["weather_status"],
                )
            else:
                logger.info(
                    "Live Railway provider initialized: status=%s weather=%s",
                    live_status["railway_status"],
                    live_status["weather_status"],
                )
        finally:
            db.close()
    except Exception as exc:
        logger.warning("Startup dataset/model metadata sync warning: %s", exc)

    yield
    logger.info("Shutting down %s", settings.app_name)


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "RailAI 2.0 Backend REST API — Dataset management, historical descriptive analytics, "
            "PostgreSQL/SQLAlchemy database integration, and clean ML service interface placeholders. "
            "**No ML training, inference, SHAP, or evaluation is performed in this phase.**"
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    @app.middleware("http")
    async def activity_logging_middleware(request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = int((time.perf_counter() - start) * 1000)
        if request.url.path.startswith(settings.api_prefix) and request.url.path != f"{settings.api_prefix}/health":
            db = SessionLocal()
            try:
                DatabaseService.log_api_activity(
                    db=db,
                    method=request.method,
                    path=request.url.path,
                    status_code=response.status_code,
                    duration_ms=duration_ms,
                    client_ip=request.client.host if request.client else None,
                )
            finally:
                db.close()
        return response

    app.include_router(api_router, prefix=settings.api_prefix)

    @app.get("/", tags=["Root"])
    async def root():
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "docs": "/docs",
            "health": f"{settings.api_prefix}/health",
            "ml_configured": False,
        }

    return app


app = create_app()
