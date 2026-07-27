from datetime import datetime
from hashlib import sha256
from random import Random
from typing import Literal

from pydantic import BaseModel
from app.models.chargers import ChargingStationStatusResponse, TimeEstimationResponse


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
        estimated_total_outlets: int | None = None,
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

        estimated_total_outlets = estimated_total_outlets or rng.choice([4, 6, 8, 10, 12, 16])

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

    @staticmethod
    def _est_driving_time(user_longitude: float, user_latitude: float, charger_longitude: float, charger_latitude: float) -> int:
        """
        Estimate driving time in minutes from user's location to the charger.
        This is a placeholder function. In a real-world scenario, you would use a mapping API like Google Maps or OpenStreetMap.
        """
        lat_km = abs(user_latitude - charger_latitude) * 111  # Approximate conversion from degrees to km
        lon_km = abs(user_longitude - charger_longitude) * 111 # Singapore is near the equator, so this approximation is reasonable
        distance_km = (lat_km**2 + lon_km**2) ** 0.5  # Pythagorean theorem to calculate straight-line distance

        curvy_road_modifier = 1.35  # Assume roads are not straight, add a 35%
        distance_km *= curvy_road_modifier

        average_speed_kmh = 40  # Assume an average speed of 40 km/h
        driving_time_minutes = (distance_km / average_speed_kmh) * 60
        return int(driving_time_minutes)

    @staticmethod
    def _est_charging_time(load_level: int, power_output_kw: float, battery_capacity_kwh: float = 60.0) -> int:
        """
        Estimate charging time in minutes based on load level and power output.
        This is a placeholder function. In a real-world scenario, you would use more complex logic based on charger specifications and vehicle battery capacity.
        """
        if power_output_kw <= 0:
            return 0  # Avoid division by zero

        base_charging_time = (battery_capacity_kwh / power_output_kw) * 60  # Base time in minutes for a full charge
        load_modifier = (100 - load_level) / 100  # Less load means faster charging
        estimated_time = base_charging_time / load_modifier

        return max(int(estimated_time), 5)  # Ensure at least 5 minutes

    @classmethod
    def estimate_time(
        cls,
        user_longitude: float,
        user_latitude: float,
        charger_longitude: float,
        charger_latitude: float,
        load_level: int,
        power_output_kw: float,
        battery_capacity_kwh: float = 60.0,
    ) -> TimeEstimationResponse:
        """
        Estimate total time in minutes for a user to reach and charge at a given charger.
        This includes driving time, queue time, and charging time.
        """
        driving_time = cls._est_driving_time(user_longitude, user_latitude, charger_longitude, charger_latitude)
        charging_time = cls._est_charging_time(load_level, power_output_kw, battery_capacity_kwh)

        # Assume each occupied outlet adds 2 minutes to the queue time
        queue_time = (load_level / 100) * 2 * (power_output_kw / battery_capacity_kwh) * 60

        total_time = driving_time + queue_time + charging_time
        score = min(100, 130 - total_time)

        return TimeEstimationResponse(
            driving_time_minutes=driving_time,
            queue_time_minutes=queue_time,
            charging_time_minutes=charging_time,
            total_time_minutes=total_time
        )
