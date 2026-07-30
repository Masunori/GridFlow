import hashlib
import re
from datetime import datetime
from typing import Dict, List
from collections import defaultdict

from pydantic import BaseModel, Field
from app.models.grid import GridCapacityResponse, GridCapacityAggregateResponse, GridStatusWithTimestamp
from app.models.chargers import ChargerResponse
from app.services.charger_service import ChargerService
from app.services.area_profile import classify_area


class PostalCodeAggregation(BaseModel):
    """Aggregated data for a single postal code."""
    total_power_kw: float = Field(..., description="Total charging power in kW")
    occupied_power_kw: float = Field(
        default=0.0,
        description="Power currently drawn, derived by summing each individual charger's own stub load level",
    )
    charger_count: int = Field(..., description="Number of chargers in this postal code")
    street_name: str = Field(..., description="Street name associated with the postal code")
    longitude: float = Field(..., description="Longitude of the postal code centroid")
    latitude: float = Field(..., description="Latitude of the postal code centroid")


class GridCapacityService:
    """Stub service for grid capacity data based on postal codes.

    Area classification (core_cbd / commercial / suburban), contracted
    capacity baselines, and peak-demand windows all come from
    app.services.area_profile.classify_area, keyed on the postal code
    centroid's lon/lat -- the same function and the same coordinate type
    ChargerService uses per-station. That keeps "why is this busy" consistent
    between a charger's card and the grid cell it belongs to.
    """

    @staticmethod
    def _hash_postal_code(postal_code: str) -> int:
        """Generate a deterministic hash for a postal code."""
        return int(hashlib.sha256(postal_code.encode("utf-8")).hexdigest()[:8], 16)

    @staticmethod
    def _calculate_contracted_capacity(longitude: float, latitude: float, postal_code: str, total_power_kw: float) -> float:
        """Calculate stub contracted capacity based on the postal code's area type."""
        base_capacity = classify_area(longitude, latitude).contracted_capacity_kw

        # Add some variation based on hash to simulate different actual capacities
        hash_val = GridCapacityService._hash_postal_code(postal_code)
        variation = 0.7 + (hash_val % 100) / 300  # 0.7 to 1.033

        # Ensure contracted capacity is at least 20% more than current total power
        # (realistic grid planning)
        base_with_variation = base_capacity * variation
        return max(base_with_variation, total_power_kw * 1.2)

    @classmethod
    def _parse_charging_speed(cls, charging_speed: any) -> float:
        """
        Parse charging speed from various formats.
        Returns speed in kW.
        """
        if not charging_speed:
            return 7.0  # Default to slow charger

        speed_str = str(charging_speed).strip()
        speed_kw = 0.0

        # Try to convert directly to float if it's a number
        try:
            speed_kw = float(speed_str)
        except ValueError:
            # If it's not a pure number, try to extract numeric value
            numbers = re.findall(r'(\d+\.?\d*)', speed_str)
            if numbers:
                speed_kw = float(numbers[0])
            else:
                speed_kw = 7.0  # Default to slow charger if unable to parse

        # Ensure speed is reasonable (between 1 and 500 kW)
        if speed_kw < 1:
            speed_kw = 7.0
        elif speed_kw > 500:
            speed_kw = 350.0  # Cap at 350kW for realistic values

        return speed_kw

    @classmethod
    def aggregate_by_postal_code(
        cls,
        chargers: List[ChargerResponse],
        current_time: datetime,
    ) -> Dict[str, PostalCodeAggregation]:
        """
        Aggregate charger data by postal code.

        Each charger's contribution to current load is derived by calling
        ChargerService.generate_charging_station_status with that charger's own
        location, so a station showing 90%+ load in the charger dashboard is
        guaranteed to show up as real drawn power here too — both numbers come
        from the exact same stub computation instead of two independent ones.

        Returns:
            Dict mapping postal_code -> PostalCodeAggregation
        """
        postal_data: Dict[str, Dict] = defaultdict(
            lambda: {"total_power_kw": 0.0, "occupied_power_kw": 0.0, "charger_count": 0}
        )

        for charger in chargers:
            if not charger.postal_code or not charger.charging_speed:
                continue

            speed_kw = cls._parse_charging_speed(charger.charging_speed)

            # Reuse the charger dashboard's own stub logic so the load level
            # here is the same number the user sees on that charger's card.
            status = ChargerService.generate_charging_station_status(
                current_time=current_time,
                longitude=charger.longitude,
                latitude=charger.latitude,
                estimated_total_outlets=charger.num_charging_outlets,
            )
            occupied_kw = speed_kw * (status.load_level / 100)

            postal_data[charger.postal_code]["total_power_kw"] += speed_kw
            postal_data[charger.postal_code]["occupied_power_kw"] += occupied_kw
            postal_data[charger.postal_code]["charger_count"] += charger.num_charging_outlets or 1
            postal_data[charger.postal_code]["street_name"] = charger.street_name or "Unknown"
            postal_data[charger.postal_code]["longitude"] = charger.longitude
            postal_data[charger.postal_code]["latitude"] = charger.latitude

        # Convert to typed Pydantic models
        return {
            postal_code: PostalCodeAggregation(
                total_power_kw=data["total_power_kw"],
                occupied_power_kw=data["occupied_power_kw"],
                charger_count=data["charger_count"],
                street_name=data.get("street_name", "Unknown"),
                longitude=data.get("longitude", 0.0),
                latitude=data.get("latitude", 0.0)
            )
            for postal_code, data in postal_data.items()
        }

    @classmethod
    def generate_grid_capacity_data(
        cls,
        chargers: List[ChargerResponse],
        current_time: datetime,
        min_longitude: float,
        min_latitude: float,
        max_longitude: float,
        max_latitude: float,
    ) -> GridCapacityAggregateResponse:
        """
        Generate grid capacity data for each unique postal code in the bounding box.
        
        Returns:
            GridCapacityAggregateResponse containing per-postal-code data only.
            No area-level aggregation is performed.
        """
        # Aggregate chargers by postal code (this also computes each charger's
        # real stub load level via ChargerService, so total/occupied power
        # here are consistent with what the charger dashboard shows)
        postal_data = cls.aggregate_by_postal_code(chargers, current_time)

        postal_responses: List[GridCapacityResponse] = []

        for postal_code, aggregation in postal_data.items():
            total_power = aggregation.total_power_kw
            charger_count = aggregation.charger_count
            street_name = aggregation.street_name
            longitude = aggregation.longitude
            latitude = aggregation.latitude

            # Calculate contracted capacity
            contracted_capacity = cls._calculate_contracted_capacity(
                longitude, latitude, postal_code, total_power
            )

            # Current load is now derived directly from the sum of each
            # charger's own stub load_level (see aggregate_by_postal_code),
            # not from an independent time/hash-based estimate. This is what
            # keeps a "full" (90%+) charger card consistent with the grid's
            # reported electrical usage for that postal code.
            current_load = aggregation.occupied_power_kw

            # Ensure load doesn't exceed contracted capacity
            current_load = min(current_load, contracted_capacity * 0.95)

            available_capacity = contracted_capacity - current_load
            utilization = (
                (current_load / contracted_capacity * 100) 
                if contracted_capacity > 0 
                else 0.0
            )

            # Determine if overloaded (stub threshold)
            is_overloaded = utilization > 85

            # Stub EV count based on postal code hash and total power
            hash_val = cls._hash_postal_code(postal_code)
            estimated_ev_count = int((hash_val % 50) + (total_power / 10))

            # Peak demand time based on area type (same classification the
            # chargers in this postal code were scored against)
            peak_demand_time = classify_area(longitude, latitude).peak_demand_time

            # Grid stability score (0-100) - stub
            base_score = 85 - (utilization / 2)  # Higher utilization reduces score
            hash_variation = (hash_val % 30) - 15  # -15 to +14
            stability_score = max(0.0, min(100.0, base_score + hash_variation))

            postal_responses.append(
                GridCapacityResponse(
                    postal_code=postal_code,
                    street_name=street_name,
                    longitude=longitude,
                    latitude=latitude,
                    total_charging_power_kw=round(total_power, 1),
                    charger_count=charger_count,
                    contracted_capacity_kw=round(contracted_capacity, 1),
                    current_load_kw=round(current_load, 1),
                    available_capacity_kw=round(available_capacity, 1),
                    capacity_utilization_percent=round(utilization, 1),
                    is_overloaded=is_overloaded,
                    estimated_ev_count=estimated_ev_count,
                    peak_demand_time=peak_demand_time,
                    grid_stability_score=round(stability_score, 1),
                )
            )

        # Sort by postal code
        postal_responses.sort(key=lambda x: x.postal_code)

        # Return ONLY the postal code data, no area-level aggregation
        return GridCapacityAggregateResponse(
            bounding_box={
                "min_longitude": min_longitude,
                "min_latitude": min_latitude,
                "max_longitude": max_longitude,
                "max_latitude": max_latitude,
            },
            postal_codes=postal_responses,
            timestamp=current_time,
        )

    @classmethod
    def generate_grid_status(
        cls,
        postal_code: str,
        chargers: List[ChargerResponse],
        current_time: datetime,
    ) -> GridStatusWithTimestamp:
        """
        Generate grid capacity data with historical data for each unique postal code.

        Args:
            postal_code: The postal code for which to generate grid capacity data.
            chargers: List of ChargerResponse objects (must have the same postal code as the specified `postal_code`).
            current_time: The current datetime for which to generate the grid capacity data.

        Returns:
            GridStatusWithTimestamp containing the current grid status and historical data.
        """
        # Aggregate chargers by postal code (this also computes each charger's
        # real stub load level via ChargerService, so total/occupied power
        # here are consistent with what the charger dashboard shows)
        postal_data = cls.aggregate_by_postal_code(chargers, current_time)[postal_code]

        total_power = postal_data.total_power_kw
        longitude = postal_data.longitude
        latitude = postal_data.latitude

        # Calculate contracted capacity
        contracted_capacity = cls._calculate_contracted_capacity(
            longitude, latitude, postal_code, total_power
        )

        # Current load is now derived directly from the sum of each
        # charger's own stub load_level (see aggregate_by_postal_code),
        # not from an independent time/hash-based estimate. This is what
        # keeps a "full" (90%+) charger card consistent with the grid's
        # reported electrical usage for that postal code.
        current_load = postal_data.occupied_power_kw

        # Ensure load doesn't exceed contracted capacity
        current_load = min(current_load, contracted_capacity * 0.95)

        available_capacity = contracted_capacity - current_load
        utilization = (
            (current_load / contracted_capacity * 100) 
            if contracted_capacity > 0 
            else 0.0
        )

        # Determine if overloaded (stub threshold)
        is_overloaded = utilization > 85

        # Stub EV count based on postal code hash and total power
        hash_val = cls._hash_postal_code(postal_code)
        estimated_ev_count = int((hash_val % 50) + (total_power / 10))

        # Grid stability score (0-100) - stub
        base_score = 85 - (utilization / 2)  # Higher utilization reduces score
        hash_variation = (hash_val % 30) - 15  # -15 to +14
        stability_score = max(0.0, min(100.0, base_score + hash_variation))

        return GridStatusWithTimestamp(
            current_load_kw=round(current_load, 1),
            available_capacity_kw=round(available_capacity, 1),
            capacity_utilization_percent=round(utilization, 1),
            is_overloaded=is_overloaded,
            estimated_ev_count=estimated_ev_count,
            grid_stability_score=round(stability_score, 1),
            timestamp=current_time
        )