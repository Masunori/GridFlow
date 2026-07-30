"use client";

import { getChargingStationStatusesInBoundingBox, getRecommendedChargers } from "@/lib/api/client";
import { debounce } from "@/lib/debounce";
import type { ChargerStationCluster, ChargerStationPoint, ChargerStatusWithStationResponse, ChargingStationStatusResponse, RecommendedStationResponse } from "@/lib/types/chargers";
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from "react";
import { clusterStations } from "../utils/cluster";

const status_to_text_status = {
    available: "Available",
    moderate_load: "Moderate Load",
    high_load: "High Load",
    full: "Full",
    offline: "Offline"
};

const SINGAPORE_BOUNDS = {
    minLng: 103.596,
    maxLng: 104.4309,
    minLat: 1.1443,
    maxLat: 1.4835,
};

type StatusTheme = {
	color: string;
	glow: string;
	label: string;
};

const statusThemes: Record<ChargingStationStatusResponse["status"], StatusTheme> = {
    available: {
        color: "#22c55e", // Bright green - clearly available
        glow: "rgba(34, 197, 94, 0.50)",
        label: "Available",
    },
    moderate_load: {
        color: "#3b82f6", // Bright blue - neutral, in use but fine
        glow: "rgba(59, 130, 246, 0.45)",
        label: "Moderate load",
    },
    high_load: {
        color: "#eab308", // Yellow - busy, attention needed
        glow: "rgba(234, 179, 8, 0.50)",
        label: "High load",
    },
    full: {
        color: "#ef4444", // Bright red - full, no availability
        glow: "rgba(239, 68, 68, 0.55)",
        label: "Full",
    },
    offline: {
        color: "#1f2937", // Dark gray - clearly disconnected
        glow: "rgba(31, 41, 55, 0.30)",
        label: "Offline",
    },
};

const CENTER_OF_SINGAPORE = [103.8198, 1.3521];

export default function MapAndInfo() {
    const [stationPointInfo, setStationPointInfo] = useState<ChargerStationPoint | null>(null);
    const [bestStations, setBestStations] = useState<RecommendedStationResponse[] | null>(null);

    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);
    const currentLocation = useRef<maplibregl.LngLatLike | null>(null);
    const stationMarkers = useRef<maplibregl.Marker[]>([]);
    const latestRequestId = useRef(0);
    const [showRecenterButton, setShowRecenterButton] = useState(false);

    const createBounds = (center: maplibregl.LngLatLike) => {
        const lngLat = maplibregl.LngLat.convert(center);
        const longitudeDelta = 0.24;
        const latitudeDelta = 0.16;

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

    useEffect(() => {
        if (map.current) return; // Initialize map only once
        if (mapContainer.current === null) return;

        let cancelled = false;
        const fallbackCenter: maplibregl.LngLatLike = [103.8198, 1.3521];
        const clearStationMarkers = () => {
            stationMarkers.current.forEach((marker) => marker.remove());
            stationMarkers.current = [];
        };

        const createStationMarker = (point: ChargerStationPoint) => {
            const theme = statusThemes[point.status];

            const markerElement = document.createElement("button");
            markerElement.type = "button";
            markerElement.title = `${point.chargers.length} chargers - ${theme.label}`;
            markerElement.setAttribute("aria-label", `${point.ev_cp_id} - ${theme.label}`);
            markerElement.className = "group relative flex h-4 w-4 items-center justify-center rounded-full border border-white/80 shadow-lg transition-transform duration-250 hover:h-6 hover:w-6";
            markerElement.style.backgroundColor = theme.color;
            markerElement.style.boxShadow = `0 0 0 6px ${theme.glow}`;
            markerElement.style.overflow = "hidden";
            markerElement.style.padding = "0";
            markerElement.style.cursor = "pointer";
            markerElement.addEventListener("click", () => {
                setBestStations(null);
                setStationPointInfo(point);
            });

            const pulse = document.createElement("span");
            pulse.className = "absolute h-8 w-8 rounded-full opacity-35 transition-opacity duration-250 group-hover:opacity-60";
            pulse.style.backgroundColor = theme.glow;
            markerElement.appendChild(pulse);

            const popupContent = document.createElement("div");
            popupContent.className = "space-y-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white shadow-2xl";

            const locationLine = document.createElement("div");
            locationLine.className = "text-white/70";
            locationLine.textContent = `${point.street_name ?? "Unknown street"}${point.postal_code ? `, ${point.postal_code}` : ""}`;
            popupContent.appendChild(locationLine);

            const statusLine = document.createElement("div");
            statusLine.className = "font-medium";
            statusLine.textContent = `Status: ${theme.label} (${point.average_load_level}%)`;
            popupContent.appendChild(statusLine);

            const outletsLine = document.createElement("div");
            outletsLine.className = "text-white/100";
            outletsLine.textContent = `Vacant outlets: ${point.total_estimated_outlets - point.total_estimated_occupied_outlets}/${point.total_estimated_outlets}`;
            popupContent.appendChild(outletsLine);

            return new maplibregl.Marker({ element: markerElement, anchor: "center" })
                .setLngLat([point.longitude as number, point.latitude as number])
                .setPopup(new maplibregl.Popup({ offset: 16, closeButton: false }).setDOMContent(popupContent));
        };

        const createClusterMarker = (cluster: ChargerStationCluster) => {
            const markerElement = document.createElement("button");
            markerElement.type = "button";
            markerElement.title = `Cluster of ${cluster.cluster_size} stations`;
            markerElement.setAttribute("aria-label", `Cluster of ${cluster.cluster_size} stations`);
            markerElement.className = "group relative flex h-6 w-6 items-center justify-center rounded-full border border-white/80 shadow-lg transition-transform duration-250 hover:h-8 hover:w-8";
            markerElement.style.backgroundColor = cluster.average_load_level > 85 
                ? "#ef4444" 
                : cluster.average_load_level > 60 
                ? "#eab308" 
                : cluster.average_load_level > 35 
                ? "#3b82f6" 
                : "#22c55e";
            markerElement.style.boxShadow = cluster.average_load_level > 85
                ? "0 0 0 6px rgba(239, 68, 68, 0.55)"
                : cluster.average_load_level > 60
                ? "0 0 0 6px rgba(234, 179, 8, 0.50)"
                : cluster.average_load_level > 35
                ? "0 0 0 6px rgba(59, 130, 246, 0.45)"
                : "0 0 0 6px rgba(34, 197, 94, 0.50)";
            markerElement.style.overflow = "hidden";
            markerElement.style.padding = "0";
            markerElement.style.cursor = "pointer";

            const countLabel = document.createElement("span");
            countLabel.className = "absolute text-xs font-semibold text-slate-950";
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
            averageLoadLine.textContent = `Average load level: ${cluster.average_load_level.toFixed(2)}%`;
            popupContent.appendChild(averageLoadLine);

            const totalOutletsLine = document.createElement("div");
            totalOutletsLine.className = "text-white/100";
            totalOutletsLine.textContent = `Total estimated outlets: ${cluster.total_estimated_occupied_outlets}/${cluster.total_estimated_outlets}`;
            popupContent.appendChild(totalOutletsLine);

            return new maplibregl.Marker({ element: markerElement, anchor: "center" })
                .setLngLat([cluster.average_longitude, cluster.average_latitude])
                .setPopup(new maplibregl.Popup({ offset: 16, closeButton: false }).setDOMContent(popupContent));
        };

        const renderStationMarkers = (stations: ChargerStatusWithStationResponse[], bounds: maplibregl.LngLatBounds) => {
            if (!map.current) return;

            clearStationMarkers();

            const res = clusterStations(stations, {
                minLongitude: bounds.getWest(),
                minLatitude: bounds.getSouth(),
                maxLongitude: bounds.getEast(),
                maxLatitude: bounds.getNorth(),
            }, 500);

            if (res.length > 0 && "cluster_id" in res[0]) {
                (res as ChargerStationCluster[]).forEach((cluster) => {
                    const marker = createClusterMarker(cluster).addTo(map.current as maplibregl.Map);
                    stationMarkers.current.push(marker);
                });
            } else {
                (res as ChargerStationPoint[]).forEach((station) => {
                    const marker = createStationMarker(station).addTo(map.current as maplibregl.Map);
                    stationMarkers.current.push(marker);
                });
            }
        };

        const refreshStations = async () => {
            if (!map.current) return;

            const bounds = map.current.getBounds();
            const requestId = ++latestRequestId.current;

            // alert(`Fetching charger statuses for box size: ${(bounds.getNorth() - bounds.getSouth()).toFixed(4)} lat, ${(bounds.getEast() - bounds.getWest()).toFixed(4)} lng.`);

            const response = await getChargingStationStatusesInBoundingBox(
                bounds.getWest(),
                bounds.getSouth(),
                bounds.getEast(),
                bounds.getNorth(),
            );

            if (requestId !== latestRequestId.current || !map.current) {
                return;
            }

            if (!response.ok || response.data === null) {
                clearStationMarkers();
                return;
            }

            // alert("Station data refreshed successfully, size: " + response.data.length);

            renderStationMarkers(response.data, bounds);
        };

        const debouncedRefreshStations = debounce(() => {
            void refreshStations();
        }, 300);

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
            map.current.on("zoomend", updateRecenterState);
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
            void refreshStations();
        }, 30000); // Refresh every 30 seconds

        return () => {
            cancelled = true;
            debouncedRefreshStations.cancel();
            clearStationMarkers();
            map.current?.remove();
            map.current = null;
            clearInterval(refreshInterval);
        };
    }, []);
    
    async function getOptimalStation() {
        if (!currentLocation.current) {
            alert("Current location is not available. Please allow location access and try again.");
            return;
        }

        const geolocatedCenter: [number, number] = currentLocation.current as [number, number];

        const result = await getRecommendedChargers(geolocatedCenter[0], geolocatedCenter[1]);
        alert(`Fetched ${result.ok && result.data ? result.data.length : 0} recommended charging stations successfully.`);

        if (result.ok && result.data.length > 0) {
            setStationPointInfo(null);
            setBestStations(result.data);
            return result.data
        }
    }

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
            <aside className="z-10 border-b border-white/10 bg-slate-950/65 p-4 backdrop-blur-xl lg:w-[380px] lg:border-b-0 lg:border-r lg:p-6 grid grid-rows-[auto_1fr]">
                <button 
                    className="w-full py-3 px-4 rounded-full text-white/90 hover:text-white transition border border-cyan-400/30 hover:border-cyan-400/60 
                                cursor-pointer bg-gradient-to-r from-cyan-500/20 to-blue-500/20 hover:from-cyan-500/30 hover:to-blue-500/30 backdrop-blur-sm 
                                shadow-lg shadow-cyan-500/10 hover:shadow-cyan-500/25 mb-4"
                    onClick={getOptimalStation}
                >
                    Search Optimal Charging Station
                </button>
                {
                    !stationPointInfo && !bestStations && (
                        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/20 h-full">
                            Click on a charging station marker to view its status and details. 
                        </div>
                    )
                }
                {
                    stationPointInfo && (
                        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/20 overflow-y-auto max-h-[calc(100vh-180px)] scrollbar-hidden">
                            <h1 className="text-xl font-bold ml-2">{stationPointInfo.street_name}, {stationPointInfo.postal_code}</h1>
                            <div className="ml-2 mt-4 mb-4">
                                <h2 className="text-xl font-bold mt-1 mb-1">Status</h2>
                                <ul>
                                    <li><b>General Status</b>: {status_to_text_status[stationPointInfo.status] || stationPointInfo.status}</li>
                                    <li><b>{stationPointInfo.is_peak_period ? "" : "Off-"}Peak Period</b></li>
                                    <li><b>Load Level</b>: {stationPointInfo.average_load_level}%</li>
                                    <li><b>Estimated Occupied Outlets</b>: {stationPointInfo.total_estimated_occupied_outlets} / {stationPointInfo.total_estimated_outlets}</li>
                                    <li><b>Publicly Accessible</b>: {stationPointInfo.is_publicly_accessible ? "Yes" : "No"}</li>
                                </ul>
                            </div>
                            <div className="ml-2 mt-4 mb-4">
                                <h2 className="text-xl font-bold mt-2 mb-2">List of Chargers</h2>
                                <ul>
                                    {stationPointInfo.chargers.map((charger, index) => (
                                        <li 
                                            key={index} 
                                            className={`rounded-[1.75rem] border-2 ${statusToBorderColor[charger.status.status] || "border-white/10"} ${statusToBackgroundColor[charger.status.status] || "bg-white/5"} p-5 shadow-2xl shadow-black/20 mt-4 mb-4`}
                                        >
                                            <p className="text-lg font-bold ml-2">{charger.charger.ev_cp_id}</p>
                                            <p className="ml-2">{charger.charger.plug_type || "Unknown"} - {charger.charger.charging_speed + " kW" || "Unknown"}</p>
                                            <p className="ml-2"><b>Status</b>: {status_to_text_status[charger.status.status] || charger.status.status}</p>
                                            <p className="ml-2"><b>Vacant Outlets</b>: {charger.status.estimated_total_outlets - charger.status.estimated_occupied_outlets} / {charger.status.estimated_total_outlets}</p>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    )
                }
                {
                    bestStations && (
                        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/20 overflow-y-auto max-h-[calc(100vh-180px)] scrollbar-hidden">
                            <h1 className="text-xl font-bold ml-2">Recommended Charging Stations</h1>
                            <div className="ml-2 mt-4 mb-4">
                                <ul>
                                    {bestStations.slice(0, 5).map((station, index) => (
                                        <li 
                                            key={index} 
                                            className={`rounded-[1.75rem] border-2 ${statusToBorderColor[station.status.status] || "border-white/10"} ${statusToBackgroundColor[station.status.status] || "bg-white/5"} p-5 pb-0 shadow-2xl shadow-black/20 mt-4 mb-4`}
                                        >
                                            <p className="text-lg font-bold ml-2">{station.charger.ev_cp_id}</p>
                                            <p className="ml-2">{station.charger.street_name}, {station.charger.postal_code}</p>
                                            <p className="ml-2"><b>Status</b>: {status_to_text_status[station.status.status] || station.status.status}</p>
                                            <p className="ml-2"><b>Score</b>: {station.estimated_time.score.toFixed(2)}</p>
                                            <br />
                                            <p className="ml-2">{station.charger.plug_type} - {station.charger.charging_speed} kW</p>
                                            <p className="ml-2"><b>Est. Drive Time</b>: {station.estimated_time.driving_time_minutes} minutes</p>
                                            <p className="ml-2"><b>Est. Queue Time</b>: {station.estimated_time.queue_time_minutes} minutes</p>
                                            <p className="ml-2"><b>Est. Charge Time</b>: {station.estimated_time.charging_time_minutes} minutes</p>
                                            <p className="ml-2"><b>Total Est. Time</b>: {station.estimated_time.total_time_minutes} minutes</p>
                                            <p className="ml-2"><b>Est. Cost per kWh</b>: ${station.estimated_time.cost_per_kwh.toFixed(2)}</p>
                                            <a 
                                                href={`https://www.google.com/maps/dir/?api=1&destination=${station.charger.latitude},${station.charger.longitude}`} 
                                                className="w-full py-3 px-4 rounded-full text-white/90 hover:text-white transition border border-cyan-400/30 
                                                    hover:border-cyan-400/60 cursor-pointer bg-gradient-to-r from-cyan-500/20 to-blue-500/20 hover:from-cyan-500/30 
                                                    hover:to-blue-500/30 backdrop-blur-sm shadow-lg shadow-cyan-500/10 hover:shadow-cyan-500/25 mb-4 
                                                    inline-flex items-center justify-center gap-2 no-underline mt-4"
                                            >
                                                Direction
                                            </a>
                                        </li>
                                    ))}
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

                        <div className="pointer-events-none absolute left-4 top-4 z-20 rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-xs text-white/75 shadow-lg backdrop-blur-md">
                            <div className="mb-2 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-cyan-100">
                                Station status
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

                        {showRecenterButton ? (
                            <button
                                type="button"
                                onClick={recenterMap}
                                className="absolute bottom-4 left-45 z-20 rounded-full border border-cyan-200/30 bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 shadow-xl shadow-cyan-950/30 backdrop-blur-md transition hover:bg-cyan-200"
                            >
                                Re-center
                            </button>
                        ) : null}

                        <p className="absolute bottom-4 left-4 z-20 rounded-full border border-cyan-200/30 bg-cyan-300/30 px-5 py-3 text-sm font-semibold text-slate-950 shadow-xl shadow-cyan-950/30 backdrop-blur-md transition">
                            {currentLocation.current ? `${(currentLocation.current as [number, number])[1].toFixed(4)}, ${(currentLocation.current as [number, number])[0].toFixed(4)}` : "Unknown"}
                        </p>
                    </div>

                    <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,_rgba(5,10,18,0.15)_0%,_rgba(5,10,18,0.45)_100%)]" />
                </div>
            </div>
        </section>
    )
}