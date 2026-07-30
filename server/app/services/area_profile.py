# services/area_profile.py
"""Shared geographic/time demand-pressure logic.

Both the charger stub (per-station load_level) and the grid stub (per-postal-
code current_load_kw) need to answer the same two questions: "how busy is it
right now" and "what kind of place is this". Previously each service answered
those questions with its own separate logic (charger used lon/lat bounding
boxes, grid used the postal code's first digit), which meant a charger sitting
in the CBD bounding box could still be aggregated into a postal code the grid
classified as "suburban" -- correct load totals, but an inconsistent story
about *why*.

Keeping both answers here, keyed off the same lon/lat coordinate, guarantees a
charger and the grid cell it belongs to always agree on area type, peak
window, and how much that area type should weight demand.
"""
from datetime import datetime
from typing import NamedTuple


class AreaProfile(NamedTuple):
    area_type: str  # "core_cbd" | "commercial" | "suburban"
    location_pressure: float  # added into ChargerService's demand_pressure (0..~0.5)
    load_multiplier: float  # multiplies GridCapacityService's load calc
    contracted_capacity_kw: float  # baseline contracted grid capacity for this area type
    peak_demand_time: str


# First match wins; ordered smallest/most-specific box first.
_AREA_BOUNDS: list[tuple[float, float, float, float, AreaProfile]] = [
    # (min_lon, max_lon, min_lat, max_lat, profile)
    (103.81, 103.88, 1.27, 1.32, AreaProfile("core_cbd", 0.45, 1.2, 350.0, "18:00-20:00")),
    (103.78, 103.92, 1.24, 1.37, AreaProfile("commercial", 0.18, 1.0, 250.0, "17:00-19:00")),
]

_DEFAULT_PROFILE = AreaProfile("suburban", 0.05, 0.6, 180.0, "20:00-22:30")


def classify_area(longitude: float, latitude: float) -> AreaProfile:
    """Classify a coordinate into an area type with its demand characteristics."""
    for min_lon, max_lon, min_lat, max_lat, profile in _AREA_BOUNDS:
        if min_lon <= longitude <= max_lon and min_lat <= latitude <= max_lat:
            return profile
    return _DEFAULT_PROFILE


def time_pressure(current_time: datetime) -> float:
    """Time-of-day/weekday demand pressure, independent of location."""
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