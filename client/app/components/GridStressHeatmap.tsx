"use client";

import { getGridCapacityData, getGridCapacityWithHistory } from "@/lib/api/client";
import { debounce } from "@/lib/debounce";
import { GridCapacityResponse, GridCapacityWithHistoryResponse, GridCluster } from "@/lib/types/grid";
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { clusterGrids } from "../utils/cluster";
import { ExponentialTimeSlider } from "./ExponentialTimeSlider";
import { HistoricalChart, HistoricalChartDataPoint } from "./HistoricalChart";

const SINGAPORE_BOUNDS = {
    minLng: 103.6,  // 103.596
    maxLng: 104, // 104.4309
    minLat: 1.24,   // 1.1443
    maxLat: 1.48,   // 1.4835
};

type StatusTheme = {
    color: string;
    glow: string;
    label: string;
    heatmapWeight: number; // Add weight for heatmap intensity
};

type UtilityLevel = "unknown" | "low" | "medium" | "high" | "critical";

function utilityLevelToText(utility: number): UtilityLevel {
    if (utility < 0) return "unknown";
    if (utility < 35) return "low";
    if (utility < 60) return "medium";
    if (utility < 85) return "high";
    return "critical";
}

const utilityTextToTextStatus: Record<UtilityLevel, string> = {
    "unknown": "Unknown",
    "low": "Low",
    "medium": "Medium",
    "high": "High",
    "critical": "Critical",
};

const statusThemes: Record<UtilityLevel, StatusTheme> = {
    low: {
        color: "#22c55e", // Bright green - clearly available
        glow: "rgba(34, 197, 94, 0.50)",
        label: "Low",
        heatmapWeight: 0.1, // Low density
    },
    medium: {
        color: "#3b82f6", // Bright blue - neutral, in use but fine
        glow: "rgba(59, 130, 246, 0.45)",
        label: "Moderate",
        heatmapWeight: 0.4,
    },
    high: {
        color: "#eab308", // Yellow - busy, attention needed
        glow: "rgba(234, 179, 8, 0.50)",
        label: "High",
        heatmapWeight: 0.7,
    },
    critical: {
        color: "#ef4444", // Bright red - full, no availability
        glow: "rgba(239, 68, 68, 0.55)",
        label: "Critical",
        heatmapWeight: 1.0, // Highest density
    },
    unknown: {
        color: "#1f2937", // Dark gray - clearly disconnected
        glow: "rgba(31, 41, 55, 0.30)",
        label: "Unknown",
        heatmapWeight: 0.0, // Unknown stations shouldn't contribute to heat
    },
};

const utilityLevels: Record<UtilityLevel, { color: string; description: string, glow: string, pct?: string }> = {
    "unknown": {
        color: 'rgba(0, 0, 0, 0.05)',
        glow: 'rgba(0, 0, 0, 0.05)',    
        description: 'Unknown',
    },
    "low": {
        color: 'rgba(34, 197, 94, 1)',
        glow: 'rgba(34, 197, 94, 0.50)',
        description: 'Low',
        pct: '0-35%',
    },
    "medium": {
        color: 'rgba(59, 130, 246, 1)',
        glow: 'rgba(59, 130, 246, 0.45)',
        description: 'Medium',
        pct: '35-60%',
    },
    "high": {
        color: 'rgba(234, 179, 8, 1)',
        glow: 'rgba(234, 179, 8, 0.50)',
        description: 'High',
        pct: '60-85%',
    },
    "critical": {
        color: 'rgba(239, 68, 68, 1)',
        glow: 'rgba(239, 68, 68, 0.55)',
        description: 'Critical',
        pct: '85-100%',
    },
}

const CENTER_OF_SINGAPORE = [103.8198, 1.3521];

export default function GridStressHeatmap() {
    const [gridAtStationPointInfo, setGridAtStationPointInfo] = useState<GridCapacityResponse | null>(null);
    const [showHeatmap, setShowHeatmap] = useState(false); // Toggle between markers and heatmap

    const heatmapCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const heatmapContainerRef = useRef<HTMLDivElement | null>(null);
    const animationFrameRef = useRef<number | null>(null);

    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);
    const currentLocation = useRef<maplibregl.LngLatLike | null>(null);
    
    const stationMarkers = useRef<maplibregl.Marker[]>([]);

    const latestRequestId = useRef(0);
    const [showRecenterButton, setShowRecenterButton] = useState(false);
    const currentStations = useRef<GridCapacityResponse[]>([]); // Store for heatmap updates

    const [gridCellSize, setGridCellSize] = useState(1); // Default grid cell size in km
    const [localGridCellSize, setLocalGridCellSize] = useState(1); // Local state for slider control


    const [selectedCellHistory, setSelectedCellHistory] = useState<GridCapacityWithHistoryResponse | null>(null);
    const [selectedCellHistoryData, setSelectedCellHistoryData] = useState<HistoricalChartDataPoint[] | null>(null);
    const [selectedCellHistoryTimeRange, setSelectedCellHistoryTimeRange] = useState(24); // Default to 24 hours
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);

    const handleCellClick = useCallback(async (postalCode: string) => {
        try {
            setIsLoadingHistory(true);
            const response = await getGridCapacityWithHistory(
                postalCode, 
                Math.floor(selectedCellHistoryTimeRange), 
                Math.max(1, selectedCellHistoryTimeRange / 3600)
            ); // Ensure intervals are at least 1 minute, and there are at most 3600 intervals (for performance)

            if (response.ok && response.data) {
                setSelectedCellHistory(response.data);
                setSelectedCellHistoryData(response.data.history.map((entry) => ({
                    timestamp: entry.timestamp,
                    stress: entry.capacity_utilization_percent,
                    activeSessions: Math.min(entry.estimated_ev_count, response.data.grid_info.charger_count)
                })));
            }
        } catch (error) {
            console.error("Error fetching grid capacity with history:", error);
        } finally {
            setIsLoadingHistory(false);
        }

    }, [setSelectedCellHistoryData, setIsLoadingHistory]);

    const refetchCellHistory = useCallback(async () => {
        if (selectedCellHistory) {
            try {
                const response = await getGridCapacityWithHistory(
                    selectedCellHistory.grid_info.postal_code,
                    Math.floor(selectedCellHistoryTimeRange),
                    Math.max(1, selectedCellHistoryTimeRange / 3600)
                );
            
                if (response.ok && response.data) {
                    setSelectedCellHistory(response.data);
                    setSelectedCellHistoryData(response.data.history.map((entry) => ({
                        timestamp: entry.timestamp,
                        stress: entry.capacity_utilization_percent,
                        activeSessions: Math.min(entry.estimated_ev_count, response.data.grid_info.charger_count)
                    })));
                }
            } catch (error) {
                console.error("Error refetching grid capacity with history:", error);
            }
        }
    }, [selectedCellHistory, selectedCellHistoryTimeRange]);

    const debouncedRefetchCellHistory = useMemo(() => debounce(refetchCellHistory, 500), [refetchCellHistory]);

    useEffect(() => {
        debouncedRefetchCellHistory();
    }, [selectedCellHistoryTimeRange]);

    const handleGridCellSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newSize = parseFloat(e.target.value);
        setLocalGridCellSize(newSize);
        // debounce(() => setGridCellSize(newSize), 200)(); // Debounced update for heatmap
        setGridCellSize(newSize); // Immediate update for now; can be debounced if needed
    };

    const createBounds = (center: maplibregl.LngLatLike) => {
        const lngLat = maplibregl.LngLat.convert(center);
        const longitudeDelta = 0.225;
        const latitudeDelta = 0.15;

        return new maplibregl.LngLatBounds(
            [lngLat.lng - longitudeDelta, lngLat.lat - latitudeDelta],
            [lngLat.lng + longitudeDelta, lngLat.lat + latitudeDelta],
        );
    };

    const updateRecenterState = () => {
        if (!map.current || !currentLocation.current) {
            setShowRecenterButton(false);
            return;
        }

        const center = map.current.getCenter();
        const target = maplibregl.LngLat.convert(currentLocation.current);
        const distance = center.distanceTo(target);

        setShowRecenterButton(distance > 150);
    };

    const recenterMap = () => {
        if (!map.current || !currentLocation.current) return;

        map.current.setMaxBounds(createBounds(currentLocation.current));

        map.current.flyTo({
            center: currentLocation.current,
            zoom: Math.max(map.current.getZoom(), 13),
            essential: true,
        });
    };

    const clearStationMarkers = () => {
        stationMarkers.current.forEach((marker) => marker.remove());
        stationMarkers.current = [];
    };

    const createGridMarker = useCallback((grid: GridCapacityResponse) => {
        const theme = statusThemes[utilityLevelToText(grid.capacity_utilization_percent)];

        const markerElement = document.createElement("button");
        markerElement.type = "button";
        markerElement.title = `${grid.current_load_kw} kW / ${grid.contracted_capacity_kw} kW (${grid.capacity_utilization_percent.toFixed(1)}%)`;
        markerElement.setAttribute("aria-label", `${grid.postal_code} - ${theme.label}`);
        markerElement.className = "group relative flex h-4 w-4 items-center justify-center rounded-full border border-white/80 shadow-lg transition-transform duration-250 hover:h-6 hover:w-6";
        markerElement.style.backgroundColor = theme.color;
        markerElement.style.boxShadow = `0 0 0 6px ${theme.glow}`;
        markerElement.style.overflow = "hidden";
        markerElement.style.padding = "0";
        markerElement.style.cursor = "pointer";
        markerElement.style.display = showHeatmap ? "none" : "block"; // Initially hidden; will be toggled based on view
        markerElement.addEventListener("click", () => {
            setGridAtStationPointInfo(grid);
            handleCellClick(grid.postal_code);

            if (map.current) {
                map.current.flyTo({
                    center: [grid.longitude as number, grid.latitude as number],
                    zoom: Math.max(map.current.getZoom(), 15),
                    essential: true,
                });
            }
        });

        const pulse = document.createElement("span");
        pulse.className = "absolute h-8 w-8 rounded-full opacity-35 transition-opacity duration-250 group-hover:opacity-60";
        pulse.style.backgroundColor = theme.glow;
        markerElement.appendChild(pulse);

        const popupContent = document.createElement("div");
        popupContent.className = "space-y-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white shadow-2xl";

        const locationLine = document.createElement("div");
        locationLine.className = "text-white/70";
        locationLine.textContent = `${grid.street_name ?? "Unknown street"}${grid.postal_code ? `, ${grid.postal_code}` : ""}`;
        popupContent.appendChild(locationLine);

        const statusLine = document.createElement("div");
        statusLine.className = "font-medium";
        statusLine.textContent = `Utilization: ${theme.label} (${grid.capacity_utilization_percent.toFixed(1)}%)`;
        popupContent.appendChild(statusLine);

        const contractedLine = document.createElement("div");
        contractedLine.className = "text-white/100";
        contractedLine.textContent = `Contracted Capacity: ${grid.contracted_capacity_kw.toFixed(1)} kW`;
        popupContent.appendChild(contractedLine);

        const currentLoadLine = document.createElement("div");
        currentLoadLine.className = "text-white/100";
        currentLoadLine.textContent = `Current Load: ${grid.current_load_kw.toFixed(1)} kW`;
        popupContent.appendChild(currentLoadLine);

        const availableLine = document.createElement("div");
        availableLine.className = "text-white/100";
        availableLine.textContent = `Available Capacity: ${grid.available_capacity_kw.toFixed(1)} kW`;
        popupContent.appendChild(availableLine);

        return new maplibregl.Marker({ element: markerElement, anchor: "center" })
            .setLngLat([grid.longitude as number, grid.latitude as number])
            .setPopup(new maplibregl.Popup({ offset: 16, closeButton: false }).setDOMContent(popupContent));
    }, [showHeatmap]);

    const createClusterMarker = useCallback((cluster: GridCluster) => {
        const markerElement = document.createElement("button");
        markerElement.type = "button";
        markerElement.title = `Cluster of ${cluster.cluster_size} grid points`;
        markerElement.setAttribute("aria-label", `Cluster of ${cluster.cluster_size} grid points`);
        markerElement.className = "group relative flex h-6 w-6 items-center justify-center rounded-full border border-white/80 shadow-lg transition-transform duration-250 hover:h-8 hover:w-8";

        const utilityPct = cluster.total_contracted_capacity_kw > 0 ? cluster.total_current_load_kw / cluster.total_contracted_capacity_kw * 100 : 0;
        const utilityLevel = utilityLevelToText(utilityPct);

        markerElement.style.backgroundColor = utilityLevel === "critical" 
            ? "#ef4444" 
            : utilityLevel === "high"
            ? "#eab308" 
            : utilityLevel === "medium"
            ? "#3b82f6" 
            : "#22c55e";
        markerElement.style.boxShadow = utilityLevel === "critical"
            ? "0 0 0 6px rgba(239, 68, 68, 0.55)"
            : utilityLevel === "high"
            ? "0 0 0 6px rgba(234, 179, 8, 0.50)"
            : utilityLevel === "medium"
            ? "0 0 0 6px rgba(59, 130, 246, 0.45)"
            : "0 0 0 6px rgba(34, 197, 94, 0.50)";
        markerElement.style.overflow = "hidden";
        markerElement.style.padding = "0";
        markerElement.style.cursor = "pointer";
        markerElement.style.display = showHeatmap ? "none" : "block"; // Initially hidden; will be toggled based on view

        const countLabel = document.createElement("span");
        countLabel.className = "text-xs font-semibold text-slate-950";
        countLabel.textContent = String(cluster.cluster_size);
        countLabel.style.color = "#ffffff";
        markerElement.appendChild(countLabel);

        const popupContent = document.createElement("div");
        popupContent.className = "space-y-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white shadow-2xl";

        const clusterInfoLine = document.createElement("div");
        clusterInfoLine.className = "font-semibold text-cyan-100";
        clusterInfoLine.textContent = `Cluster of ${cluster.cluster_size} stations`;
        popupContent.appendChild(clusterInfoLine);

        const averageLoadLine = document.createElement("div");
        averageLoadLine.className = "font-medium";
        averageLoadLine.textContent = `Utilization percentage: ${utilityPct.toFixed(2)}%`;
        popupContent.appendChild(averageLoadLine);

        const totalContractedLine = document.createElement("div");
        totalContractedLine.className = "text-white/100";
        totalContractedLine.textContent = `Total Contracted Capacity: ${cluster.total_contracted_capacity_kw.toFixed(1)} kW`;
        popupContent.appendChild(totalContractedLine);

        const totalCurrentLoadLine = document.createElement("div");
        totalCurrentLoadLine.className = "text-white/100";
        totalCurrentLoadLine.textContent = `Total Current Load: ${cluster.total_current_load_kw.toFixed(1)} kW`;
        popupContent.appendChild(totalCurrentLoadLine);

        const totalAvailableLine = document.createElement("div");
        totalAvailableLine.className = "text-white/100";
        totalAvailableLine.textContent = `Total Available Capacity: ${cluster.total_available_capacity_kw.toFixed(1)} kW`;
        popupContent.appendChild(totalAvailableLine);

        return new maplibregl.Marker({ element: markerElement, anchor: "center" })
            .setLngLat([cluster.average_longitude, cluster.average_latitude])
            .setPopup(new maplibregl.Popup({ offset: 16, closeButton: false }).setDOMContent(popupContent));
    }, [showHeatmap]);

    const renderStationMarkers = (stations: GridCapacityResponse[], bounds: maplibregl.LngLatBounds) => {
        if (!map.current) return;

        clearStationMarkers();

        const res = clusterGrids(stations, {
            minLongitude: bounds.getWest(),
            minLatitude: bounds.getSouth(),
            maxLongitude: bounds.getEast(),
            maxLatitude: bounds.getNorth(),
        }, 500);

        if (res.length > 0 && "cluster_id" in res[0]) {
            (res as GridCluster[]).forEach((cluster) => {
                const marker = createClusterMarker(cluster).addTo(map.current as maplibregl.Map);
                stationMarkers.current.push(marker);
            });
        } else {
            (res as GridCapacityResponse[]).forEach((station) => {
                const marker = createGridMarker(station).addTo(map.current as maplibregl.Map);
                stationMarkers.current.push(marker);
            });
        }
    };

    // useEffect(() => {
    //     if (!map.current) return; // Ensure map is initialized

    //     const mapObj = map.current;

    //     const container = document.createElement("div");
    //     container.style.position = "absolute";
    //     container.style.top = "0";
    //     container.style.left = "0";
    //     container.style.width = "100%";
    //     container.style.height = "100%";
    //     container.style.pointerEvents = "none";
    //     container.style.zIndex = "10"; // Ensure it's above the map but below other UI elements
    //     container.style.overflow = "hidden"; // Prevent overflow issues
    //     heatmapContainerRef.current = container;

    //     const canvas = document.createElement("canvas");
    //     canvas.style.width = canvas.width + 'px';
    //     canvas.style.height = canvas.height + 'px';
    //     canvas.style.position = "absolute";
    //     canvas.style.top = "0";
    //     canvas.style.left = "0";
    //     canvas.width = mapObj.getCanvas().width;
    //     canvas.height = mapObj.getCanvas().height;
    //     canvas.style.display = showHeatmap ? "block" : "none"; // Initially hidden; will be toggled based on view

    //     heatmapCanvasRef.current = canvas;

    //     container.appendChild(canvas);

    //     const mapContainer = mapObj.getContainer();
    //     mapContainer.style.position = "relative"; // Ensure the map container is positioned for absolute children
    //     mapContainer.appendChild(container);

    //     const resizeObserver = new ResizeObserver(() => {
    //         if (heatmapCanvasRef.current && map.current) {
    //             const canvas = heatmapCanvasRef.current;
    //             const mapCanvas = map.current.getCanvas();

    //             canvas.width = mapCanvas.width;
    //             canvas.height = mapCanvas.height;

    //             canvas.style.width = mapCanvas.width + 'px';
    //             canvas.style.height = mapCanvas.height + 'px';
                
    //             if (showHeatmap) {
    //                 drawHeatmap(currentStations.current);
    //             }
    //         }
    //     });
    //     resizeObserver.observe(mapObj.getCanvas());

    //     return () => {
    //         resizeObserver.disconnect();
    //         if (animationFrameRef.current) {
    //             cancelAnimationFrame(animationFrameRef.current);
    //         }
    //         container.remove();
    //         heatmapCanvasRef.current = null;
    //         heatmapContainerRef.current = null;
    //     }
    // }, [map.current, showHeatmap]);

    // const drawHeatmap = useCallback((stations: ChargerStatusWithStationResponse[]) => {
    //     const canvas = heatmapCanvasRef.current;

    //     if (!canvas) return;

    //     const mapObj = map.current;

    //     if (!mapObj) {
    //         const ctx = canvas.getContext("2d");
    //         if (ctx) {
    //             ctx.clearRect(0, 0, canvas.width, canvas.height);
    //         }

    //         return;
    //     };

    //     console.log('Map canvas:', mapObj.getCanvas().width, mapObj.getCanvas().height);
    //     console.log('Overlay canvas:', canvas.width, canvas.height);
    //     console.log('Overlay CSS:', canvas.style.width, canvas.style.height);

    //     const cells = generateGridHeatmap(stations, { cellSizeKm: gridCellSize });

    //     const ctx = canvas.getContext("2d", { alpha: true });
    //     if (!ctx) return;

    //     ctx.clearRect(0, 0, canvas.width, canvas.height);

    //     cells.forEach((cell) => {
    //         const ne = mapObj.project([cell.maxLng, cell.maxLat]);
    //         const sw = mapObj.project([cell.minLng, cell.minLat]);

    //         const x = Math.min(ne.x, sw.x);
    //         const y = Math.min(ne.y, sw.y);
    //         const width = Math.abs(ne.x - sw.x);
    //         const height = Math.abs(ne.y - sw.y);

    //         const color = cell.averageLoad === 0
    //             ? utilityLevels["unknown"].color // Transparent for no data
    //             : cell.averageLoad < 35
    //             ? utilityLevels["low"].color
    //             : cell.averageLoad < 60
    //             ? utilityLevels["medium"].color
    //             : cell.averageLoad < 85
    //             ? utilityLevels["high"].color
    //             : utilityLevels["critical"].color;

    //         // const opacity = cell.stationCount > 0 ? Math.min(0.8, cell.stationCount / 10) : 0.5; // Adjust opacity based on station count
    //         const opacity = 0.25 + 0.0833 * Math.min(Math.log(cell.stationCount + 1) / Math.log(2), 9); // Adjust opacity based on station count

    //         ctx.fillStyle = color;
    //         ctx.globalAlpha = opacity;
    //         ctx.fillRect(x, y, width, height);

    //         ctx.textAlign = "center";
    //         ctx.textBaseline = "middle";
    //         ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    //         ctx.font = "12px Arial";
            
    //         if (cell.stationCount > 0 && gridCellSize >= 1.5) {
    //             ctx.fillText(`${cell.averageLoad.toFixed(1)}%`, x + width / 2, y + height / 2);
    //         }
    //     });

    //     ctx.globalAlpha = 1.0;
    // }, [gridCellSize, showHeatmap]);

    // const debouncedDrawHeatmap = useCallback(debounce((stations: ChargerStatusWithStationResponse[]) => {
    //     if (animationFrameRef.current) {
    //         cancelAnimationFrame(animationFrameRef.current);
    //     }

    //     animationFrameRef.current = requestAnimationFrame(() => {
    //         drawHeatmap(stations);
    //         animationFrameRef.current = null;
    //     });
    // }, 20), [drawHeatmap]);

    const refreshStations = useCallback(async () => {
        if (!map.current) return;

        const bounds = map.current.getBounds();
        const requestId = ++latestRequestId.current;

        const response = await getGridCapacityData(
            bounds.getWest(),
            bounds.getSouth(),
            bounds.getEast(),
            bounds.getNorth(),
        );

        if (requestId !== latestRequestId.current || !map.current) {
            alert("Request ID mismatch or map not initialized. Ignoring this response.");
            return;
        }

        if (!response.ok || response.data === null) {
            alert("Failed to fetch grid capacity data. Please try again later.");
            clearStationMarkers();
            return;
        }

        currentStations.current = response.data.postal_codes;
        renderStationMarkers(response.data.postal_codes, bounds);
        // debouncedDrawHeatmap(response.data.postal_codes);
    }, [renderStationMarkers]);

    const refreshStationsRef = useRef(refreshStations);

    useEffect(() => {
        refreshStationsRef.current = refreshStations;
    }, [refreshStations]);

    const debouncedRefreshStations = useCallback(debounce(() => {
        refreshStationsRef.current();
    }, 300), []);

    // useEffect(() => {
    //     if (showHeatmap && currentStations.current.length > 0 && map.current) {
    //         debouncedDrawHeatmap(currentStations.current);
    //     }
    // }, [gridCellSize, showHeatmap, debouncedDrawHeatmap]);

    useEffect(() => {
        if (map.current) return; // Initialize map only once
        if (mapContainer.current === null) return;

        let cancelled = false;
        const fallbackCenter: maplibregl.LngLatLike = [103.8198, 1.3521];

        const showMapAtCenter = (center: maplibregl.LngLatLike) => {
            currentLocation.current = center;

            map.current = new maplibregl.Map({
                container: mapContainer.current as HTMLDivElement,
                style: "https://www.onemap.gov.sg/maps/json/raster/mbstyle/Default.json",
                center,
                zoom: 14,
                maxBounds: createBounds(center),
            });

            map.current.addControl(new maplibregl.NavigationControl(), "top-right");
            map.current.on("move", debouncedRefreshStations);
            map.current.on("moveend", updateRecenterState);
            map.current.on("zoomend", () => {
                updateRecenterState();
                // drawHeatmap(currentStations.current);
            });
            map.current.once("load", () => {
                updateRecenterState();
                debouncedRefreshStations();
            });
        };

        showMapAtCenter(fallbackCenter);

        if (!navigator.geolocation) {
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                if (cancelled || !map.current) return;

                const geolocatedCenter: maplibregl.LngLatLike = [position.coords.longitude, position.coords.latitude];
                
                if (
                    geolocatedCenter[0] < SINGAPORE_BOUNDS.minLng || 
                    geolocatedCenter[0] > SINGAPORE_BOUNDS.maxLng ||
                    geolocatedCenter[1] < SINGAPORE_BOUNDS.minLat ||
                    geolocatedCenter[1] > SINGAPORE_BOUNDS.maxLat
                ) {
                    geolocatedCenter[0] = CENTER_OF_SINGAPORE[0];
                    geolocatedCenter[1] = CENTER_OF_SINGAPORE[1];
                }

                currentLocation.current = geolocatedCenter;
                map.current.setMaxBounds(createBounds(geolocatedCenter));
                map.current.flyTo({
                    center: geolocatedCenter,
                    zoom: Math.max(map.current.getZoom(), 5),
                    essential: true,
                });
                updateRecenterState();
                debouncedRefreshStations();
            },
            () => {
                if (cancelled) return;
            },
            {
                enableHighAccuracy: true,
                timeout: 8000,
                maximumAge: 60000,
            },
        );

        const refreshInterval = setInterval(() => {
            void refreshStationsRef.current();
        }, 30000); // Refresh every 30 seconds

        return () => {
            cancelled = true;
            debouncedRefreshStations.cancel();
            clearStationMarkers();

            map.current = null;
            clearInterval(refreshInterval);
        };
    }, []);
    
    // NEW: Toggle between heatmap and markers
    const toggleView = () => {
        const newShowHeatmap = !showHeatmap;
        setShowHeatmap(newShowHeatmap);

        if (map.current) {
            // Markers: hidden when heatmap is on
            stationMarkers.current.forEach(marker => {
            marker.getElement().style.display = newShowHeatmap ? 'none' : 'block';
        });

        // Canvas: visible when heatmap is on
        const canvas = heatmapCanvasRef.current;
        if (canvas) {
            canvas.style.display = newShowHeatmap ? 'block' : 'none';
        }

        // // If switching to heatmap, draw it immediately (no need to wait for drag)
        // if (newShowHeatmap) {
        //     drawHeatmap(currentStations.current);
        // }
    }
    };

    const statusToBorderColor = {
        available: "border-emerald-400",
        moderate_load: "border-blue-400",
        high_load: "border-yellow-200",
        full: "border-red-600",
        offline: "border-gray-400",
    }

    const statusToBackgroundColor = {
        available: "bg-emerald-800",
        moderate_load: "bg-blue-800",
        high_load: "bg-yellow-700",
        full: "bg-red-900",
        offline: "bg-gray-800",
    }

    return (
        <section className="relative flex flex-1 flex-col-reverse lg:flex-row">
            <aside className="z-10 border-b border-white/10 bg-slate-950/65 p-4 backdrop-blur-xl lg:w-[380px] lg:border-b-0 lg:border-r lg:p-6 grid grid-rows-[auto_auto_1fr] gap-4">
                {/* NEW: View toggle button */}
                {/* <button 
                    className="w-full py-2 px-4 rounded-full text-white/80 hover:text-white transition border border-purple-400/30 hover:border-purple-400/60 
                                cursor-pointer bg-gradient-to-r from-purple-500/20 to-pink-500/20 hover:from-purple-500/30 hover:to-pink-500/30 
                                backdrop-blur-sm shadow-lg shadow-purple-500/10 hover:shadow-purple-500/25 text-sm"
                    onClick={toggleView}
                >
                    {showHeatmap ? '🔵 Show Stations' : '🔥 Show Heatmap'}
                </button> */}
                <div className="p-4 rounded-[1.75rem]  border border-white/10 bg-white/5 space-y-3">
                    <div className="flex items-center justify-between">
                        <label 
                            htmlFor="grid-cell-size" 
                            className="text-lg font-medium text-white/80"
                        >
                            Grid Resolution
                        </label>
                        <span className="text-sm font-semibold text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-full">
                            {localGridCellSize.toFixed(1)} km
                        </span>
                    </div>
                    
                    <div className="relative pt-1">
                        <input
                            id="grid-cell-size"
                            type="range"
                            min="0.1"
                            max="5"
                            step="0.1"
                            value={localGridCellSize}
                            onChange={handleGridCellSizeChange}
                            className="
                                w-full h-1.5 bg-slate-700 appearance-none cursor-pointer transition-all accent-cyan-400
                                [&::-webkit-slider-thumb]:appearance-none
                                [&::-webkit-slider-thumb]:w-4
                                [&::-webkit-slider-thumb]:h-4
                                [&::-webkit-slider-thumb]:rounded-full
                                [&::-webkit-slider-thumb]:bg-cyan-400
                                [&::-webkit-slider-thumb]:cursor-pointer
                                [&::-webkit-slider-thumb]:shadow-lg
                                [&::-webkit-slider-thumb]:shadow-cyan-400/30
                                [&::-webkit-slider-thumb]:border-2
                                [&::-webkit-slider-thumb]:border-white/20
                                [&::-webkit-slider-thumb]:transition-all
                                [&::-webkit-slider-thumb]:hover:scale-110
                                [&::-webkit-slider-thumb]:hover:shadow-cyan-400/50
                                [&::-moz-range-thumb]:w-4
                                [&::-moz-range-thumb]:h-4
                                [&::-moz-range-thumb]:rounded-full
                                [&::-moz-range-thumb]:bg-cyan-400
                                [&::-moz-range-thumb]:cursor-pointer
                                [&::-moz-range-thumb]:border-2
                                [&::-moz-range-thumb]:border-white/20
                            "
                        />
                        
                        {/* Tick marks */}
                        <div className="flex justify-between px-0.5 mt-1">
                            <span className="text-[10px] text-white/30">Fine</span>
                            <span className="text-[10px] text-white/30">Balanced</span>
                            <span className="text-[10px] text-white/30">Coarse</span>
                        </div>
                    </div>
                    
                    <div className="flex items-center justify-between text-xs text-white/40 pt-1">
                        <span>More detail</span>
                        <span>Better performance</span>
                    </div>
                </div>
                <ExponentialTimeSlider 
                    value={selectedCellHistoryTimeRange}
                    onChange={setSelectedCellHistoryTimeRange}
                    minHours={1}
                    maxHours={8760}
                    label="Grid Stress Data Timeframe"
                />
                {
                    !gridAtStationPointInfo && !showHeatmap && (
                        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/20 h-full">
                            Click on a charging station marker to view its status and details. 
                        </div>
                    )
                }
                {
                    showHeatmap && (
                        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/20 h-full">
                            The more charging stations in a square, the more opaque the square will be. 
                        </div>
                    )
                }
                {
                    gridAtStationPointInfo && (
                        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/20 overflow-y-auto max-h-[calc(100vh-340px)] scrollbar-hidden">
                            <h1 className="text-xl font-bold ml-2">{gridAtStationPointInfo.street_name}, {gridAtStationPointInfo.postal_code}</h1>
                            <div className="ml-2 mt-4 mb-4">
                                <h2 className="text-xl font-bold mt-1 mb-1">Status</h2>
                                <ul>
                                    <li className="text-white/60"><b>Utilization Level</b>: {gridAtStationPointInfo.capacity_utilization_percent.toFixed(2)}%</li>
                                    <li className="text-white/60"><b>Utilization Status</b>: {utilityTextToTextStatus[utilityLevelToText(gridAtStationPointInfo.capacity_utilization_percent)]}</li>
                                </ul>
                            </div>
                            <div className="ml-2 mt-4 mb-4">
                                <h2 className="text-xl font-bold mt-1 mb-1">Details</h2>
                                <ul>
                                    <li className="text-white/60"><b>Total Charging Power</b>: {gridAtStationPointInfo.total_charging_power_kw.toFixed(2)} kW</li>
                                    <li className="text-white/60"><b>Contracted Capacity</b>: {gridAtStationPointInfo.contracted_capacity_kw.toFixed(2)} kW</li>
                                    <li className="text-white/60"><b>Current Load</b>: {gridAtStationPointInfo.current_load_kw.toFixed(2)} kW</li>
                                    <li className="text-white/60"><b>Available Capacity</b>: {gridAtStationPointInfo.available_capacity_kw.toFixed(2)} kW</li>
                                    <li className="text-white/60"><b>Charger Count</b>: {gridAtStationPointInfo.charger_count}</li>
                                    <li className="text-white/60"><b>Estimated EV Count</b>: {gridAtStationPointInfo.estimated_ev_count}</li>
                                </ul>
                            </div>
                        </div>
                    )
                }
            </aside>

            <div className="relative flex min-h-[65vh] flex-1 p-4 sm:p-6 lg:min-h-0">
                <div className="absolute inset-4 rounded-[2rem] bg-cyan-400/10 blur-3xl" />
                <div className="relative min-h-[65vh] flex-1 overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/70 shadow-2xl shadow-black/30 backdrop-blur-xl lg:min-h-0">
                    <div className={`relative h-full w-full absolute inset-0`}>
                        <div ref={mapContainer} className="h-full w-full" />

                        {
                            !showHeatmap && (
                                <div className="pointer-events-none absolute left-4 top-4 z-20 rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-xs text-white/75 shadow-lg backdrop-blur-md">
                                    <div className="mb-2 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-cyan-100">
                                        Station power usage
                                    </div>
                                    <div className="space-y-1.5">
                                        {Object.entries(statusThemes).map(([status, theme]) => (
                                            <div key={status} className="flex items-center gap-2">
                                                <span className="h-3 w-3 rounded-full border border-white/80" style={{ backgroundColor: theme.color, boxShadow: `0 0 0 4px ${theme.glow}` }} />
                                                <span>{theme.label}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )
                        }
                        {
                            showHeatmap && (
                                <div className="pointer-events-none absolute left-4 top-4 z-20 rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-xs text-white/75 shadow-lg backdrop-blur-md">
                                    <div className="mb-2 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-cyan-100">
                                        Grid square load levels
                                    </div>
                                    <div className="space-y-1.5">
                                        {Object.entries(utilityLevels).map(([utility, theme]) => (
                                            <div key={utility} className="flex items-center gap-2">
                                                <span className="h-3 w-3 border border-white/80" style={{ backgroundColor: theme.color }} />
                                                <span>{theme.description}</span>
                                                {
                                                    theme.pct && (
                                                        <span className="ml-1 text-white/40">({theme.pct})</span>
                                                    )
                                                }
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )
                        }

                        {showRecenterButton ? (
                            <button
                                type="button"
                                onClick={recenterMap}
                                className="absolute bottom-4 left-4 z-20 rounded-full border border-cyan-200/30 bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 shadow-xl shadow-cyan-950/30 backdrop-blur-md transition hover:bg-cyan-200"
                            >
                                Re-center
                            </button>
                        ) : null}
                    </div>

                    <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,_rgba(5,10,18,0.15)_0%,_rgba(5,10,18,0.45)_100%)]" />
                </div>
            </div>

            {
                selectedCellHistoryData && selectedCellHistory && selectedCellHistoryData.length > 0 && (
                    <div className="fixed top-[10vh] left-[20vw] h-[80vh] w-[35vw] z-1000 bg-radial from-slate-950 from-0% to-slate-700 p-8 rounded-[1.75rem] border border-3 border-white/10 shadow-2xl shadow-black/20 backdrop-blur-xl overflow-y-auto scrollbar-hidden">
                        <h1 className="text-2xl font-bold text-white/90 mb-4">
                            {selectedCellHistory.grid_info.street_name}, {selectedCellHistory.grid_info.postal_code}
                        </h1>
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-xl font-medium text-white/80">
                                Historical Load
                            </h3>
                            <span className="text-lg text-white/40">
                                Last {selectedCellHistoryTimeRange}h
                            </span>
                        </div>
                        
                        {isLoadingHistory 
                            ? (
                                <div className="flex items-center justify-center h-[300px]">
                                    <div className="animate-spin h-8 w-8 border-2 border-cyan-400 border-t-transparent" />
                                </div>
                            ) : (
                                <HistoricalChart 
                                    data={selectedCellHistoryData}
                                    height={400}
                                    threshold={(selectedCellHistory?.grid_info.contracted_capacity_kw || 0) * 0.85}
                                />
                            )
                        }

                        <button 
                            onClick={() => {
                                setSelectedCellHistory(null);
                                setSelectedCellHistoryData(null);
                            }} 
                            className="mt-12 w-full py-2 px-4 rounded-full text-white/80 hover:text-white transition border border-purple-400/30 hover:border-purple-400/60 
                                        cursor-pointer bg-gradient-to-r from-purple-500/20 to-pink-500/20 hover:from-purple-500/30 hover:to-pink-500/30 
                                        backdrop-blur-sm shadow-lg shadow-purple-500/10 hover:shadow-purple-500/25 text-sm"
                        >
                            Close Chart
                        </button>
                    </div>
            )}
        </section>
    )
}