"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

type MapProps = {
  	className?: string;
};

const PlainMap = ({ className = '' }: MapProps) => {
	const mapContainer = useRef<HTMLDivElement>(null);
	const map = useRef<maplibregl.Map | null>(null);
	const currentLocation = useRef<maplibregl.LngLatLike | null>(null);
	const [showRecenterButton, setShowRecenterButton] = useState(false);

	const createBounds = (center: maplibregl.LngLatLike) => {
		const lngLat = maplibregl.LngLat.convert(center);
		const longitudeDelta = 0.08;
		const latitudeDelta = 0.05;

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

		const initializeMap = (center: maplibregl.LngLatLike) => {
			if (cancelled || !mapContainer.current) return;

			currentLocation.current = center;

			map.current = new maplibregl.Map({
				container: mapContainer.current as HTMLDivElement,
				style: "https://www.onemap.gov.sg/maps/json/raster/mbstyle/Default.json",
				center,
				zoom: 14,
				maxBounds: createBounds(center),
			});

			map.current.addControl(new maplibregl.NavigationControl(), "top-right");
			map.current.on("moveend", updateRecenterState);
			map.current.once("load", updateRecenterState);
		};

		if (!navigator.geolocation) {
			initializeMap([103.8198, 1.3521]);
			return;
		}

		navigator.geolocation.getCurrentPosition(
			(position) => {
				if (cancelled) return;

				initializeMap([position.coords.longitude, position.coords.latitude]);
			},
			() => {
				if (cancelled) return;

				initializeMap([103.8198, 1.3521]);
			},
			{
				enableHighAccuracy: true,
				timeout: 8000,
				maximumAge: 60000,
			},
		);

		return () => {
			cancelled = true;
			map.current?.remove();
			map.current = null;
		};

	}, []);

	return (
		<div className={`relative h-full w-full ${className}`}>
		<div ref={mapContainer} className="h-full w-full" />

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

export default PlainMap;