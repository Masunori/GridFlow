"use client";

import React, { useState, useCallback, useMemo, useEffect } from 'react';

interface ExponentialTimeSliderProps {
  value: number;
  onChange: (hours: number) => void;
  minHours?: number;
  maxHours?: number;
  label?: string;
  className?: string;
}

// Utility functions
const positionToValue = (pos: number, min: number, max: number): number => {
    const clamped = Math.max(0, Math.min(1, pos));
    return min * Math.pow(max / min, clamped);
};

const valueToPosition = (val: number, min: number, max: number): number => {
    const clamped = Math.max(min, Math.min(max, val));
    return Math.log(clamped / min) / Math.log(max / min);
};

const formatTimeLabel = (hours: number): string => {
    if (hours < 1) return `${Math.round(hours * 60)}m`;
    if (hours < 24) return `${Math.round(hours)}h`;
    if (hours < 48) return `${Math.floor(hours / 24)}d ${Math.round(hours % 24)}h`;
    if (hours < 168) return `${Math.round(hours / 24)}d`;
    return `${Math.round(hours / 24 * 10) / 10}d`;
};

const PRESETS = [1, 2, 4, 6, 8, 12, 24, 48, 72, 168, 336, 720, 2160, 4320, 8760]; // in hours

export function ExponentialTimeSlider({
    value,
    onChange,
    minHours = 1,
    maxHours = 8760,
    label = 'Time Range',
    className = '',
}: ExponentialTimeSliderProps) {
    const [position, setPosition] = useState(() => valueToPosition(value, minHours, maxHours));
    const [hours, setHours] = useState(value);
    const [isDragging, setIsDragging] = useState(false);

    // Sync internal state with prop
    useEffect(() => {
        if (!isDragging) {
            setPosition(valueToPosition(value, minHours, maxHours));
            setHours(value);
        }
    }, [value, minHours, maxHours, isDragging]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newPos = parseFloat(e.target.value);
        setPosition(newPos);
        setIsDragging(true);
        const newHours = positionToValue(newPos, minHours, maxHours);
        const rounded = Math.round(newHours * 10) / 10;
        setHours(rounded);
        onChange(rounded);
    };

    const handlePresetClick = (presetHours: number) => {
        const newPos = valueToPosition(presetHours, minHours, maxHours);
        setPosition(newPos);
        setHours(presetHours);
        onChange(presetHours);
    };

    // Generate tick marks
    const tickMarks = useMemo(() => {
        return PRESETS
        .filter(h => h >= minHours && h <= maxHours)
        .map(h => ({
            label: formatTimeLabel(h),
            hours: h,
            position: valueToPosition(h, minHours, maxHours),
        }));
    }, [minHours, maxHours]);

    // Format current value
    const displayLabel = formatTimeLabel(hours);

    return (
        <div className={`p-4 rounded-[1.75rem] border border-white/10 bg-white/5 space-y-4 ${className}`}>
            {/* Header */}
            <div className="flex items-center justify-between">
                <label className="text-lg font-medium text-white/80">{label}</label>
                <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-full">
                    {displayLabel}
                </span>
                {hours > 48 && (
                    <span className="text-xs text-white/40">
                    ({Math.round(hours / 24 * 10) / 10}d)
                    </span>
                )}
                </div>
            </div>

            {/* Slider */}
            <div className="relative pt-1">
                <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.001"
                    value={position}
                    onChange={handleChange}
                    onMouseDown={() => setIsDragging(true)}
                    onMouseUp={() => setIsDragging(false)}
                    onTouchStart={() => setIsDragging(true)}
                    onTouchEnd={() => setIsDragging(false)}
                    className="
                        w-full h-1.5 
                        bg-slate-700 
                        rounded-lg 
                        appearance-none 
                        cursor-pointer 
                        transition-all
                        accent-cyan-400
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
                <div className="relative w-full h-3 mt-2">
                    {tickMarks.map((tick) => (
                        <div
                            key={tick.hours}
                            className="absolute flex flex-col items-center transform -translate-x-1/2"
                            style={{ left: `${Math.floor(tick.position * 100)}%` }}
                        >
                        <div className="h-1.5 w-px bg-white/20" />
                            <span className="text-[8px] text-white/30 mt-0.5 whitespace-nowrap">
                                {tick.label}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Preset buttons */}
            <div className="flex gap-1 flex-wrap">
                {PRESETS.filter(h => h >= minHours && h <= maxHours).map((preset) => {
                const isActive = Math.abs(hours - preset) < 0.5;
                return (
                    <button
                        key={preset}
                        onClick={() => handlePresetClick(preset)}
                        className={`
                            flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-all
                            ${isActive 
                                ? 'bg-cyan-400/20 text-cyan-400 border border-cyan-400/30' 
                                : 'bg-white/5 text-white/50 border border-white/5 hover:bg-white/10 hover:text-white/70'
                            }
                        `}
                    >
                        {formatTimeLabel(preset)}
                    </button>
                );
                })}
            </div>
        </div>
    );
}