from datetime import date, datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.models import EVChargingPoint
from app.models.chargers import ChargerResponse, ChargingStationStatusResponse, TimeAndCostEstimationResponse
from app.services.charger_service import ChargerService

router = APIRouter()

class ChargerStatusWithStationResponse(BaseModel):
    charger: ChargerResponse
    status: ChargingStationStatusResponse

class ChargerStatusOverTimeWithStationResponse(BaseModel):
    charger: ChargerResponse
    status_over_time: List[ChargingStationStatusResponse]

class RecommendedChargerResponse(BaseModel):
    charger: ChargerResponse
    status: ChargingStationStatusResponse
    estimated_time: TimeAndCostEstimationResponse

@router.get("/all", response_model=List[ChargerResponse])
def get_all_chargers(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    chargers = db.query(EVChargingPoint).offset(skip).limit(limit).all()
    return chargers

@router.get("/id/{ev_cp_id}", response_model=ChargerResponse)
def get_charger_by_ev_cp_id(ev_cp_id: str, db: Session = Depends(get_db)):
    charger = db.query(EVChargingPoint).filter(EVChargingPoint.ev_cp_id == ev_cp_id).first()
    if not charger:
        raise HTTPException(status_code=404, detail="Charger not found")
    return charger


@router.get("/id/{ev_cp_id}/status", response_model=ChargingStationStatusResponse)
def get_charger_status(
    ev_cp_id: str,
    current_time: datetime | None = None,
    db: Session = Depends(get_db),
):
    charger = db.query(EVChargingPoint).filter(EVChargingPoint.ev_cp_id == ev_cp_id).first()
    if not charger:
        raise HTTPException(status_code=404, detail="Charger not found")

    if charger.longitude is None or charger.latitude is None:
        raise HTTPException(status_code=400, detail="Charger location is unavailable")

    return ChargerService.generate_charging_station_status(
        current_time=current_time or datetime.now(),
        longitude=charger.longitude,
        latitude=charger.latitude,
    )


@router.get("/status-by-coordinates", response_model=ChargingStationStatusResponse)
def get_charger_status_by_coordinates(
    longitude: float,
    latitude: float,
    current_time: datetime | None = None,
):
    return ChargerService.generate_charging_station_status(
        current_time=current_time or datetime.now(),
        longitude=longitude,
        latitude=latitude,
    )


@router.get("/statuses-in-bbox", response_model=List[ChargerStatusWithStationResponse])
def get_charger_statuses_in_bounding_box(
    min_longitude: float,
    min_latitude: float,
    max_longitude: float,
    max_latitude: float,
    current_time: datetime | None = None,
    db: Session = Depends(get_db),
):
    print(f"Fetching chargers in bounding box: [{min_longitude}, {min_latitude}] to [{max_longitude}, {max_latitude}]")
    chargers = (
        db.query(EVChargingPoint)
        .filter(EVChargingPoint.longitude.isnot(None))
        .filter(EVChargingPoint.latitude.isnot(None))
        .filter(EVChargingPoint.longitude >= min_longitude)
        .filter(EVChargingPoint.longitude <= max_longitude)
        .filter(EVChargingPoint.latitude >= min_latitude)
        .filter(EVChargingPoint.latitude <= max_latitude)
        .all()
    )

    effective_time = current_time or datetime.now()

    return [
        ChargerStatusWithStationResponse(
            charger=charger,
            status=ChargerService.generate_charging_station_status(
                current_time=effective_time,
                longitude=charger.longitude,
                latitude=charger.latitude,
                estimated_total_outlets=charger.num_charging_outlets,
            ),
        )
        for charger in chargers
    ]

@router.get("/statuses-over-time-in-bbox", response_model=List[ChargerStatusOverTimeWithStationResponse])
def get_charger_statuses_over_time_in_bounding_box(
    min_longitude: float,
    min_latitude: float,
    max_longitude: float,
    max_latitude: float,
    current_time: datetime | None = None,
    time_range_hours: int = 24,
    time_step_minutes: int = 1,
    db: Session = Depends(get_db),
):
    print(f"Fetching chargers in bounding box: [{min_longitude}, {min_latitude}] to [{max_longitude}, {max_latitude}]")
    chargers = (
        db.query(EVChargingPoint)
        .filter(EVChargingPoint.longitude.isnot(None))
        .filter(EVChargingPoint.latitude.isnot(None))
        .filter(EVChargingPoint.longitude >= min_longitude)
        .filter(EVChargingPoint.longitude <= max_longitude)
        .filter(EVChargingPoint.latitude >= min_latitude)
        .filter(EVChargingPoint.latitude <= max_latitude)
        .all()
    )

    effective_time = current_time or datetime.now()
    start_time = effective_time - timedelta(hours=time_range_hours)

    time_points = [start_time + timedelta(minutes=i) for i in range(0, time_range_hours * 60 + 1, time_step_minutes)]

    if time_points[-1] != effective_time:
        time_points.append(effective_time)

    results: List[ChargerStatusOverTimeWithStationResponse] = []
    for charger in chargers:
        status_over_time = []
        for time_point in time_points:
            status = ChargerService.generate_charging_station_status(
                current_time=time_point,
                longitude=charger.longitude,
                latitude=charger.latitude,
                estimated_total_outlets=charger.num_charging_outlets,
            )
            status_over_time.append(status)

        results.append(
            ChargerStatusOverTimeWithStationResponse(
                charger=charger,
                status_over_time=status_over_time
            )
        )

    return results

@router.get("/recommended", response_model=List[RecommendedChargerResponse])
def get_recommended_chargers(
    user_longitude: float,
    user_latitude: float,
    current_time: datetime | None = None,
    db: Session = Depends(get_db),
):
    chargers = (
        db.query(EVChargingPoint)
        .filter(EVChargingPoint.longitude.isnot(None))
        .filter(EVChargingPoint.latitude.isnot(None))
        .all()
    )

    effective_time = current_time or datetime.now()

    recommended_chargers: List[RecommendedChargerResponse] = []
    for charger in chargers:
        status = ChargerService.generate_charging_station_status(
            current_time=effective_time,
            longitude=charger.longitude,
            latitude=charger.latitude,
            estimated_total_outlets=charger.num_charging_outlets,
        )

        if status.status == "offline":
            continue  # Skip offline chargers

        estimated_time = ChargerService.estimate_time_and_cost(
            user_longitude=user_longitude,
            user_latitude=user_latitude,
            charger_longitude=charger.longitude,
            charger_latitude=charger.latitude,
            load_level=status.load_level,
            power_output_kw=float(charger.charging_speed),
            battery_capacity_kwh=60.0,  # Assuming a default battery capacity of 60 kWh for the user's vehicle
            current_time=effective_time
        )

        recommended_chargers.append(
            RecommendedChargerResponse(charger=charger, estimated_time=estimated_time, status=status)
        )

    recommended_chargers.sort(key=lambda x: x.estimated_time.score, reverse=True)  # Sort by score in descending order
    print(f"Returned {len(recommended_chargers)} recommended chargers for user at ({user_longitude}, {user_latitude})")
    return recommended_chargers