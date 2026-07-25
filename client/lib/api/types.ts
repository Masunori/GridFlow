export type HelloResponse = {
    message: string;
};

export type ChargingStationStatusResponse = {
    status: "available" | "moderate_load" | "high_load" | "full" | "offline";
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
    postal_code: string | null;
    street_name: string | null;
    is_publicly_accessible: boolean | null;
    longitude: number | null;
    latitude: number | null;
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