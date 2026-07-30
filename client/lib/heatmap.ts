import { ChargerStatusWithStationResponse } from './types/chargers';

export interface GridCell {
    minLng: number;
    maxLng: number;
    minLat: number;
    maxLat: number;
    centerLng: number;
    centerLat: number;
    weight: number;
    stationCount: number;
    averageLoad: number;
    totalPowerConsumed: number; // Optional property for total power consumed in the cell
}

export interface GridHeatmapOptions {
    cellSizeKm?: number; // Size of each grid cell in kilometers
}

// Convert kilometers to degrees (approximate)
const KM_TO_DEGREES = 0.008983; // 1 km ≈ 0.008983 degrees
const SINGAPORE_BOUNDS = {
    minLng: 103.596,  // 103.596
    maxLng: 104, // 104.4309
    minLat: 1.24,   // 1.1443
    maxLat: 1.4835,   // 1.4835
};

export function generateGridHeatmap(
    stations: ChargerStatusWithStationResponse[],
    options: GridHeatmapOptions = {}
): GridCell[] {
    const cellSizeKm = options.cellSizeKm ?? 1; // Default to 1 km if not provided

    const cellSizeDegrees = cellSizeKm * KM_TO_DEGREES;

    // Create a map to hold grid cells
    const gridCells: GridCell[] = [];
    const rows = Math.ceil((SINGAPORE_BOUNDS.maxLat - SINGAPORE_BOUNDS.minLat) / cellSizeDegrees);
    const cols = Math.ceil((SINGAPORE_BOUNDS.maxLng - SINGAPORE_BOUNDS.minLng) / cellSizeDegrees);

    const lngToIdx = (lng: number) => Math.floor((lng - SINGAPORE_BOUNDS.minLng) / cellSizeDegrees);
    const latToIdx = (lat: number) => Math.floor((lat - SINGAPORE_BOUNDS.minLat) / cellSizeDegrees);

    // Initialize the 2D grid
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const flattenedIdx = row * cols + col;
            const minLng = SINGAPORE_BOUNDS.minLng + col * cellSizeDegrees;
            const maxLng = minLng + cellSizeDegrees;
            const minLat = SINGAPORE_BOUNDS.minLat + row * cellSizeDegrees;
            const maxLat = minLat + cellSizeDegrees;

            const centerLng = (minLng + maxLng) / 2;
            const centerLat = (minLat + maxLat) / 2;

            gridCells.push({
                minLng,
                maxLng,
                minLat,
                maxLat,
                centerLng,
                centerLat,
                weight: 0,
                stationCount: 0,
                averageLoad: 0,
                totalPowerConsumed: 0, // Initialize total power consumed
            });
        }
    }

    stations.forEach((station) => {
        const longitude = station.charger.longitude;
        const latitude = station.charger.latitude;

        // Determine the grid cell for this station
        const cellX = Math.floor(longitude / cellSizeDegrees);
        const cellY = Math.floor(latitude / cellSizeDegrees);
        const cellKey = `${cellX},${cellY}`;

        const c = lngToIdx(longitude);
        const r = latToIdx(latitude);

        const cellIndex = r * cols + c;
        const currCell = gridCells[cellIndex];

        if (currCell) {
            currCell.weight += station.status.load_level;
            currCell.stationCount++;
            currCell.totalPowerConsumed += station.status.load_level * Number(station.charger.charging_speed); // Accumulate total power consumed
        }
    });

    for (const cell of gridCells) {
        if (cell.stationCount > 0) {
            cell.averageLoad = cell.weight / cell.stationCount;
        }
    }

    return gridCells;
}
