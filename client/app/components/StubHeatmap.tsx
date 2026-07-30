"use client";

import React, { useRef, useEffect } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Feature, FeatureCollection, Point } from 'geojson';

const HeatmapExample = () => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<maplibregl.Map | null>(null);

    useEffect(() => {
        if (!mapContainer.current) return;

        // Prevent double initialisation (React StrictMode)
        if (map.current) return;

        // Initialise the map with a free tile style (demo tiles)
        const mapObj = new maplibregl.Map({
            container: mapContainer.current,
            style: "https://www.onemap.gov.sg/maps/json/raster/mbstyle/Default.json",
            center: [103.8198, 1.3521],        // [lng, lat]
            zoom: 10,
        });

        map.current = mapObj;

        // Wait for the style to load before adding data
        mapObj.on('load', () => {
        // ----- Generate synthetic data -----
        const features: Feature<Point, { weight: number }>[] = [];
        for (let i = 0; i < 200; i++) {
            // Random coordinates (worldwide)
            const lng = 103.6 + (Math.random() - 0.5) * 0.5;
            const lat = 1.31 + (Math.random() - 0.5) * 0.16;
            // Random weight (e.g., intensity of the heat)
            const weight = Math.random() * 10;
            features.push({
            type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: [lng, lat],
                },
                properties: {
                    weight: weight,
                },
            });
        }

        const geojson = {
            type: 'FeatureCollection',
            features: features,
        } as FeatureCollection<Point, { weight: number }>;

        // ----- Add source and heatmap layer -----
        mapObj.addSource('heatmap-data', {
            type: 'geojson',
            data: geojson,
        });

        mapObj.addLayer({
            id: 'heatmap-layer',
            type: 'heatmap',
            source: 'heatmap-data',
            paint: {
                // Use the 'weight' property for the heatmap intensity
                'heatmap-weight': ['get', 'weight'],
                'heatmap-intensity': 0.5,
                'heatmap-color': [
                    'interpolate',
                    ['linear'],
                    ['heatmap-density'],
                    0, 'rgba(0,0,255,0)',
                    0.2, 'blue',
                    0.4, 'cyan',
                    0.6, 'lime',
                    0.8, 'yellow',
                    1, 'red',
                ],
                'heatmap-radius': 20,
                'heatmap-opacity': 0.8,
                },
            });
        });

        // Cleanup on unmount
        return () => {
            if (map.current) map.current.remove();
        };
    }, []);

    useEffect(() => {
        alert("This is a stub heatmap. The actual heatmap will be implemented in the future.");
    }, []);

    return <div ref={mapContainer} style={{ width: '100%', height: '100vh' }} />;
};

export default HeatmapExample;