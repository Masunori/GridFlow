from datetime import datetime
from hashlib import sha256
from random import Random
from typing import Literal

from pydantic import BaseModel


class ChargingStationStatusResponse(BaseModel):
    status: Literal["available", "moderate_load", "high_load", "full", "offline"]
    load_level: int
    estimated_occupied_outlets: int
    estimated_total_outlets: int
    is_peak_period: bool
    reason: str


class ChargerService:
    """Business logic for charger-related data and stub status generation."""

    @staticmethod
    def _is_cbd(longitude: float, latitude: float) -> bool:
        return 103.81 <= longitude <= 103.88 and 1.27 <= latitude <= 1.32

    @staticmethod
    def _time_pressure(current_time: datetime) -> float:
        hour = current_time.hour
        weekday = current_time.weekday()

        pressure = 0.0

        if weekday < 5:
            if 7 <= hour < 10:
                pressure += 0.35
            if 11 <= hour < 14:
                pressure += 0.18
            if 17 <= hour < 21:
                pressure += 0.4
        else:
            if 10 <= hour < 14:
                pressure += 0.15
            if 15 <= hour < 20:
                pressure += 0.22

        if 0 <= hour < 6:
            pressure -= 0.2

        return pressure

    @classmethod
    def _location_pressure(cls, longitude: float, latitude: float) -> float:
        if cls._is_cbd(longitude, latitude):
            return 0.45

        # Dense transit corridors still see more demand than outer suburbs.
        if 103.78 <= longitude <= 103.92 and 1.24 <= latitude <= 1.37:
            return 0.18

        return 0.05

    @classmethod
    def generate_charging_station_status(
        cls,
        current_time: datetime,
        longitude: float,
        latitude: float,
    ) -> ChargingStationStatusResponse:
        """Return a realistic stub status for an EV charging station.

        The generator biases toward higher load during peak travel windows and
        for CBD locations, while keeping suburban stations more likely to
        remain available. The output is deterministic for the same inputs so it
        can be used consistently in tests and UI mocks before real-time station
        telemetry is available.
        """

        seed_input = f"{current_time.replace(second=0, microsecond=0).isoformat()}:{longitude:.5f}:{latitude:.5f}"
        seed = int(sha256(seed_input.encode("utf-8")).hexdigest()[:16], 16)
        rng = Random(seed)

        base_pressure = 0.22 + cls._time_pressure(current_time) + cls._location_pressure(longitude, latitude)
        jitter = rng.uniform(-0.08, 0.08)
        demand_pressure = max(0.0, min(1.0, base_pressure + jitter))

        estimated_total_outlets = rng.choice([4, 6, 8, 10, 12, 16])

        if demand_pressure < 0.2:
            status = "available"
            load_level = rng.randint(10, 35)
        elif demand_pressure < 0.45:
            status = "moderate_load"
            load_level = rng.randint(35, 60)
        elif demand_pressure < 0.7:
            status = "high_load"
            load_level = rng.randint(60, 85)
        else:
            status = "full"
            load_level = rng.randint(85, 100)

        if status == "available" and rng.random() < 0.04:
            status = "offline"
            load_level = 0

        estimated_occupied_outlets = round(estimated_total_outlets * load_level / 100)
        is_peak_period = demand_pressure >= 0.45

        if status == "offline":
            reason = "Station temporarily unavailable for maintenance or communication loss."
        elif status == "full":
            reason = "High local demand during a busy travel window is keeping the station near capacity."
        elif status == "high_load":
            reason = "Demand is elevated, especially for this area and time of day."
        elif status == "moderate_load":
            reason = "Some activity is present, but charging bays are still turning over at a healthy pace."
        else:
            reason = "Low demand and good availability at this station right now."

        return ChargingStationStatusResponse(
            status=status,
            load_level=load_level,
            estimated_occupied_outlets=estimated_occupied_outlets,
            estimated_total_outlets=estimated_total_outlets,
            is_peak_period=is_peak_period,
            reason=reason,
        )