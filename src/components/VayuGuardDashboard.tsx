"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Wind,
  MapPin,
  Search,
  Sparkles,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  HeartPulse,
  CheckCircle2,
  Cigarette,
  Home,
  Utensils,
  X,
  Radio,
} from "lucide-react";
import {
  HEALTH_PROFILES,
  INDIAN_CITIES,
  buildOfflineFallbackReport,
  getCategoryTheme,
} from "@/lib/naqi";
import type {
  AdvisoryResponse,
  AqiReport,
  CityOption,
  HealthProfileId,
  LanguageCode,
} from "@/lib/types";
import HourlyForecastChart from "./HourlyForecastChart";
import ExposureSimulator from "./ExposureSimulator";
import VayuBotPanel from "./VayuBotPanel";

const ACTIVITIES = [
  "Daily Commute",
  "Morning Walk",
  "School Run",
  "Outdoor Workout",
  "Market / Errands",
];

const LANGUAGES: Array<{ id: LanguageCode; label: string }> = [
  { id: "en", label: "EN" },
  { id: "hi", label: "हिन्दी" },
  { id: "hinglish", label: "Hinglish" },
];

export default function VayuGuardDashboard() {
  const [selectedCity, setSelectedCity] = useState<CityOption>(INDIAN_CITIES[0]);
  const [aqiReport, setAqiReport] = useState<AqiReport>(() =>
    buildOfflineFallbackReport(INDIAN_CITIES[0])
  );
  const [loadingAqi, setLoadingAqi] = useState<boolean>(true);

  const [profile, setProfile] = useState<HealthProfileId>("asthma");
  const [activity, setActivity] = useState<string>("Daily Commute");
  const [outdoorHours, setOutdoorHours] = useState<number>(2);
  const [language, setLanguage] = useState<LanguageCode>("en");

  const [advisory, setAdvisory] = useState<AdvisoryResponse | null>(null);
  const [loadingAdvisory, setLoadingAdvisory] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CityOption[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);

  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [customApiKey, setCustomApiKey] = useState("");
  const [draftApiKey, setDraftApiKey] = useState("");

  const fetchAqi = useCallback(async (city: CityOption) => {
    setLoadingAqi(true);
    try {
      const params = new URLSearchParams({
        cityId: city.id,
        lat: String(city.lat),
        lon: String(city.lon),
        name: city.name,
        state: city.state,
      });
      const res = await fetch(`/api/aqi?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("AQI fetch failed");
      const data = (await res.json()) as AqiReport;
      setAqiReport(data);
    } catch {
      setAqiReport(buildOfflineFallbackReport(city));
    } finally {
      setLoadingAqi(false);
    }
  }, []);

  const fetchAdvisory = useCallback(
    async (report: AqiReport) => {
      setLoadingAdvisory(true);
      try {
        const res = await fetch("/api/advisory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            aqiReport: report,
            profile,
            activity,
            outdoorHours,
            language,
            customApiKey: customApiKey || undefined,
          }),
        });
        if (!res.ok) throw new Error("Advisory fetch failed");
        const data = (await res.json()) as AdvisoryResponse;
        setAdvisory(data);
      } catch {
        // Keep previous advisory if transient failure
      } finally {
        setLoadingAdvisory(false);
      }
    },
    [profile, activity, outdoorHours, language, customApiKey]
  );

  // Load AQI on city change
  useEffect(() => {
    fetchAqi(selectedCity);
  }, [selectedCity, fetchAqi]);

  // Regenerate AI advisory whenever telemetry or user health parameters change
  useEffect(() => {
    fetchAdvisory(aqiReport);
  }, [aqiReport, fetchAdvisory]);

  // Debounced city search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/cities?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        setSearchResults(data?.cities ?? []);
      } catch {
        setSearchResults([]);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const theme = useMemo(
    () => getCategoryTheme(aqiReport.category),
    [aqiReport.category]
  );

  const ringPercent = Math.min(100, Math.round((aqiReport.naqi / 500) * 100));

  return (
    <div className="relative min-h-screen bg-[#060913] text-slate-100">
      {/* Dynamic Atmospheric Glow */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 h-[440px] bg-gradient-to-b ${theme.glow} blur-3xl transition-colors duration-700`}
      />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060913]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-600 text-slate-950 shadow-lg shadow-cyan-500/20">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  VayuGuard
                </h1>
                <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-cyan-300 uppercase">
                  Build with AI 2026
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                India&apos;s AI Respiratory &amp; Air Quality Guardian
              </p>
            </div>
          </div>

          {/* Search & Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* City Search Input */}
            <div className="relative">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/90 px-3 py-1.5">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Search any Indian city..."
                  aria-label="Search any Indian city"
                  className="w-40 bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none sm:w-52"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear city search"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchOpen(false);
                    }}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {searchOpen && searchResults.length > 0 && (
                <div className="absolute right-0 left-0 z-40 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-white/15 bg-slate-950/95 p-1.5 shadow-2xl backdrop-blur-xl">
                  {searchResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCity(c);
                        setSearchQuery("");
                        setSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-white/10"
                    >
                      <div>
                        <div className="font-semibold text-white">{c.name}</div>
                        <div className="text-[11px] text-slate-400">{c.state}</div>
                      </div>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {c.regionTag}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Language Toggle */}
            <div className="flex rounded-xl border border-white/10 bg-slate-900/80 p-0.5">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLanguage(l.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    language === l.id
                      ? "bg-cyan-500 text-slate-950 shadow"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            {/* Gemini Key Button */}
            <button
              type="button"
              onClick={() => {
                setDraftApiKey(customApiKey);
                setKeyModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                customApiKey || advisory?.engine === "gemini-live"
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  : "border-white/10 bg-slate-900/80 text-slate-300 hover:border-cyan-400/40"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {customApiKey || advisory?.engine === "gemini-live"
                  ? "Gemini Active"
                  : "Add Gemini Key"}
              </span>
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => fetchAqi(selectedCity)}
              disabled={loadingAqi}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-slate-900/80 text-slate-300 transition hover:border-cyan-400/40 hover:text-white disabled:opacity-50"
              title="Refresh live telemetry"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingAqi ? "animate-spin text-cyan-400" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Quick City Pills */}
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 pb-2.5 sm:px-6">
          <span className="shrink-0 text-[11px] font-medium text-slate-500">
            Quick Cities:
          </span>
          {INDIAN_CITIES.slice(0, 9).map((city) => {
            const active = selectedCity.id === city.id;
            return (
              <button
                key={city.id}
                type="button"
                onClick={() => setSelectedCity(city)}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                    : "border-white/10 bg-slate-900/50 text-slate-400 hover:border-white/20 hover:text-slate-200"
                }`}
              >
                {city.name}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Bento Grid */}
      <main className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Top Row: Live AQI Hero + Pollutant Matrix */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Hero NAQI Card */}
          <div
            className={`lg:col-span-5 rounded-2xl border ${theme.border} bg-slate-900/65 p-6 backdrop-blur-xl`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span>
                    {aqiReport.city.name}, {aqiReport.city.state}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.badge}`}
                  >
                    {aqiReport.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300">
                    <Radio className="h-3 w-3 text-emerald-400" />
                    {aqiReport.source === "open-meteo-live"
                      ? "Live Telemetry"
                      : "Baseline Model"}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-slate-400">US EPA AQI</div>
                <div className="text-lg font-bold text-slate-200">
                  {aqiReport.usAqi}
                </div>
              </div>
            </div>

            {/* Gauge + Key Metrics */}
            <div className="my-6 flex items-center gap-6">
              <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="rgba(148,163,184,0.14)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={314}
                    strokeDashoffset={314 - (314 * ringPercent) / 100}
                    className={`${theme.color} transition-all duration-700`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                    CPCB NAQI
                  </span>
                  <span className="text-3xl font-extrabold text-white">
                    {aqiReport.naqi}
                  </span>
                </div>
              </div>

              <div className="flex-1 space-y-2.5">
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-[11px] text-slate-400">
                    Dominant Pollutant
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-white">
                    {aqiReport.dominantPollutant}{" "}
                    <span className="text-xs font-normal text-slate-400">
                      ({aqiReport.pollutants.pm25} µg/m³ PM2.5)
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Cigarette className="h-3.5 w-3.5 text-amber-400" />
                    24h Unfiltered Burden
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-amber-200">
                    ~{aqiReport.cigaretteEquivalent} cigarettes / day eq.
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-slate-400">
              <span>
                Best Outdoor Window:{" "}
                <strong className="text-emerald-300">
                  {aqiReport.safestWindow.startHour}–{aqiReport.safestWindow.endHour}
                </strong>
              </span>
              <span>
                Updated{" "}
                {new Date(aqiReport.fetchedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          </div>

          {/* 6-Pollutant Breakdown Grid */}
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-slate-900/60 p-6 backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-cyan-400" />
                <h2 className="text-sm font-semibold tracking-wide text-slate-100 uppercase">
                  CPCB Pollutant Sub-Index Breakdown
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                Compared against Indian 24h safe limits
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {aqiReport.subIndices.map((item) => {
                const ratio = Math.min(100, Math.round((item.value / item.safeLimit) * 65));
                const overLimit = item.value > item.safeLimit;
                return (
                  <div
                    key={item.key}
                    className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-200">
                        {item.label}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          overLimit
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        Idx {item.subIndex}
                      </span>
                    </div>
                    <div className="mt-2 text-xl font-bold text-white">
                      {item.value}
                      <span className="ml-1 text-[11px] font-normal text-slate-400">
                        {item.unit}
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          overLimit ? "bg-rose-400" : "bg-cyan-400"
                        }`}
                        style={{ width: `${Math.max(8, ratio)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 text-[10px] text-slate-500">
                      Safe limit: {item.safeLimit} {item.unit}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Middle Row: Personalized VayuPulse AI Health Guardian + 24h Chart */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* VayuPulse AI Advisory */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-slate-900/60 p-6 backdrop-blur-xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HeartPulse className="h-4 w-4 text-rose-400" />
                <h2 className="text-sm font-semibold tracking-wide text-slate-100 uppercase">
                  VayuPulse AI Health Guardian
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
                <Sparkles className="h-3 w-3" />
                {advisory?.engine === "gemini-live"
                  ? `Gemini Live (${advisory.modelUsed})`
                  : "Smart Local AI Engine"}
              </span>
            </div>

            {/* Profile Pills */}
            <div className="mb-3">
              <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                Select Health Profile
              </div>
              <div className="flex flex-wrap gap-1.5">
                {HEALTH_PROFILES.map((p) => {
                  const active = profile === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setProfile(p.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-100"
                          : "border-white/10 bg-slate-950/60 text-slate-400 hover:border-white/20 hover:text-slate-200"
                      }`}
                    >
                      {p.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Activity Pills */}
            <div className="mb-4">
              <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                Planned Activity ({outdoorHours}h outdoors)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ACTIVITIES.map((act) => {
                  const active = activity === act;
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => setActivity(act)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? "border-violet-400/50 bg-violet-500/20 text-violet-100"
                          : "border-white/10 bg-slate-950/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {act}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Advisory Body */}
            {loadingAdvisory && !advisory ? (
              <div className="space-y-2 py-8 text-center text-xs text-slate-400">
                Generating personalized respiratory action plan...
              </div>
            ) : advisory ? (
              <div className="space-y-3.5">
                <div className="rounded-xl border border-white/10 bg-slate-950/75 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        advisory.riskLevel === "Critical"
                          ? "bg-rose-500/25 text-rose-200"
                          : advisory.riskLevel === "High"
                          ? "bg-orange-500/25 text-orange-200"
                          : advisory.riskLevel === "Moderate"
                          ? "bg-amber-500/20 text-amber-200"
                          : "bg-emerald-500/20 text-emerald-200"
                      }`}
                    >
                      {advisory.riskLevel} Risk · {advisory.riskScore}/100
                    </span>
                    {loadingAdvisory && (
                      <span className="text-[11px] text-cyan-400">Updating...</span>
                    )}
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-white">
                    {advisory.headline}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {advisory.summary}
                  </p>
                </div>

                {/* Mask + Window Cards */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Mask Guidance
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {advisory.maskRecommendation}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Safe Timing
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {advisory.safeWindowAdvice}
                    </p>
                  </div>
                </div>

                {/* Action Checklist */}
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5">
                  <div className="mb-2 text-[11px] font-semibold tracking-wide text-slate-300 uppercase">
                    Personalized Action Checklist
                  </div>
                  <ul className="space-y-1.5">
                    {advisory.actionChecklist.map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-xs text-slate-200"
                      >
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Indoor + Nutrition */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                      <Home className="h-3.5 w-3.5 text-indigo-400" />
                      Indoor Air Plan
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-300">
                      {advisory.indoorStrategy.map((tip, i) => (
                        <li key={i}>• {tip}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                      <Utensils className="h-3.5 w-3.5 text-amber-400" />
                      Recovery &amp; Nutrition
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-300">
                      {advisory.nutritionTip}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Column: 24h Forecast + What-If Simulator */}
          <div className="lg:col-span-6 space-y-6">
            <HourlyForecastChart
              hourly={aqiReport.hourly}
              safestWindow={aqiReport.safestWindow}
              peakWindow={aqiReport.peakWindow}
            />
            <ExposureSimulator
              ambientPm25={aqiReport.pollutants.pm25}
              profile={profile}
              outdoorHours={outdoorHours}
              onOutdoorHoursChange={setOutdoorHours}
            />
          </div>
        </section>

        {/* Bottom Row: VayuBot Copilot */}
        <section>
          <VayuBotPanel
            aqiReport={aqiReport}
            profile={profile}
            language={language}
            customApiKey={customApiKey}
          />
        </section>
      </main>

      {/* Gemini Key Modal */}
      {keyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gemini-key-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-950 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-cyan-400" />
                <h3 id="gemini-key-modal-title" className="text-sm font-bold text-white">
                  Connect Google Gemini API Key
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setKeyModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              VayuGuard works out-of-the-box with its built-in Smart Local AI Engine.
              Paste a Gemini API key below (kept only in your current browser session)
              to switch VayuPulse &amp; VayuBot to live{" "}
              <code className="text-cyan-300">gemini-2.5-flash</code> reasoning.
            </p>
            <input
              type="password"
              value={draftApiKey}
              onChange={(e) => setDraftApiKey(e.target.value)}
              placeholder="AIza..."
              aria-label="Google Gemini API key"
              className="mt-4 w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <div className="mt-4 flex items-center justify-end gap-2">
              {customApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomApiKey("");
                    setDraftApiKey("");
                    setKeyModalOpen(false);
                  }}
                  className="rounded-xl border border-rose-500/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10"
                >
                  Clear Key
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCustomApiKey(draftApiKey.trim());
                  setKeyModalOpen(false);
                }}
                className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Save for Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
