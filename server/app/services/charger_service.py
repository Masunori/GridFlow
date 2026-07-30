# from datetime import datetime
# from hashlib import sha256
# from random import Random
# from typing import Literal

# from pydantic import BaseModel
# from app.models.chargers import ChargingStationStatusResponse, TimeEstimationResponse


# class ChargerService:
#     """Business logic for charger-related data and stub status generation."""

#     @staticmethod
#     def _is_cbd(longitude: float, latitude: float) -> bool:
#         return 103.81 <= longitude <= 103.88 and 1.27 <= latitude <= 1.32

#     @staticmethod
#     def _time_pressure(current_time: datetime) -> float:
#         hour = current_time.hour
#         weekday = current_time.weekday()

#         pressure = 0.0

#         if weekday < 5:
#             if 7 <= hour < 10:
#                 pressure += 0.35
#             if 11 <= hour < 14:
#                 pressure += 0.18
#             if 17 <= hour < 21:
#                 pressure += 0.4
#         else:
#             if 10 <= hour < 14:
#                 pressure += 0.15
#             if 15 <= hour < 20:
#                 pressure += 0.22

#         if 0 <= hour < 6:
#             pressure -= 0.2

#         return pressure

#     @classmethod
#     def _location_pressure(cls, longitude: float, latitude: float) -> float:
#         if cls._is_cbd(longitude, latitude):
#             return 0.45

#         # Dense transit corridors still see more demand than outer suburbs.
#         if 103.78 <= longitude <= 103.92 and 1.24 <= latitude <= 1.37:
#             return 0.18

#         return 0.05

#     @classmethod
#     def generate_charging_station_status(
#         cls,
#         current_time: datetime,
#         longitude: float,
#         latitude: float,
#         estimated_total_outlets: int | None = None,
#     ) -> ChargingStationStatusResponse:
#         """Return a realistic stub status for an EV charging station.

#         The generator biases toward higher load during peak travel windows and
#         for CBD locations, while keeping suburban stations more likely to
#         remain available. The output is deterministic for the same inputs so it
#         can be used consistently in tests and UI mocks before real-time station
#         telemetry is available.
#         """

#         seed_input = f"{current_time.replace(second=0, microsecond=0).isoformat()}:{longitude:.5f}:{latitude:.5f}"
#         seed = int(sha256(seed_input.encode("utf-8")).hexdigest()[:16], 16)
#         rng = Random(seed)

#         base_pressure = 0.22 + cls._time_pressure(current_time) + cls._location_pressure(longitude, latitude)
#         jitter = rng.uniform(-0.08, 0.08)
#         demand_pressure = max(0.0, min(1.0, base_pressure + jitter))

#         estimated_total_outlets = estimated_total_outlets or rng.choice([4, 6, 8, 10, 12, 16])

#         if demand_pressure < 0.2:
#             status = "available"
#             load_level = rng.randint(10, 35)
#         elif demand_pressure < 0.45:
#             status = "moderate_load"
#             load_level = rng.randint(35, 60)
#         elif demand_pressure < 0.7:
#             status = "high_load"
#             load_level = rng.randint(60, 85)
#         else:
#             status = "full"
#             load_level = rng.randint(85, 100)

#         if status == "available" and rng.random() < 0.04:
#             status = "offline"
#             load_level = 0

#         estimated_occupied_outlets = round(estimated_total_outlets * load_level / 100)
#         is_peak_period = demand_pressure >= 0.45

#         if status == "offline":
#             reason = "Station temporarily unavailable for maintenance or communication loss."
#         elif status == "full":
#             reason = "High local demand during a busy travel window is keeping the station near capacity."
#         elif status == "high_load":
#             reason = "Demand is elevated, especially for this area and time of day."
#         elif status == "moderate_load":
#             reason = "Some activity is present, but charging bays are still turning over at a healthy pace."
#         else:
#             reason = "Low demand and good availability at this station right now."

#         return ChargingStationStatusResponse(
#             status=status,
#             load_level=load_level,
#             estimated_occupied_outlets=estimated_occupied_outlets,
#             estimated_total_outlets=estimated_total_outlets,
#             is_peak_period=is_peak_period,
#             reason=reason,
#         )

#     @staticmethod
#     def _est_driving_time(user_longitude: float, user_latitude: float, charger_longitude: float, charger_latitude: float) -> int:
#         """
#         Estimate driving time in minutes from user's location to the charger.
#         This is a placeholder function. In a real-world scenario, you would use a mapping API like Google Maps or OpenStreetMap.
#         """
#         lat_km = abs(user_latitude - charger_latitude) * 111  # Approximate conversion from degrees to km
#         lon_km = abs(user_longitude - charger_longitude) * 111 # Singapore is near the equator, so this approximation is reasonable
#         distance_km = (lat_km**2 + lon_km**2) ** 0.5  # Pythagorean theorem to calculate straight-line distance

#         curvy_road_modifier = 1.35  # Assume roads are not straight, add a 35%
#         distance_km *= curvy_road_modifier

#         average_speed_kmh = 40  # Assume an average speed of 40 km/h
#         driving_time_minutes = (distance_km / average_speed_kmh) * 60
#         return int(driving_time_minutes)

#     @staticmethod
#     def _est_charging_time(load_level: int, power_output_kw: float, battery_capacity_kwh: float = 60.0) -> int:
#         """
#         Estimate charging time in minutes based on load level and power output.
#         This is a placeholder function. In a real-world scenario, you would use more complex logic based on charger specifications and vehicle battery capacity.
#         """
#         if power_output_kw <= 0:
#             return 0  # Avoid division by zero

#         base_charging_time = (battery_capacity_kwh / power_output_kw) * 60  # Base time in minutes for a full charge
#         load_modifier = max((100 - load_level) / 100, 0.01)  # Less load means faster charging
#         estimated_time = base_charging_time / load_modifier

#         return max(int(estimated_time), 5)  # Ensure at least 5 minutes

#     @classmethod
#     def estimate_time(
#         cls,
#         user_longitude: float,
#         user_latitude: float,
#         charger_longitude: float,
#         charger_latitude: float,
#         load_level: int,
#         power_output_kw: float,
#         battery_capacity_kwh: float = 60.0,
#     ) -> TimeEstimationResponse:
#         """
#         Estimate total time in minutes for a user to reach and charge at a given charger.
#         This includes driving time, queue time, and charging time.
#         """
#         driving_time = cls._est_driving_time(user_longitude, user_latitude, charger_longitude, charger_latitude)
#         charging_time = cls._est_charging_time(load_level, power_output_kw, battery_capacity_kwh)

#         # Assume each occupied outlet adds 2 minutes to the queue time
#         queue_time = int(load_level / 100 * 2 * (battery_capacity_kwh / power_output_kw) * 60)  # Simplified queue time estimation

#         total_time = driving_time + queue_time + charging_time
#         score = min(100, 130 - total_time)

#         return TimeEstimationResponse(
#             driving_time_minutes=driving_time,
#             queue_time_minutes=queue_time,
#             charging_time_minutes=charging_time,
#             total_time_minutes=total_time,
#             score=score,
#         )

from datetime import datetime
from hashlib import sha256
import hashlib
from random import Random
from typing import Literal

from pydantic import BaseModel
from app.models.chargers import ChargingStationStatusResponse, TimeAndCostEstimationResponse
from app.services.area_profile import classify_area, time_pressure


class ChargerService:
    """Business logic for charger-related data and stub status generation."""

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

        base_pressure = 0.22 + time_pressure(current_time) + classify_area(longitude, latitude).location_pressure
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
        load_modifier = max((100 - load_level) / 100, 0.01)  # Less load means faster charging
        estimated_time = base_charging_time / load_modifier

        return max(int(estimated_time), 5)  # Ensure at least 5 minutes

    @classmethod
    def _calculate_cost_per_kwh(
        cls,
        load_level: int,
        power_output_kw: float,
        current_time: datetime,
    ) -> float:
        """
        Calculate dynamic cost per kWh based on load level and power output.
        
        Factors considered:
        - Base cost: 0.25 USD/kWh (Singapore average)
        - Load level: Higher demand = higher price (surge pricing)
        - Power output: Faster chargers cost more (infrastructure premium)
        - Time of day: Peak hours = higher price
        """
        
        # Base cost per kWh (Singapore average commercial rate)
        base_cost = 0.25
        
        # ============================================================
        # 1. LOAD LEVEL MULTIPLIER (Demand-based pricing)
        # ============================================================
        # Higher load = higher demand = higher price (surge pricing)
        if load_level < 30:
            load_multiplier = 0.85  # Low demand discount
        elif load_level < 50:
            load_multiplier = 0.95  # Slight discount
        elif load_level < 70:
            load_multiplier = 1.0   # Base price
        elif load_level < 85:
            load_multiplier = 1.15  # Moderate surge
        else:
            load_multiplier = 1.35  # High surge (load > 85%)
        
        # ============================================================
        # 2. POWER OUTPUT MULTIPLIER (Infrastructure premium)
        # ============================================================
        # Faster chargers have higher infrastructure costs
        if power_output_kw <= 7:
            power_multiplier = 0.8   # Slow charger (home/office)
        elif power_output_kw <= 22:
            power_multiplier = 0.9   # Medium slow
        elif power_output_kw <= 50:
            power_multiplier = 1.0   # Standard fast charger
        elif power_output_kw <= 150:
            power_multiplier = 1.15  # Fast charger
        elif power_output_kw <= 250:
            power_multiplier = 1.3   # Ultra-fast charger
        else:
            power_multiplier = 1.5   # Hyper-fast charger (>250kW)
        
        # ============================================================
        # 3. TIME OF DAY MULTIPLIER
        # ============================================================
        hour = current_time.hour
        weekday = current_time.weekday()
        
        # Peak hours: higher prices
        if weekday < 5:  # Weekday
            if 7 <= hour < 10:
                time_multiplier = 1.2  # Morning peak
            elif 11 <= hour < 14:
                time_multiplier = 1.05  # Lunch
            elif 17 <= hour < 21:
                time_multiplier = 1.25  # Evening peak
            elif 22 <= hour < 24 or 0 <= hour < 6:
                time_multiplier = 0.75  # Off-peak (night)
            else:
                time_multiplier = 1.0   # Normal hours
        else:  # Weekend
            if 10 <= hour < 14:
                time_multiplier = 1.1   # Weekend midday
            elif 15 <= hour < 20:
                time_multiplier = 1.2   # Weekend evening
            else:
                time_multiplier = 0.9   # Weekend off-peak
        
        # ============================================================
        # 4. CALCULATE FINAL COST
        # ============================================================
        # Combine all multipliers
        combined_multiplier = load_multiplier * power_multiplier * time_multiplier
        
        # Add a small random variation for realism (±5%)
        hash_val = cls._hash_charger_parameters(load_level, power_output_kw)
        variation = 0.95 + (hash_val % 10) / 200  # 0.95 to 1.0
        combined_multiplier *= variation
        
        # Calculate final cost per kWh
        final_cost = base_cost * combined_multiplier
        
        # Ensure cost stays within realistic bounds
        final_cost = max(0.15, min(0.85, final_cost))  # Min $0.15, Max $0.85
        
        return round(final_cost, 3)

    @staticmethod
    def _hash_charger_parameters(load_level: int, power_output_kw: float) -> int:
        """Generate deterministic hash for charger parameters."""
        seed = f"{load_level}:{power_output_kw:.1f}"
        return int(hashlib.sha256(seed.encode("utf-8")).hexdigest()[:8], 16)

    @classmethod
    def estimate_time_and_cost(
        cls,
        user_longitude: float,
        user_latitude: float,
        charger_longitude: float,
        charger_latitude: float,
        load_level: int,
        power_output_kw: float,
        battery_capacity_kwh: float = 60.0,
        current_time: datetime | None = None,
    ) -> TimeAndCostEstimationResponse:
        """
        Estimate total time in minutes and cost for a user to reach and charge at a given charger.
        This includes driving time, queue time, and charging time.
        """
        driving_time = cls._est_driving_time(user_longitude, user_latitude, charger_longitude, charger_latitude)
        charging_time = cls._est_charging_time(load_level, power_output_kw, battery_capacity_kwh)

        # Assume each occupied outlet adds 2 minutes to the queue time
        queue_time = int(load_level / 100 * 2 * (battery_capacity_kwh / power_output_kw) * 60)  # Simplified queue time estimation

        total_time = driving_time + queue_time + charging_time

        # Placeholder for cost estimation (replace with actual cost calculation if available)
        cost_per_kwh = cls._calculate_cost_per_kwh(load_level, power_output_kw, current_time)  # Example cost per kWh in USD
        total_cost = (battery_capacity_kwh - (battery_capacity_kwh * load_level / 100)) * cost_per_kwh

        # score = min(100, 130 - total_time)
        # ============================================================
        # MODIFIED SCORE LOGIC - Factors in both time and cost
        # ============================================================

        # Define weights for time and cost (adjust based on user preferences)
        TIME_WEIGHT = 0.6  # 60% weight for time
        COST_WEIGHT = 0.4  # 40% weight for cost

        # Normalize time score (0-100, where lower time is better)
        # Assuming max acceptable time is 120 minutes
        MAX_ACCEPTABLE_TIME = 120
        time_score = max(0, 100 - (total_time / MAX_ACCEPTABLE_TIME * 100))
        time_score = min(100, time_score)  # Cap at 100

        # Normalize cost score (0-100, where lower cost is better)
        # Assuming max acceptable cost is $50
        MAX_ACCEPTABLE_COST = 50
        cost_score = max(0, 100 - (total_cost / MAX_ACCEPTABLE_COST * 100))
        cost_score = min(100, cost_score)  # Cap at 100

        # Calculate weighted composite score
        composite_score = (TIME_WEIGHT * time_score) + (COST_WEIGHT * cost_score)

        # Add a small bonus for high-power chargers (faster charging)
        # and a penalty for high load levels (more waiting)
        power_bonus = min(5, power_output_kw / 50)  # Up to 5 points for high power
        load_penalty = max(0, (load_level - 70) / 10)  # Penalty if load > 70%

        # Final score with bonuses/penalties
        score = min(100, composite_score + power_bonus - load_penalty)

        # Ensure score is at least 0
        score = max(0, score)

        return TimeAndCostEstimationResponse(
            driving_time_minutes=driving_time,
            queue_time_minutes=queue_time,
            charging_time_minutes=charging_time,
            total_time_minutes=total_time,
            score=score,
            cost_per_kwh=cost_per_kwh
        )