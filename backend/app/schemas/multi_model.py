from __future__ import annotations

from typing import Any, Dict, Literal, Optional

from pydantic import BaseModel, Field

ModelKey = Literal["catboost", "xgboost", "lightgbm", "best"]
SelectionCriterion = Literal["balanced", "roc_auc", "f1_score", "speed"]


class MultiModelPredictRequest(BaseModel):
    model: ModelKey = Field(default="best", description="catboost | xgboost | lightgbm | best")
    criterion: SelectionCriterion = Field(
        default="balanced",
        description="Selection criterion used when model='best'",
    )
    features: Optional[Dict[str, Any]] = None
    # Allow existing flat React PredictionForm fields cleanly
    departure_date: Optional[str] = None
    train_number: Optional[str] = None
    origin_station: Optional[str] = None
    destination_station: Optional[str] = None
    departure_hour: Optional[Any] = None
    distance_km: Optional[Any] = None
    scheduled_stops: Optional[Any] = None
    day_of_week: Optional[Any] = None
    month: Optional[Any] = None
    zone: Optional[str] = None
    incoming_rake_status: Optional[str] = None
    incoming_rake_delay_min: Optional[Any] = None
    season: Optional[str] = None

    def to_inference_payload(self) -> Dict[str, Any]:
        if isinstance(self.features, dict) and self.features:
            return {"features": self.features}
        raw = self.model_dump(exclude={"model", "criterion", "features"}, exclude_none=True)
        return raw
