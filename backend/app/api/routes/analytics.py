from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Query

from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Historical Analytics"])


@router.get("", summary="Combined descriptive analytics payload (frontend compatible)")
async def analytics_combined(
    start_date: Optional[str] = Query(None, description="Optional start date filter (DD-MM-YYYY or YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="Optional end date filter (DD-MM-YYYY or YYYY-MM-DD)"),
):
    return AnalyticsService().combined_dashboard_payload(start_date=start_date, end_date=end_date)


@router.get("/overview", summary="Descriptive historical delay overview")
async def analytics_overview(
    start_date: Optional[str] = Query(None, description="Optional start date filter (DD-MM-YYYY or YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="Optional end date filter (DD-MM-YYYY or YYYY-MM-DD)"),
):
    return AnalyticsService().overview(start_date=start_date, end_date=end_date)


@router.get("/monthly", summary="Monthly historical delay trends")
async def analytics_monthly():
    return AnalyticsService().monthly()


@router.get("/delay-distribution", summary="Delay duration bucket distribution and top causes")
async def analytics_delay_distribution():
    return AnalyticsService().delay_distribution()


@router.get("/train-performance", summary="Descriptive performance grouped by train type & zone")
async def analytics_train_performance():
    return AnalyticsService().train_performance()


@router.get("/station-performance", summary="Descriptive performance grouped by station category (A1–E)")
async def analytics_station_performance():
    return AnalyticsService().station_performance()


@router.get("/time-patterns", summary="Departure-hour patterns, weekday heatmap & incoming-rake counts")
async def analytics_time_patterns():
    return AnalyticsService().time_patterns()
