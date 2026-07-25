"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { getChargingStationStatusesInBoundingBox } from "@/lib/api/client";
import type { ChargerStatusWithStationResponse, ChargingStationStatusResponse } from "@/lib/api/types";
import { debounce } from "@/lib/debounce";

type MapProps = {
   	className?: string;
};

type StatusTheme = {
	color: string;
	glow: string;
	label: string;
};

const SINGAPORE_BOUNDS = {
	minLng: 103.6,
	maxLng: 104.1,
	minLat: 1.15,
	maxLat: 1.48,
};

const CENTER_OF_SINGAPORE: maplibregl.LngLatLike = [103.8198, 1.3521];

const statusThemes: Record<ChargingStationStatusResponse["status"], StatusTheme> = {
	available: {
		color: "#22c55e",
		glow: "rgba(34, 197, 94, 0.45)",
		label: "Available",
	},
	moderate_load: {
		color: "#fbbf24",
		glow: "rgba(251, 191, 36, 0.45)",
		label: "Moderate load",
	},
	high_load: {
		color: "#fb923c",
		glow: "rgba(251, 146, 60, 0.45)",
		label: "High load",
	},
	full: {
		color: "#ef4444",
		glow: "rgba(239, 68, 68, 0.45)",
		label: "Full",
	},
	offline: {
		color: "#64748b",
		glow: "rgba(100, 116, 139, 0.45)",
		label: "Offline",
	},
};


const Map = ({ className = "" }: MapProps) => {
	const mapContainer = useRef<HTMLDivElement>(null);
	const map = useRef<maplibregl.Map | null>(null);
	const currentLocation = useRef<maplibregl.LngLatLike | null>(null);
	const stationMarkers = useRef<maplibregl.Marker[]>([]);
	const latestRequestId = useRef(0);
	const [showRecenterButton, setShowRecenterButton] = useState(false);

	const createBounds = (center: maplibregl.LngLatLike) => {
		const lngLat = maplibregl.LngLat.convert(center);
		const longitudeDelta = 0.24;
		const latitudeDelta = 0.12;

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

		const createStationMarker = (station: ChargerStatusWithStationResponse) => {
			const { charger, status } = station;
			const theme = statusThemes[status.status];
			const markerElement = document.createElement("button");
			markerElement.type = "button";
			markerElement.title = `${charger.ev_cp_id} - ${theme.label}`;
			markerElement.setAttribute("aria-label", `${charger.ev_cp_id} - ${theme.label}`);
			markerElement.className = "group relative flex h-4 w-4 items-center justify-center rounded-full border border-white/80 shadow-lg transition-transform duration-150 hover:scale-125";
			markerElement.style.backgroundColor = theme.color;
			markerElement.style.boxShadow = `0 0 0 6px ${theme.glow}`;
			markerElement.style.overflow = "hidden";
			markerElement.style.padding = "0";
			markerElement.style.cursor = "pointer";

			const pulse = document.createElement("span");
			pulse.className = "absolute h-8 w-8 rounded-full opacity-35 transition-opacity duration-150 group-hover:opacity-60";
			pulse.style.backgroundColor = theme.glow;
			markerElement.appendChild(pulse);

			const dot = document.createElement("span");
			dot.className = "relative h-3 w-3 rounded-full border border-white/90";
			dot.style.backgroundColor = theme.color;
			markerElement.appendChild(dot);

			const popupContent = document.createElement("div");
			popupContent.className = "space-y-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white shadow-2xl";

			const codeLine = document.createElement("div");
			codeLine.className = "font-semibold text-cyan-100";
			codeLine.textContent = charger.ev_cp_id;
			popupContent.appendChild(codeLine);

			const locationLine = document.createElement("div");
			locationLine.className = "text-white/70";
			locationLine.textContent = `${charger.street_name ?? "Unknown street"}${charger.postal_code ? `, ${charger.postal_code}` : ""}`;
			popupContent.appendChild(locationLine);

			const statusLine = document.createElement("div");
			statusLine.className = "font-medium";
			statusLine.textContent = `Status: ${theme.label} (${status.load_level}% load)`;
			popupContent.appendChild(statusLine);

			const outletsLine = document.createElement("div");
			outletsLine.className = "text-white/70";
			outletsLine.textContent = `Estimated outlets: ${status.estimated_occupied_outlets}/${status.estimated_total_outlets}`;
			popupContent.appendChild(outletsLine);

			return new maplibregl.Marker({ element: markerElement, anchor: "center" })
				.setLngLat([charger.longitude as number, charger.latitude as number])
				.setPopup(new maplibregl.Popup({ offset: 16, closeButton: false }).setDOMContent(popupContent));
		};

		const renderStationMarkers = (stations: ChargerStatusWithStationResponse[]) => {
			if (!map.current) return;

			clearStationMarkers();

			stations.forEach((station) => {
				if (station.charger.longitude === null || station.charger.latitude === null) {
					return;
				}

				const marker = createStationMarker(station).addTo(map.current as maplibregl.Map);
				stationMarkers.current.push(marker);
			});
		};

		const refreshStations = async () => {
			if (!map.current) return;

			const bounds = map.current.getBounds();
			const requestId = ++latestRequestId.current;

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

			renderStationMarkers(response.data);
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
			// map.current.on("move", debouncedRefreshStations);
			map.current.on("moveend", updateRecenterState);
			map.current.on("zoomend", updateRecenterState);
			map.current.once("load", () => {
				updateRecenterState();
				// debouncedRefreshStations();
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

		return () => {
			cancelled = true;
			debouncedRefreshStations.cancel();
			clearStationMarkers();
			map.current?.remove();
			map.current = null;
		};

	}, []);

	return (
		<div className={`relative h-full w-full ${className}`}>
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
					className="absolute bottom-20 left-4 z-20 rounded-full border border-cyan-200/30 bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 shadow-xl shadow-cyan-950/30 backdrop-blur-md transition hover:bg-cyan-200 sm:bottom-4"
				>
					Re-center
				</button>
			) : null}
		</div>
	);
};

export default Map;