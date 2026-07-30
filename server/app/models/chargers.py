from pydantic import BaseModel
from datetime import date
from typing import Literal

class ChargerResponse(BaseModel):
    id: int
    ev_charger_registration_code: str
    operator: str | None
    num_charging_outlets: int | None
    ev_cp_id: str
    plug_type: str | None
    charging_speed: str | None
    postal_code: str
    street_name: str
    is_publicly_accessible: bool | None
    longitude: float
    latitude: float
    registration_date: date | None

    class Config:
        from_attributes = True  # SQLAlchemy -> Pydantic

class ChargingStationStatusResponse(BaseModel):
    status: Literal["available", "moderate_load", "high_load", "full", "offline"]
    load_level: int
    estimated_occupied_outlets: int
    estimated_total_outlets: int
    is_peak_period: bool
    reason: str

class TimeAndCostEstimationResponse(BaseModel):
    driving_time_minutes: int
    queue_time_minutes: int
    charging_time_minutes: int
    total_time_minutes: int
    score: float
    cost_per_kwh: float