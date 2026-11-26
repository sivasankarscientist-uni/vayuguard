"use client";

import React, { useMemo, useState } from "react";
import { Sliders, Shield, Cigarette, Home } from "lucide-react";
import { calculateExposureSimulation, HEALTH_PROFILES } from "@/lib/naqi";
import type { HealthProfileId } from "@/lib/types";

interface Props {
  ambientPm25: number;
  profile: HealthProfileId;
  outdoorHours: number;
  onOutdoorHoursChange: (hours: number) => void;
}

const MASK_OPTIONS: Array<{
  id: "none" | "surgical" | "n95" | "n99";
  label: string;
  filterText: string;
}> = [
  { id: "none", label: "No Mask", filterText: "0% PM2.5" },
  { id: "surgical", label: "Cloth / Surgical", filterText: "~35% PM2.5" },
  { id: "n95", label: "N95 Seal", filterText: "~85% PM2.5" },
  { id: "n99", label: "N99 Pro", filterText: "~94% PM2.5" },
];

export default function ExposureSimulator({
  ambientPm25,
  profile,
  outdoorHours,
  onOutdoorHoursChange,
}: Props) {
  const [maskType, setMaskType] = useState<"none" | "surgical" | "n95" | "n99">("n95");
  const [indoorPurifier, setIndoorPurifier] = useState<boolean>(true);

  const profileMeta =
    HEALTH_PROFILES.find((p) => p.id === profile) ?? HEALTH_PROFILES[0];

  const sim = useMemo(
    () =>
      calculateExposureSimulation({
        ambientPm25,
        outdoorHours,
        maskType,
        indoorPurifier,
        sensitivityMultiplier: profileMeta.sensitivityMultiplier,
      }),
    [ambientPm25, outdoorHours, maskType, indoorPurifier, profileMeta.sensitivityMultiplier]
  );

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 backdrop-blur-xl">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-violet-400" />
          <h3 className="text-sm font-semibold tracking-wide text-slate-100 uppercase">
            What-If Lung Dose Simulator
          </h3>
        </div>
        <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
          -{sim.reductionPercent}% PM2.5 Dose
        </span>
      </div>

      <div className="space-y-4">
        {/* Outdoor Hours Slider */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor="outdoor-hours-slider" className="text-slate-300">
              Daily Outdoor Exposure
            </label>
            <span className="font-semibold text-cyan-300">{outdoorHours} hrs / day</span>
          </div>
          <input
            id="outdoor-hours-slider"
            type="range"
            min={0.5}
            max={12}
            step={0.5}
            value={outdoorHours}
            onChange={(e) => onOutdoorHoursChange(Number(e.target.value))}
            aria-label="Daily outdoor exposure hours"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
          />
        </div>

        {/* Mask Selector */}
        <div>
          <span className="mb-2 block text-xs text-slate-300">
            Outdoor Mask Protection
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MASK_OPTIONS.map((opt) => {
              const active = maskType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMaskType(opt.id)}
                  className={`rounded-xl border px-2.5 py-2 text-left transition ${
                    active
                      ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-100"
                      : "border-white/10 bg-slate-950/50 text-slate-400 hover:border-white/20 hover:text-slate-200"
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[10px] opacity-75">{opt.filterText}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Indoor HEPA Purifier Toggle */}
        <button
          type="button"
          aria-pressed={indoorPurifier}
          onClick={() => setIndoorPurifier((v) => !v)}
          className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
            indoorPurifier
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-100"
              : "border-white/10 bg-slate-950/50 text-slate-400 hover:border-white/20"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Home className="h-4 w-4 text-emerald-400" />
            <div>
              <div className="text-xs font-semibold">Indoor True-HEPA Purifier</div>
              <div className="text-[11px] opacity-75">
                Cuts indoor infiltration from 65% to ~18%
              </div>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              indoorPurifier
                ? "bg-emerald-500/25 text-emerald-300"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            {indoorPurifier ? "ON" : "OFF"}
          </span>
        </button>

        {/* Simulated Output Cards */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="flex items-center gap-1 text-[11px] text-slate-400">
              <Shield className="h-3 w-3 text-cyan-400" />
              Inhaled PM2.5
            </div>
            <div className="mt-1 text-base font-bold text-white">
              {sim.effectivePm25}
              <span className="ml-1 text-[10px] font-normal text-slate-400">µg/m³</span>
            </div>
            <div className="text-[10px] text-slate-500 line-through">
              {sim.baselinePm25} µg/m³ raw
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="flex items-center gap-1 text-[11px] text-slate-400">
              <Cigarette className="h-3 w-3 text-amber-400" />
              Protected Eq.
            </div>
            <div className="mt-1 text-base font-bold text-white">
              {sim.projectedCigarettes}
              <span className="ml-1 text-[10px] font-normal text-slate-400">cigs/d</span>
            </div>
            <div className="text-[10px] text-emerald-400">24h weighted</div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
            <div className="text-[11px] text-slate-400">Net Risk Index</div>
            <div className="mt-1 text-base font-bold text-white">
              {sim.effectiveRiskScore}
              <span className="ml-0.5 text-[10px] font-normal text-slate-400">/100</span>
            </div>
            <div className="text-[10px] text-violet-300">{profileMeta.shortLabel}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
