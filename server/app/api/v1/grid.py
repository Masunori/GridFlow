# routes/grid_routes.py
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import List
import logging

from app.models.grid import GridCapacityAggregateResponse, GridCapacityWithHistoryResponse, GridStatusWithTimestamp, GridInfo
from app.services.grid_capacity_service import GridCapacityService
from app.core.database import get_db
from app.core.models import EVChargingPoint
from app.services.area_profile import classify_area

logger = logging.getLogger(__name__)
router = APIRouter()

@router.get("/capacity-in-bbox", response_model=GridCapacityAggregateResponse)
def get_grid_capacity_in_bounding_box(
    min_longitude: float = Query(..., description="Minimum longitude"),
    min_latitude: float = Query(..., description="Minimum latitude"),
    max_longitude: float = Query(..., description="Maximum longitude"),
    max_latitude: float = Query(..., description="Maximum latitude"),
    current_time: datetime | None = None,
    db: Session = Depends(get_db),
):
    """
    Get grid capacity data aggregated by postal code within a bounding box.

    This is a stub endpoint that generates realistic grid capacity data
    based on the chargers found in the area. It aggregates by postal code
    and provides:
    - Total charging power per postal code
    - Contracted capacity (stub)
    - Current load (stub based on time and location)
    - Available capacity
    - Utilization metrics
    - Overall grid health assessment
    """
    logger.info(
        f"Fetching grid capacity for bounding box: "
        f"[{min_longitude}, {min_latitude}] to [{max_longitude}, {max_latitude}]"
    )

    # Query chargers in the bounding box
    chargers = (
        db.query(EVChargingPoint)
        .filter(EVChargingPoint.longitude.isnot(None))
        .filter(EVChargingPoint.latitude.isnot(None))
        .filter(EVChargingPoint.postal_code.isnot(None))
        .filter(EVChargingPoint.longitude >= min_longitude)
        .filter(EVChargingPoint.longitude <= max_longitude)
        .filter(EVChargingPoint.latitude >= min_latitude)
        .filter(EVChargingPoint.latitude <= max_latitude)
        .all()
    )

    effective_time = current_time or datetime.now()

    logger.info(f"Found {len(chargers)} chargers in bounding box")

    # Generate grid capacity data
    return GridCapacityService.generate_grid_capacity_data(
        chargers=chargers,
        current_time=effective_time,
        min_longitude=min_longitude,
        min_latitude=min_latitude,
        max_longitude=max_longitude,
        max_latitude=max_latitude,
    )

@router.get("/capacity-with-history", response_model=GridCapacityWithHistoryResponse)
def get_grid_capacity_with_history(
    postal_code: str = Query(..., description="Postal code to fetch grid capacity data for"),
    time_range_hours: int = Query(24, description="Number of hours of historical data to retrieve"),
    time_interval_minutes: int = Query(60, description="Interval in minutes for historical data points"),
    current_time: datetime | None = None,
    db: Session = Depends(get_db),
):
    """
    Get grid capacity data with historical information for each postal code
    within a bounding box.

    This endpoint provides:
    - Current grid capacity data for each postal code
    - Historical grid status data for each postal code over the last 24 hours
      (stub values generated based on time and location)
    """
    logger.info(
        f"Fetching grid capacity with history for postal code: {postal_code}"
    )

    # Query chargers in the bounding box
    chargers = (
        db.query(EVChargingPoint)
        .filter(EVChargingPoint.longitude.isnot(None))
        .filter(EVChargingPoint.latitude.isnot(None))
        .filter(EVChargingPoint.postal_code.isnot(None))
        .filter(EVChargingPoint.postal_code == postal_code)
        .all()
    )

    effective_time = current_time or datetime.now()

    logger.info(f"Found {len(chargers)} chargers in bounding box")

    effective_time = current_time or datetime.now()
    start_time = effective_time - timedelta(hours=time_range_hours)
    time_points = [start_time + timedelta(minutes=i) for i in range(0, time_range_hours * 60 + 1, time_interval_minutes)]

    history: List[GridStatusWithTimestamp] = []

    for time_point in time_points:
        # Generate grid status for each time point
        grid_status = GridCapacityService.generate_grid_status(
            chargers=chargers,
            current_time=time_point,
            postal_code=postal_code
        )
        history.append(grid_status)

    longitude = chargers[0].longitude if chargers else 0.0
    latitude = chargers[0].latitude if chargers else 0.0
    total_power_kw = sum(float(charger.charging_speed) for charger in chargers)

    grid_info = GridInfo(
        postal_code=postal_code,
        longitude=chargers[0].longitude if chargers else 0.0,
        latitude=chargers[0].latitude if chargers else 0.0,
        street_name=chargers[0].street_name if chargers else "",
        total_charging_power_kw=total_power_kw,
        charger_count=len(chargers),
        contracted_capacity_kw=GridCapacityService._calculate_contracted_capacity(longitude, latitude, postal_code, total_power_kw),
        peak_demand_time=classify_area(longitude, latitude).peak_demand_time
    )

    # Generate grid capacity data with history
    return GridCapacityWithHistoryResponse(
        grid_info=grid_info,
        history=history
    )