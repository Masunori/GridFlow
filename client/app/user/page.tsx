"use client";

import { useEffect, useState } from "react";
import { ChargerStationPoint, ChargerStatusWithStationResponse, RecommendedStationResponse } from "@/lib/api/types";
import { getRecommendedChargers } from "@/lib/api/client";
import MapAndInfo from "../components/MapAndInfo";

const status_to_text_status = {
    available: "Available",
    moderate_load: "Moderate Load",
    high_load: "High Load",
    full: "Full",
    offline: "Offline"
};

const SINGAPORE_BOUNDS = {
    minLng: 103.6,
    maxLng: 104.1,
    minLat: 1.15,
    maxLat: 1.48,
};

const CENTER_OF_SINGAPORE = [103.8198, 1.3521];

export default function Page() {
    const [stationPointInfo, setStationPointInfo] = useState<ChargerStationPoint | null>(null);
    const [bestStations, setBestStations] = useState<RecommendedStationResponse[] | null>(null);
    
    async function getOptimalStation() {
        navigator.geolocation.getCurrentPosition(async (position) => {
            const { latitude, longitude } = position.coords;

            const geolocatedCenter: [number, number] = [position.coords.longitude, position.coords.latitude];
                            
            if (
                geolocatedCenter[0] < SINGAPORE_BOUNDS.minLng || 
                geolocatedCenter[0] > SINGAPORE_BOUNDS.maxLng ||
                geolocatedCenter[1] < SINGAPORE_BOUNDS.minLat ||
                geolocatedCenter[1] > SINGAPORE_BOUNDS.maxLat
            ) {
                geolocatedCenter[0] = CENTER_OF_SINGAPORE[0];
                geolocatedCenter[1] = CENTER_OF_SINGAPORE[1];
            }

            alert(`Your location: Latitude ${latitude}, Longitude ${longitude}. Fetching recommended chargers...`);

            const result = await getRecommendedChargers(geolocatedCenter[0], geolocatedCenter[1]);

            if (result.ok && result.data.length > 0) {
                setStationPointInfo(null);
                setBestStations(result.data);
                return result.data
            }
        }, () => {
            alert("Unable to retrieve your location. Please ensure location services are enabled and try again.");
        });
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
        <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(70,157,255,0.28),_transparent_34%),radial-gradient(circle_at_80%_20%,_rgba(34,197,94,0.15),_transparent_30%),linear-gradient(180deg,_#07111f_0%,_#081525_45%,_#050a12_100%)]" />
            <div className="absolute inset-x-0 top-0 h-px bg-white/10" />

            <div className="relative flex min-h-screen flex-col">
                <header className="flex items-center justify-between gap-4 border-b border-white/10 bg-white/5 px-4 py-4 backdrop-blur-md sm:px-6 lg:px-8">
                    <div>
                        <p className="text-sm font-semibold tracking-[0.28em] text-cyan-200 uppercase">
                            GridFlow
                        </p>
                        <p className="mt-1 text-xs text-white/55">
                            Live routing and charging planning for drivers, fleets, and planners.
                        </p>
                    </div>

                    <div className="hidden items-center gap-3 rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm text-slate-300 md:flex">
                        <span className="h-2 w-2 rounded-full bg-emerald-300" />
                        Singapore coverage preview
                    </div>
                </header>

                <MapAndInfo />

                {/* <section className="relative flex flex-1 flex-col-reverse lg:flex-row">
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
                                                    <p className="ml-2"><b>Score</b>: {station.estimated_time.score}</p>
                                                    <p className="ml-2"><b>Est. Driving Time</b>: {station.estimated_time.driving_time_minutes} minutes</p>
                                                    <p className="ml-2"><b>Est. Queueing Time</b>: {station.estimated_time.queue_time_minutes} minutes</p>
                                                    <p className="ml-2"><b>Est. Charging Time</b>: {station.estimated_time.charging_time_minutes} minutes</p>
                                                    <p className="ml-2"><b>Total Est. Time</b>: {station.estimated_time.total_time_minutes} minutes</p>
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
                            <Map className="absolute inset-0" setStationPointInfo={(info) => { setBestStations(null); setStationPointInfo(info) }} />

                            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,_rgba(5,10,18,0.15)_0%,_rgba(5,10,18,0.45)_100%)]" />
                        </div>
                    </div>
                </section> */}
            </div>
        </main>
    )
}