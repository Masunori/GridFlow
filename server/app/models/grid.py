# models/grid.py
from pydantic import BaseModel, Field
from typing import List, Dict
from datetime import datetime

class GridInfo(BaseModel):
    """Grid capacity information for a single postal code."""
    postal_code: str = Field(..., description="Singapore postal code")
    longitude: float = Field(..., description="Longitude of the postal code centroid")
    latitude: float = Field(..., description="Latitude of the postal code centroid")
    street_name: str = Field(..., description="Street name associated with the postal code")
    total_charging_power_kw: float = Field(..., description="Sum of all charger speeds in this postal code (kW)")
    charger_count: int = Field(..., description="Number of chargers in this postal code")
    contracted_capacity_kw: float = Field(..., description="Contracted capacity for this postal code area (kW)")
    peak_demand_time: str = Field(..., description="Typical peak demand time for this area (e.g., '18:00-20:00')")

class GridStatus(BaseModel):
    """Grid status information for a single postal code."""
    current_load_kw: float = Field(..., description="Current estimated load (kW)")
    available_capacity_kw: float = Field(..., description="Available capacity = contracted - current load (kW)")
    capacity_utilization_percent: float = Field(..., description="Capacity utilization as percentage (0-100)")
    is_overloaded: bool = Field(..., description="Whether the grid is overloaded (>85% utilization)")
    estimated_ev_count: int = Field(..., description="Estimated number of EVs in the area (stub value)")
    grid_stability_score: float = Field(..., description="Grid stability score from 0-100")

class GridStatusWithTimestamp(GridStatus):
    """Grid status information with timestamp."""
    timestamp: datetime = Field(..., description="Timestamp when the data was generated")

class GridCapacityResponse(GridInfo, GridStatus):
    """Grid capacity data for a single postal code."""
    pass


class GridCapacityAggregateResponse(BaseModel):
    """
    Grid capacity aggregate response - returns data per unique postal code
    in the bounding box, NOT aggregated totals across the area.
    """
    bounding_box: Dict[str, float] = Field(..., description="The bounding box that was queried")
    postal_codes: List[GridCapacityResponse] = Field(
        ..., 
        description="Grid capacity data for each UNIQUE postal code in the bounding box"
    )
    timestamp: datetime = Field(..., description="Timestamp when the data was generated")

class GridCapacityWithHistoryResponse(BaseModel):
    """
    Grid capacity response with historical data for each postal code.
    """
    grid_info: GridInfo = Field(
        ..., 
        description="Current grid capacity data for each postal code in the bounding box"
    )
    history: List[GridStatusWithTimestamp] = Field(
        ..., 
        description="Historical grid capacity data for each postal code, keyed by postal code"
    )