export type HelloResponse = {
    message: string;
};

export type Status = "available" | "moderate_load" | "high_load" | "full" | "offline";

export type ChargingStationStatusResponse = {
    status: Status;
    load_level: number;
    estimated_occupied_outlets: number;
    estimated_total_outlets: number;
    is_peak_period: boolean;
    reason: string;
};

export type ChargerResponse = {
    id: number;
    ev_charger_registration_code: string;
    operator: string | null;
    num_charging_outlets: number | null;
    ev_cp_id: string;
    plug_type: string | null;
    charging_speed: string | null;
    postal_code: string;
    street_name: string;
    is_publicly_accessible: boolean | null;
    longitude: number;
    latitude: number;
    registration_date: string | null;
};

export type ChargerStatusWithStationResponse = {
    charger: ChargerResponse;
    status: ChargingStationStatusResponse;
};

export type ApiResult<T> =
    | {
          ok: true;
          data: T;
          error: null;
      }
    | {
          ok: false;
          data: null;
          error: string;
      };

export type ChargerStationCluster = {
    cluster_id: number;
    cluster_size: number;
    chargers: ChargerStationPoint[];
    average_longitude: number;
    average_latitude: number;
    average_load_level: number;
    total_estimated_occupied_outlets: number;
    total_estimated_outlets: number;
}

export type ChargerStationPoint = {
    ev_cp_id: string;
    operator: string | null;
    total_num_charging_outlets: number;
    postal_code: string;
    street_name: string;
    is_publicly_accessible: boolean | null;
    longitude: number | null;
    latitude: number | null;
    registration_date: string | null;

    status: Status;
    average_load_level: number;
    total_estimated_occupied_outlets: number;
    total_estimated_outlets: number;
    is_peak_period: boolean;

    chargers: ChargerStatusWithStationResponse[];
}

export type TimeAndCostEstimationResponse = {
    driving_time_minutes: number;
    queue_time_minutes: number;
    charging_time_minutes: number;
    total_time_minutes: number;
    cost_per_kwh: number;
    score: number;
}

export type RecommendedStationResponse = {
    charger: ChargerResponse;
    status: ChargingStationStatusResponse;
    estimated_time: TimeAndCostEstimationResponse;
}

export type ChargerStatusOverTimeWithStationResponse = {
    charger: ChargerResponse;
    status_over_time: ChargingStationStatusResponse[];
};