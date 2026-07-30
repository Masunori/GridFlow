/**
 * Grid information for a single postal code
 */
export type GridInfo = {
    /** Singapore postal code */
    postal_code: string;
    /** Street name associated with the postal code */
    street_name: string;
    /** Longitude of the postal code centroid */
    longitude: number;
    /** Latitude of the postal code centroid */
    latitude: number;
    /** Sum of all charger speeds in this postal code (kW) */
    total_charging_power_kw: number;
    /** Number of chargers in this postal code */
    charger_count: number;
    /** Contracted capacity for this postal code area (kW) */
    contracted_capacity_kw: number;
    /** Typical peak demand time for this area (e.g., "18:00-20:00") */
    peak_demand_time: string;
}

/**
 * Grid status
 */
export type GridStatus = {
    /** Current estimated load (kW) */
    current_load_kw: number;
    /** Available capacity = contracted - current load (kW) */
    available_capacity_kw: number;
    /** Capacity utilization as percentage (0-100) */
    capacity_utilization_percent: number;
    /** Whether the grid is overloaded (>85% utilization) */
    is_overloaded: boolean;
    /** Estimated number of EVs in the area (stub value) */
    estimated_ev_count: number;
    /** Grid stability score from 0-100 */
    grid_stability_score: number;
}

export type GridStatusWithTimestamp = GridStatus & {
    /** Timestamp when the status was recorded (ISO datetime string) */
    timestamp: string;
}

/**
 * Grid capacity data for a single postal code
 */
export type GridCapacityResponse = GridInfo & GridStatus;

/**
 * Grid capacity aggregate response - returns data per unique postal code
 * in the bounding box, NOT aggregated totals across the area
 */
export type GridCapacityAggregateResponse = {
    /** The bounding box that was queried */
    bounding_box: {
        min_longitude: number;
        min_latitude: number;
        max_longitude: number;
        max_latitude: number;
    };
    /** Grid capacity data for each UNIQUE postal code in the bounding box */
    postal_codes: GridCapacityResponse[];
    /** Timestamp when the data was generated (ISO datetime string) */
    timestamp: string;
}

export type GridCluster = {
    /** Unique cluster ID */
    cluster_id: number;
    /** Number of postal codes in this cluster */
    cluster_size: number;
    /** Average longitude of the cluster */
    average_longitude: number;
    /** Average latitude of the cluster */
    average_latitude: number;
    /** Total contracted capacity across all postal codes in the cluster (kW) */
    total_contracted_capacity_kw: number;
    /** Total current load across all postal codes in the cluster (kW) */
    total_current_load_kw: number;
    /** Total available capacity across all postal codes in the cluster (kW) */
    total_available_capacity_kw: number;
    /** Total estimated number of EVs across all postal codes in the cluster */
    total_estimated_ev_count: number;
    /** List of postal codes in this cluster */
    postal_codes: GridCapacityResponse[];
}

/**
 * Grid capacity data with historical information for a single postal code
 * This includes the current grid status as well as historical data points
 * for the past 24 hours (or a specified time range).
 */
export type GridCapacityWithHistoryResponse = {
    /** Grid information for the postal code */
    grid_info: GridInfo;
    /** Historical grid status data for the postal code */
    history: GridStatusWithTimestamp[];
}