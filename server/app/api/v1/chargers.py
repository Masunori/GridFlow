from datetime import date, datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.models import EVChargingPoint
from app.models.chargers import ChargerResponse, ChargingStationStatusResponse, TimeEstimationResponse
from app.services.charger_service import ChargerService

router = APIRouter()

class ChargerStatusWithStationResponse(BaseModel):
    charger: ChargerResponse
    status: ChargingStationStatusResponse

class RecommendedChargerResponse(BaseModel):
    charger: ChargerResponse
    status: ChargingStationStatusResponse
    estimated_time: TimeEstimationResponse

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

        estimated_time = ChargerService.estimate_total_time(
            user_longitude=user_longitude,
            user_latitude=user_latitude,
            charger_longitude=charger.longitude,
            charger_latitude=charger.latitude,
            load_level=status.load_level,
            power_output_kw=charger.power_output_kw,
            battery_capacity_kwh=60.0,  # Assuming a default battery capacity of 60 kWh for the user's vehicle
        )

        recommended_chargers.append(
            RecommendedChargerResponse(charger=charger, estimated_time=estimated_time, status=status)
        )

    recommended_chargers.sort(key=lambda x: x.estimated_time.total_time_minutes)
    return recommended_chargers