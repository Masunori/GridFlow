from datetime import date, datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.models import EVChargingPoint
from app.services.charger_service import ChargingStationStatusResponse, ChargerService

router = APIRouter()

class ChargerResponse(BaseModel):
    id: int
    ev_charger_registration_code: str
    operator: str | None
    num_charging_outlets: int | None
    ev_cp_id: str
    plug_type: str | None
    charging_speed: str | None
    postal_code: str | None
    street_name: str | None
    is_publicly_accessible: bool | None
    longitude: float | None
    latitude: float | None
    registration_date: date | None

    class Config:
        from_attributes = True  # SQLAlchemy -> Pydantic


class ChargerStatusWithStationResponse(BaseModel):
    charger: ChargerResponse
    status: ChargingStationStatusResponse

@router.get("/chargers", response_model=List[ChargerResponse])
def get_all_chargers(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    chargers = db.query(EVChargingPoint).offset(skip).limit(limit).all()
    return chargers

@router.get("/chargers/{ev_cp_id}", response_model=ChargerResponse)
def get_charger_by_ev_cp_id(ev_cp_id: str, db: Session = Depends(get_db)):
    charger = db.query(EVChargingPoint).filter(EVChargingPoint.ev_cp_id == ev_cp_id).first()
    if not charger:
        raise HTTPException(status_code=404, detail="Charger not found")
    return charger


@router.get("/chargers/{ev_cp_id}/status", response_model=ChargingStationStatusResponse)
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


@router.get("/chargers/status-by-coordinates", response_model=ChargingStationStatusResponse)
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


@router.get("/chargers/statuses-in-bbox", response_model=List[ChargerStatusWithStationResponse])
def get_charger_statuses_in_bounding_box(
    min_longitude: float,
    min_latitude: float,
    max_longitude: float,
    max_latitude: float,
    current_time: datetime | None = None,
    db: Session = Depends(get_db),
):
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
            ),
        )
        for charger in chargers
    ]