"use client";

import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption, LineSeriesOption, BarSeriesOption } from 'echarts';

export type HistoricalChartDataPoint = {
    timestamp: string;
    stress: number;
    activeSessions: number;
};

interface HistoricalChartProps {
    data: Array<HistoricalChartDataPoint>;
    height?: number;
    threshold?: number;
}

export function HistoricalChart({
    data,
    height = 300,
    threshold = 80,
}: HistoricalChartProps) {
    const option: EChartsOption = useMemo(() => {
        const times = data.map(d => d.timestamp);
        const stressValues = data.map(d => Math.min(d.stress, 100));
        const sessions = data.map(d => d.activeSessions);

        const hasExceededThreshold = stressValues.some(v => v > threshold);

        return {
            backgroundColor: 'transparent',

            tooltip: {
                trigger: 'axis',
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                borderColor: 'rgba(255, 255, 255, 0.1)',
                borderWidth: 1,
                textStyle: {
                    color: '#f1f5f9',
                    fontSize: 12,
                },
                formatter: function(params: any) {
                    if (!params || params.length === 0) return '';
                    const idx = params[0].dataIndex;
                    const d = data[idx];
                    if (!d) return '';

                    let html = `<div style="font-weight: bold; margin-bottom: 4px;">${d.timestamp}</div>`;

                    const stressColor = d.stress > 80 ? '#ef4444' : d.stress > 60 ? '#eab308' : '#22c55e';
                    html += `<div style="color: ${stressColor};">■ Grid Stress: ${d.stress.toFixed(1)}%</div>`;

                    if (d.stress > threshold) {
                        html += `<div style="color: #ef4444; font-weight: bold;">⚠️ Exceeds ${threshold}% threshold!</div>`;
                    }

                    html += `<div style="color: #3b82f6;">● Active Sessions: ${d.activeSessions}</div>`;
                    return html;
                },
            },

            legend: {
                data: ['Grid Stress (%)', 'Active Sessions'],
                textStyle: {
                    color: '#94a3b8',
                    fontSize: 11,
                },
                icon: 'circle',
                itemWidth: 8,
                itemHeight: 8,
                top: 0,
                right: 0,
            },

            grid: {
                left: 50,
                right: 20,
                top: 40,
                bottom: 30,
            },

            xAxis: {
                type: 'category',
                data: times,
                axisLine: {
                    lineStyle: {
                        color: '#334155',
                    },
                },
                axisLabel: {
                    color: '#94a3b8',
                    fontSize: 10,
                    formatter: (value: string) => {
                        const parts = value.split(' ');
                        return parts.length > 1 ? parts[1] : value;
                    },
                },
                splitLine: {
                    show: false,
                },
            },

            yAxis: [
                {
                    type: 'value',
                    name: 'Grid Stress (%)',
                    nameTextStyle: {
                        color: '#94a3b8',
                        fontSize: 10,
                    },
                    min: 0,
                    max: 100,
                    axisLine: {
                        show: false,
                    },
                    axisLabel: {
                        color: '#94a3b8',
                        fontSize: 10,
                        formatter: '{value}%',
                    },
                    splitLine: {
                        lineStyle: {
                            color: 'rgba(51, 65, 85, 0.3)',
                            type: 'dashed',
                        },
                    },
                },
                {
                    type: 'value',
                    name: 'Sessions',
                    nameTextStyle: {
                        color: '#94a3b8',
                        fontSize: 10,
                    },
                    min: 0,
                    axisLine: {
                        show: false,
                    },
                    axisLabel: {
                        color: '#94a3b8',
                        fontSize: 10,
                    },
                    splitLine: {
                        show: false,
                    },
                },
            ],

            series: [
                {
                    name: 'Grid Stress (%)',
                    type: 'line',
                    data: stressValues,
                    smooth: true,
                    symbol: 'circle',
                    symbolSize: 5,
                    lineStyle: {
                        color: '#ef4444',
                        width: 2,
                    },
                    areaStyle: {
                        color: {
                            type: 'linear',
                            x: 0,
                            y: 0,
                            x2: 0,
                            y2: 1,
                            colorStops: [
                                { offset: 0, color: 'rgba(239, 68, 68, 0.3)' },
                                { offset: 1, color: 'rgba(239, 68, 68, 0)' },
                            ],
                        },
                    },
                    itemStyle: {
                        color: '#ef4444',
                    },
                    markLine: {
                        silent: true,
                        data: [
                            {
                                yAxis: threshold,
                                label: {
                                    formatter: `⚠️ ${threshold}% Threshold`,
                                    color: '#eab308',
                                    fontSize: 9,
                                    position: 'insideEndTop',
                                    backgroundColor: 'rgba(0,0,0,0.6)',
                                    padding: [2, 6],
                                    borderRadius: 4,
                                },
                                lineStyle: {
                                    color: threshold === 80 ? '#ef4444' : '#eab308',
                                    type: 'dashed',
                                    width: 1.5,
                                },
                            },
                            {
                                yAxis: 60,
                                label: {
                                    formatter: 'Warning: 60%',
                                    color: '#eab308',
                                    fontSize: 9,
                                    position: 'insideEndBottom',
                                    backgroundColor: 'rgba(0,0,0,0.4)',
                                    padding: [2, 6],
                                    borderRadius: 4,
                                },
                                lineStyle: {
                                    color: '#eab308',
                                    type: 'dotted',
                                    width: 1,
                                },
                            },
                        ],
                    },
                    markArea: {
                        silent: true,
                        data: hasExceededThreshold ? [
                            [
                                {
                                    yAxis: threshold,
                                    label: {
                                        show: false,
                                    },
                                },
                                {
                                    yAxis: 100,
                                },
                            ],
                        ] : [],
                        itemStyle: {
                            color: 'rgba(239, 68, 68, 0.08)',
                        },
                    },
                } as LineSeriesOption,
                {
                    name: 'Active Sessions',
                    type: 'bar',
                    yAxisIndex: 1,
                    data: sessions,
                    barWidth: '40%',
                    itemStyle: {
                        color: {
                            type: 'linear',
                            x: 0,
                            y: 0,
                            x2: 0,
                            y2: 1,
                            colorStops: [
                                { offset: 0, color: 'rgba(59, 130, 246, 0.8)' },
                                { offset: 1, color: 'rgba(59, 130, 246, 0.2)' },
                            ],
                        },
                        borderRadius: [2, 2, 0, 0],
                    },
                } as BarSeriesOption,
            ],

            dataZoom: [
                {
                    type: 'slider',
                    start: 0,
                    end: 100,
                    height: 12,
                    bottom: 0,
                    borderColor: 'transparent',
                    backgroundColor: 'rgba(51, 65, 85, 0.3)',
                    fillerColor: 'rgba(239, 68, 68, 0.15)',
                    handleStyle: {
                        color: '#ef4444',
                    },
                    textStyle: {
                        color: '#94a3b8',
                        fontSize: 9,
                    },
                },
            ],

            animationDuration: 300,
            animationEasing: 'cubicOut',
        };
    }, [data, threshold]);

    if (!data || data.length === 0) {
        alert(`No historical data available to render the chart. Height: ${height}, Threshold: ${threshold}`);
        return (
            <div className="flex items-center justify-center h-[300px] text-white/40 text-sm">
                No historical data available
            </div>
        );
    }

    return (
        <ReactECharts
            option={option}
            style={{ height: `${height}px`, width: '100%', borderRadius: '1.75rem', overflow: 'hidden' }}
            // style={{
            //     position: "fixed",
            //     top: "10vh",
            //     left: "10vw",
            //     width: "80vw",
            //     height: "80vh",
            //     overflow: "hidden",
            // }}
            className="historical-chart"
            opts={{ renderer: 'canvas' }}
        />
    );
}