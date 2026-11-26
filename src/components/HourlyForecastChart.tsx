"use client";

import React, { useState } from "react";
import { Clock, ShieldCheck, AlertTriangle } from "lucide-react";
import type { HourlyAqiPoint, SafeWindow } from "@/lib/types";

interface Props {
  hourly: HourlyAqiPoint[];
  safestWindow: SafeWindow;
  peakWindow: { hourLabel: string; naqi: number };
}

export default function HourlyForecastChart({
  hourly,
  safestWindow,
  peakWindow,
}: Props) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!hourly.length) {
    return null;
  }

  const width = 680;
  const height = 210;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 32;

  const maxNaqi = Math.max(220, ...hourly.map((d) => d.naqi)) * 1.08;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const getX = (idx: number) =>
    padLeft + (idx / Math.max(1, hourly.length - 1)) * innerW;
  const getY = (val: number) =>
    padTop + innerH - Math.min(1, Math.max(0, val / maxNaqi)) * innerH;

  const points = hourly.map((pt, idx) => ({
    x: getX(idx),
    y: getY(pt.naqi),
    ...pt,
  }));

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + innerH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  // Locate safest window band indices
  const safeStartIdx = Math.max(
    0,
    hourly.findIndex((h) => h.hourLabel === safestWindow.startHour)
  );
  const safeEndIdx = Math.min(
    hourly.length - 1,
    Math.max(safeStartIdx + 2, hourly.findIndex((h) => h.hourLabel === safestWindow.endHour))
  );

  const safeX1 = getX(safeStartIdx);
  const safeX2 = getX(safeEndIdx);

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 backdrop-blur-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold tracking-wide text-slate-100 uppercase">
              24-Hour NAQI Trajectory & Safe Window
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Hover any hour to inspect PM2.5 dispersion & plan outdoor commutes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Best: {safestWindow.startHour}–{safestWindow.endHour} (NAQI ~{safestWindow.avgNaqi})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1 font-medium text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Peak: {peakWindow.hourLabel} ({peakWindow.naqi})
          </span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full select-none"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="naqiAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {[50, 100, 200, 300].map((level) => {
            if (level > maxNaqi) return null;
            const y = getY(level);
            return (
              <g key={level}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(148,163,184,0.14)"
                  strokeDasharray="4 4"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px]"
                >
                  {level}
                </text>
              </g>
            );
          })}

          {/* Highlighted Safest Window Band */}
          <rect
            x={safeX1}
            y={padTop}
            width={Math.max(24, safeX2 - safeX1)}
            height={innerH}
            rx={6}
            fill="rgba(16, 185, 129, 0.12)"
            stroke="rgba(52, 211, 153, 0.35)"
            strokeDasharray="3 3"
          />

          {/* Area + Curve */}
          <path d={areaPath} fill="url(#naqiAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#22d3ee"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* X-axis Labels every 3 hours */}
          {points.map((pt, idx) =>
            idx % 3 === 0 ? (
              <text
                key={pt.time + idx}
                x={pt.x}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-400 text-[10px]"
              >
                {pt.hourLabel}
              </text>
            ) : null
          )}

          {/* Hover Vertical Line & Dot */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + innerH}
                stroke="rgba(226, 232, 240, 0.35)"
                strokeWidth={1}
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={5}
                fill="#22d3ee"
                stroke="#0f172a"
                strokeWidth={2}
              />
            </g>
          )}

          {/* Invisible hit targets per hour */}
          {points.map((pt, idx) => (
            <rect
              key={`hit-${idx}`}
              x={pt.x - innerW / hourly.length / 2}
              y={padTop}
              width={innerW / hourly.length}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHoveredIdx(idx)}
            />
          ))}
        </svg>

        {activePoint && (
          <div className="mt-2 flex items-center justify-between rounded-xl border border-cyan-500/20 bg-slate-950/80 px-3.5 py-2 text-xs text-slate-200">
            <span className="font-medium text-cyan-300">
              Hour: {activePoint.hourLabel}
            </span>
            <span>
              Indian NAQI: <strong className="text-white">{activePoint.naqi}</strong>
            </span>
            <span>
              PM2.5: <strong className="text-white">{activePoint.pm25} µg/m³</strong>
            </span>
            <span>
              US AQI: <strong className="text-slate-300">{activePoint.usAqi}</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
