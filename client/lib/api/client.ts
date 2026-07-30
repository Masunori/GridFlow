import type {
    ApiResult,
    ChargerStatusOverTimeWithStationResponse,
    ChargerStatusWithStationResponse,
    HelloResponse,
    RecommendedStationResponse,
} from "@/lib/types/chargers";
import { GridCapacityAggregateResponse, GridCapacityWithHistoryResponse } from "@/lib/types/grid";

export async function hello(): Promise<ApiResult<HelloResponse>> {
    const apiUrl =
        typeof window === "undefined"
            ? `${process.env.NEXT_PUBLIC_PYTHON_API_URL}/api/v1/hello?name=Next.js`
            : "/api/v1/hello?name=Next.js";

    const response = await fetch(apiUrl);

    if (!response.ok) {
        return {
            ok: false,
            data: null,
            error: response.statusText || "Failed to fetch hello message",
        }
    }

    const data: HelloResponse = await response.json();

    return {
        ok: true,
        data,
        error: null,
    };
}

function getApiBaseUrl(): string {
    if (typeof window === "undefined") {
        return process.env.INTERNAL_API_URL ?? "http://localhost:8000";
    }
    return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
}

const buildApiUrl = (path: string, queryParams: Record<string, string | number | undefined>) => {
    const searchParams = new URLSearchParams();

    for (const [key, value] of Object.entries(queryParams)) {
        if (value === undefined) {
            continue;
        }

        searchParams.set(key, String(value));
    }

    const queryString = searchParams.toString();
    const baseUrl = getApiBaseUrl();

    return `${baseUrl}${path}${queryString ? `?${queryString}` : ""}`;
};

export async function getChargingStationStatusesInBoundingBox(
    minLongitude: number,
    minLatitude: number,
    maxLongitude: number,
    maxLatitude: number,
): Promise<ApiResult<ChargerStatusWithStationResponse[]>> {
    const apiUrl = buildApiUrl("/api/v1/chargers/statuses-in-bbox", {
        min_longitude: minLongitude,
        min_latitude: minLatitude,
        max_longitude: maxLongitude,
        max_latitude: maxLatitude,
    });

    console.log(`Fetching charger statuses from API: ${apiUrl}`);

    try {
        const response = await fetch(apiUrl);

        if (!response.ok) {
            const message = await response.text().catch(() => "");
            alert(`Failed to fetch charger statuses: ${message || response.statusText}`);
            return {
                ok: false,
                data: null,
                error: message || response.statusText || "Failed to fetch charger statuses",
            };
        }

        const data: ChargerStatusWithStationResponse[] = await response.json();
        // alert(`Fetched ${data.length} charger statuses successfully.`);

        return {
            ok: true,
            data,
            error: null,
        };
    } catch (error) {
        return {
            ok: false,
            data: null,
            error: error instanceof Error ? error.message : "Failed to fetch charger statuses",
        };
    }
}

export async function getRecommendedChargers(
    userLongitude: number,
    userLatitude: number,
): Promise<ApiResult<RecommendedStationResponse[]>> {
    const apiUrl = buildApiUrl("/api/v1/chargers/recommended", {
        user_longitude: userLongitude,
        user_latitude: userLatitude,
    });

    alert(`Fetching recommended chargers from API: ${apiUrl}`);

    try {
        const response = await fetch(apiUrl);

        if (!response.ok) {
            const message = await response.text().catch(() => "");
            alert(`Failed to fetch recommended chargers: ${message || response.statusText}`);
            return {
                ok: false,
                data: null,
                error: message || response.statusText || "Failed to fetch recommended chargers",
            };
        }

        const data: RecommendedStationResponse[] = await response.json();

        return {
            ok: true,
            data,
            error: null,
        };
    } catch (error) {
        return {
            ok: false,
            data: null,
            error: error instanceof Error ? error.message : "Failed to fetch recommended chargers",
        };
    }
}

export async function getChargingStationStatusesOverTimeInBoundingBox(
    minLongitude: number,
    minLatitude: number,
    maxLongitude: number,
    maxLatitude: number,
    timeRangeHours: number = 24,
    timeStepMinutes: number = 1,
    currentTime?: string,
): Promise<ApiResult<ChargerStatusOverTimeWithStationResponse[]>> {
    const apiUrl = buildApiUrl("/api/v1/chargers/statuses-over-time-in-bbox", {
        min_longitude: minLongitude,
        min_latitude: minLatitude,
        max_longitude: maxLongitude,
        max_latitude: maxLatitude,
        current_time: currentTime,
        time_range_hours: timeRangeHours,
        time_step_minutes: timeStepMinutes
    });

    try {
        const response = await fetch(apiUrl);

        if (!response.ok) {
            const message = await response.text().catch(() => "");
            alert(`Failed to fetch charger statuses over time: ${message || response.statusText}`);
            return {
                ok: false,
                data: null,
                error: message || response.statusText || "Failed to fetch charger statuses over time",
            };
        }

        const data: ChargerStatusOverTimeWithStationResponse[] = await response.json();

        return {
            ok: true,
            data,
            error: null,
        };
    } catch (error) {
        return {
            ok: false,
            data: null,
            error: error instanceof Error ? error.message : "Failed to fetch charger statuses over time",
        };
    }
}

export async function getGridCapacityData(
    minLongitude: number,
    minLatitude: number,
    maxLongitude: number,
    maxLatitude: number,
    currentTime?: string,
): Promise<ApiResult<GridCapacityAggregateResponse>> {
    const apiUrl = buildApiUrl("/api/v1/grid/capacity-in-bbox", {
        min_longitude: minLongitude,
        min_latitude: minLatitude,
        max_longitude: maxLongitude,
        max_latitude: maxLatitude,
        current_time: currentTime,
    });

    try {
        const response = await fetch(apiUrl);

        if (!response.ok) {
            const message = await response.text().catch(() => "");
            alert(`Failed to fetch grid capacity data: ${message || response.statusText}`);
            return {
                ok: false,
                data: null,
                error: message || response.statusText || "Failed to fetch grid capacity data",
            };
        }

        const data: GridCapacityAggregateResponse = await response.json();

        console.log(`Fetched grid capacity data successfully: ${JSON.stringify(data)}`);

        return {
            ok: true,
            data,
            error: null,
        };
    } catch (error) {
        return {
            ok: false,
            data: null,
            error: error instanceof Error ? error.message : "Failed to fetch grid capacity data",
        };
    }
}

export async function getGridCapacityWithHistory(
    postalCode: string,
    timeRangeHours: number = 24,
    timIntervalMinutes: number = 60,
): Promise<ApiResult<GridCapacityWithHistoryResponse>> {
    const apiUrl = buildApiUrl("/api/v1/grid/capacity-with-history", {
        postal_code: postalCode,
        time_range_hours: timeRangeHours,
        time_interval_minutes: timIntervalMinutes,
    });

    try {
        const response = await fetch(apiUrl);

        if (!response.ok) {
            const message = await response.text().catch(() => "");
            alert(`Failed to fetch grid capacity with history: ${message || response.statusText}`);
            return {
                ok: false,
                data: null,
                error: message || response.statusText || "Failed to fetch grid capacity with history",
            };
        }

        const data: GridCapacityWithHistoryResponse = await response.json();

        return {
            ok: true,
            data,
            error: null,
        };
    } catch (error) {
        return {
            ok: false,
            data: null,
            error: error instanceof Error ? error.message : "Failed to fetch grid capacity with history",
        };
    }
}