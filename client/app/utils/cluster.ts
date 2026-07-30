import { ChargerStationCluster, ChargerStationPoint, ChargerStatusWithStationResponse, Status } from "@/lib/types/chargers";
import { GridCapacityResponse, GridCluster } from "@/lib/types/grid";

function aggregateStationPoints(stations: ChargerStatusWithStationResponse[]): ChargerStationPoint[] {
    const stationMap: { [key: string]: ChargerStationPoint } = {};
    stations.forEach((station) => {
        const { charger, status } = station;
        const key = charger.postal_code; // unique identifier for each station

        if (!stationMap[key]) {
            stationMap[key] = {
                ev_cp_id: charger.ev_cp_id,
                operator: charger.operator,
                total_num_charging_outlets: charger.num_charging_outlets || 0,
                postal_code: charger.postal_code,
                street_name: charger.street_name,
                is_publicly_accessible: charger.is_publicly_accessible,
                longitude: charger.longitude,
                latitude: charger.latitude,
                registration_date: charger.registration_date,

                status: status.status,
                average_load_level: status.load_level,
                total_estimated_occupied_outlets: status.estimated_occupied_outlets,
                total_estimated_outlets: status.estimated_total_outlets,
                is_peak_period: status.is_peak_period,

                chargers: [station],
            };
        } else {
            stationMap[key].chargers.push(station);
        }
    });

    const stationPoints: ChargerStationPoint[] = Object.values(stationMap).map((station) => {
        const statusToFrequencyMap: Record<Status, number> = {
            available: 0,
            moderate_load: 0,
            high_load: 0,
            full: 0,
            offline: 0,
        };
        station.chargers.forEach((charger) => {
            statusToFrequencyMap[charger.status.status]++;
        });

        let status: Status;

        // console.log("Status Frequency Map:", statusToFrequencyMap);

        if (statusToFrequencyMap["offline"] === station.chargers.length) {
            status = "offline";
        } else if (statusToFrequencyMap["full"] === station.chargers.length) {
            status = "full";
        } else if (statusToFrequencyMap["high_load"] + statusToFrequencyMap["full"] > Math.floor(station.chargers.length / 2)) {
            status = "high_load";
        } else if (statusToFrequencyMap["moderate_load"] > statusToFrequencyMap["available"]) {
            status = "moderate_load";
        } else {
            status = "available";
        }

        let peakCount = 0;
        station.chargers.forEach((charger) => {
            if (charger.status.is_peak_period) {
                peakCount++;
            }
        });
        const isPeakPeriod = peakCount > station.chargers.length / 2;
        
        station.is_peak_period = isPeakPeriod;

        const totalLoadLevel = station.chargers.reduce((sum, charger) => sum + charger.status.load_level, 0);

        const totalEstimatedOccupiedOutlets = station.chargers.reduce((sum, charger) => {
            return sum + (charger.status ? charger.status.estimated_occupied_outlets : 0);
        }, 0);

        const totalEstimatedOutlets = station.chargers.reduce((sum, charger) => {
            return sum + (charger.status ? charger.status.estimated_total_outlets : 0);
        }, 0);

        return {
            ...station,
            status,
            average_load_level: totalLoadLevel / station.chargers.length,
            total_estimated_occupied_outlets: totalEstimatedOccupiedOutlets,
            total_estimated_outlets: totalEstimatedOutlets,
        };
    });

    return stationPoints;
}

function clusterStationPoints(
    stationPoints: ChargerStationPoint[],
    bounds: { minLongitude: number; minLatitude: number; maxLongitude: number; maxLatitude: number },
    threshold: number = 400
): ChargerStationCluster[] | ChargerStationPoint[] {
    if (stationPoints.length <= threshold) {
        return stationPoints;
    }

    const latRange = bounds.maxLatitude - bounds.minLatitude;
    const lngRange = bounds.maxLongitude - bounds.minLongitude;

    const latStep = latRange / Math.floor(Math.sqrt(threshold));
    const lngStep = lngRange / Math.floor(Math.sqrt(threshold));

    const grid: { [key: string]: ChargerStationPoint[] } = {};

    stationPoints.forEach((station) => {
        const { longitude, latitude } = station;
        if (longitude !== null && latitude !== null) {
            const latIndex = Math.floor((latitude - bounds.minLatitude) / latStep);
            const lngIndex = Math.floor((longitude - bounds.minLongitude) / lngStep);
            const key = `${latIndex}-${lngIndex}`;
            if (!grid[key]) {
                grid[key] = [];
            }
            grid[key].push(station);
        }
    });

    return Object.values(grid).map((cluster, index) => {
        const clusterSize = 
            cluster.reduce((sum, station) => sum + station.chargers.length, 0);
        // const clusterSize = cluster.length;
        const averageLongitude =
            cluster.reduce((sum, station) => sum + (station.longitude || 0) * station.chargers.length, 0) / clusterSize;
        const averageLatitude =
            cluster.reduce((sum, station) => sum + (station.latitude || 0) * station.chargers.length, 0) / clusterSize;
        const averageLoadLevel =
            cluster.reduce((sum, station) => sum + station.average_load_level * station.chargers.length, 0) / clusterSize;
        const totalEstimatedOccupiedOutlets = cluster.reduce(
            (sum, station) => sum + station.total_estimated_occupied_outlets,
            0
        );
        const totalEstimatedOutlets = cluster.reduce(
            (sum, station) => sum + station.total_estimated_outlets,
            0
        );

        return {
            cluster_id: index,
            cluster_size: clusterSize,
            chargers: cluster,
            average_longitude: averageLongitude,
            average_latitude: averageLatitude,
            average_load_level: averageLoadLevel,
            total_estimated_occupied_outlets: totalEstimatedOccupiedOutlets,
            total_estimated_outlets: totalEstimatedOutlets,
        };
    });
}

export function clusterStations(
    stations: ChargerStatusWithStationResponse[], 
    bounds: { minLongitude: number; minLatitude: number; maxLongitude: number; maxLatitude: number }, 
    threshold: number = 400
): ChargerStationCluster[] | ChargerStationPoint[] {
    const stationsInBounds = stations.filter((station) => {
        const { longitude, latitude } = station.charger;
        return (
            longitude !== null &&
            latitude !== null &&
            longitude >= bounds.minLongitude &&
            longitude <= bounds.maxLongitude &&
            latitude >= bounds.minLatitude &&
            latitude <= bounds.maxLatitude
        );
    });

    if (stationsInBounds.length === 0) {
        return [];
    }

    const stationPoints: ChargerStationPoint[] = aggregateStationPoints(stationsInBounds);

    if (Object.keys(stationPoints).length <= threshold) {
        return Object.values(stationPoints);
    }

    return clusterStationPoints(stationPoints, bounds, threshold);
}

export function clusterGrids(
    grids: GridCapacityResponse[], 
    bounds: { minLongitude: number; minLatitude: number; maxLongitude: number; maxLatitude: number }, 
    threshold: number = 400
): GridCapacityResponse[] | GridCluster[] {
    const gridsInBounds = grids.filter((grid) => {
        const { longitude, latitude } = grid;
        return (
            longitude !== null &&
            latitude !== null &&
            longitude >= bounds.minLongitude &&
            longitude <= bounds.maxLongitude &&
            latitude >= bounds.minLatitude &&
            latitude <= bounds.maxLatitude
        );
    });

    if (gridsInBounds.length === 0) {
        return [];
    }

    if (gridsInBounds.length <= threshold) {
        return gridsInBounds;
    }

    const latRange = bounds.maxLatitude - bounds.minLatitude;
    const lngRange = bounds.maxLongitude - bounds.minLongitude;

    const latStep = latRange / Math.floor(Math.sqrt(threshold));
    const lngStep = lngRange / Math.floor(Math.sqrt(threshold));

    const gridMap: { [key: string]: GridCapacityResponse[] } = {};

    gridsInBounds.forEach((grid) => {
        const { longitude, latitude } = grid;
        if (longitude !== null && latitude !== null) {
            const latIndex = Math.floor((latitude - bounds.minLatitude) / latStep);
            const lngIndex = Math.floor((longitude - bounds.minLongitude) / lngStep);
            const key = `${latIndex}-${lngIndex}`;

            if (!gridMap[key]) {
                gridMap[key] = [];
            }
            gridMap[key].push(grid);
        }
    });

    return Object.values(gridMap).map((cluster, index) => {
        const clusterSize = 
            cluster.reduce((sum, grid) => sum + 1, 0);
        // const clusterSize = cluster.length;
        const averageLongitude =
            cluster.reduce((sum, grid) => sum + (grid.longitude || 0), 0) / clusterSize;
        const averageLatitude =
            cluster.reduce((sum, grid) => sum + (grid.latitude || 0), 0) / clusterSize;
        const totalContractedCapacity = cluster.reduce(
            (sum, grid) => sum + grid.contracted_capacity_kw,
            0
        );
        const totalCurrentLoad = cluster.reduce(
            (sum, grid) => sum + grid.current_load_kw,
            0
        );
        const totalAvailableCapacity = cluster.reduce(
            (sum, grid) => sum + grid.available_capacity_kw,
            0
        );
        const totalEstimatedEvCount = cluster.reduce(
            (sum, grid) => sum + grid.estimated_ev_count,
            0
        );

        return {
            cluster_id: index,
            cluster_size: clusterSize,
            chargers: cluster,
            average_longitude: averageLongitude,
            average_latitude: averageLatitude,
            total_contracted_capacity_kw: totalContractedCapacity,
            total_current_load_kw: totalCurrentLoad,
            total_available_capacity_kw: totalAvailableCapacity,
            total_estimated_ev_count: totalEstimatedEvCount,
            postal_codes: cluster,
        };
    });
}