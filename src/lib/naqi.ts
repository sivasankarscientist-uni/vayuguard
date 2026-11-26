import type {
  AqiCategory,
  AqiReport,
  CityOption,
  HealthProfileId,
  HourlyAqiPoint,
  PollutantBreakdown,
  SafeWindow,
  SubIndexItem,
} from "./types";

export const INDIAN_CITIES: CityOption[] = [
  { id: "delhi", name: "New Delhi", state: "Delhi NCR", lat: 28.6139, lon: 77.209, regionTag: "North" },
  { id: "gurugram", name: "Gurugram", state: "Haryana", lat: 28.4595, lon: 77.0266, regionTag: "NCR" },
  { id: "noida", name: "Noida", state: "Uttar Pradesh", lat: 28.5355, lon: 77.391, regionTag: "NCR" },
  { id: "mumbai", name: "Mumbai", state: "Maharashtra", lat: 19.076, lon: 72.8777, regionTag: "West" },
  { id: "bengaluru", name: "Bengaluru", state: "Karnataka", lat: 12.9716, lon: 77.5946, regionTag: "South" },
  { id: "hyderabad", name: "Hyderabad", state: "Telangana", lat: 17.385, lon: 78.4867, regionTag: "South" },
  { id: "chennai", name: "Chennai", state: "Tamil Nadu", lat: 13.0827, lon: 80.2707, regionTag: "South" },
  { id: "kolkata", name: "Kolkata", state: "West Bengal", lat: 22.5726, lon: 88.3639, regionTag: "East" },
  { id: "pune", name: "Pune", state: "Maharashtra", lat: 18.5204, lon: 73.8567, regionTag: "West" },
  { id: "lucknow", name: "Lucknow", state: "Uttar Pradesh", lat: 26.8467, lon: 80.9462, regionTag: "North" },
  { id: "patna", name: "Patna", state: "Bihar", lat: 25.5941, lon: 85.1376, regionTag: "East" },
  { id: "jaipur", name: "Jaipur", state: "Rajasthan", lat: 26.9124, lon: 75.7873, regionTag: "North" },
];

export interface HealthProfileMeta {
  id: HealthProfileId;
  label: string;
  shortLabel: string;
  sensitivityMultiplier: number;
  description: string;
}

export const HEALTH_PROFILES: HealthProfileMeta[] = [
  {
    id: "general",
    label: "Healthy Adult",
    shortLabel: "Adult",
    sensitivityMultiplier: 1.0,
    description: "Standard daily commute & indoor/outdoor routine.",
  },
  {
    id: "asthma",
    label: "Asthma / Respiratory",
    shortLabel: "Asthma",
    sensitivityMultiplier: 1.55,
    description: "Heightened airway reactivity to PM2.5, NO2 & ozone.",
  },
  {
    id: "elderly",
    label: "Senior Citizen (60+)",
    shortLabel: "Senior 60+",
    sensitivityMultiplier: 1.4,
    description: "Cardiopulmonary sensitivity to fine particulate spikes.",
  },
  {
    id: "child",
    label: "Child / School Commute",
    shortLabel: "Child",
    sensitivityMultiplier: 1.45,
    description: "Developing lungs with higher breathing rate per kg.",
  },
  {
    id: "runner",
    label: "Outdoor Athlete / Runner",
    shortLabel: "Athlete",
    sensitivityMultiplier: 1.35,
    description: "Deep lung ventilation increases inhaled PM2.5 dose.",
  },
  {
    id: "pregnant",
    label: "Expecting Mother",
    shortLabel: "Maternal",
    sensitivityMultiplier: 1.45,
    description: "Minimizing systemic inflammation & ultrafine exposure.",
  },
];

type Breakpoint = [number, number, number, number]; // [cLow, cHigh, iLow, iHigh]

const CPCB_BREAKPOINTS: Record<keyof PollutantBreakdown, Breakpoint[]> = {
  pm25: [
    [0, 30, 0, 50],
    [30.01, 60, 51, 100],
    [60.01, 90, 101, 200],
    [90.01, 120, 201, 300],
    [120.01, 250, 301, 400],
    [250.01, 500, 401, 500],
  ],
  pm10: [
    [0, 50, 0, 50],
    [50.01, 100, 51, 100],
    [100.01, 250, 101, 200],
    [250.01, 350, 201, 300],
    [350.01, 430, 301, 400],
    [430.01, 800, 401, 500],
  ],
  no2: [
    [0, 40, 0, 50],
    [40.01, 80, 51, 100],
    [80.01, 180, 101, 200],
    [180.01, 280, 201, 300],
    [280.01, 400, 301, 400],
    [400.01, 800, 401, 500],
  ],
  o3: [
    [0, 50, 0, 50],
    [50.01, 100, 51, 100],
    [100.01, 168, 101, 200],
    [168.01, 208, 201, 300],
    [208.01, 748, 301, 400],
    [748.01, 1000, 401, 500],
  ],
  so2: [
    [0, 40, 0, 50],
    [40.01, 80, 51, 100],
    [80.01, 380, 101, 200],
    [380.01, 800, 201, 300],
    [800.01, 1600, 301, 400],
    [1600.01, 2400, 401, 500],
  ],
  co: [
    [0, 1.0, 0, 50],
    [1.01, 2.0, 51, 100],
    [2.01, 10.0, 101, 200],
    [10.01, 17.0, 201, 300],
    [17.01, 34.0, 301, 400],
    [34.01, 60.0, 401, 500],
  ],
};

export function computeSubIndex(pollutant: keyof PollutantBreakdown, value: number): number {
  const safeVal = Math.max(0, value);
  const ranges = CPCB_BREAKPOINTS[pollutant];
  for (const [cLow, cHigh, iLow, iHigh] of ranges) {
    if (safeVal <= cHigh) {
      const ratio = (safeVal - cLow) / Math.max(0.0001, cHigh - cLow);
      return Math.round(iLow + Math.max(0, ratio) * (iHigh - iLow));
    }
  }
  return 500;
}

export function getAqiCategory(naqi: number): AqiCategory {
  if (naqi <= 50) return "Good";
  if (naqi <= 100) return "Satisfactory";
  if (naqi <= 200) return "Moderate";
  if (naqi <= 300) return "Poor";
  if (naqi <= 400) return "Very Poor";
  return "Severe";
}

export function getCategoryTheme(category: AqiCategory): {
  color: string;
  bg: string;
  border: string;
  glow: string;
  badge: string;
} {
  switch (category) {
    case "Good":
      return {
        color: "text-emerald-400",
        bg: "bg-emerald-500/15",
        border: "border-emerald-500/30",
        glow: "from-emerald-500/20 via-teal-500/5 to-transparent",
        badge: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
      };
    case "Satisfactory":
      return {
        color: "text-lime-400",
        bg: "bg-lime-500/15",
        border: "border-lime-500/30",
        glow: "from-lime-500/20 via-emerald-500/5 to-transparent",
        badge: "bg-lime-500/20 text-lime-300 border-lime-400/30",
      };
    case "Moderate":
      return {
        color: "text-amber-400",
        bg: "bg-amber-500/15",
        border: "border-amber-500/30",
        glow: "from-amber-500/20 via-orange-500/5 to-transparent",
        badge: "bg-amber-500/20 text-amber-300 border-amber-400/30",
      };
    case "Poor":
      return {
        color: "text-orange-400",
        bg: "bg-orange-500/15",
        border: "border-orange-500/30",
        glow: "from-orange-500/20 via-red-500/5 to-transparent",
        badge: "bg-orange-500/20 text-orange-300 border-orange-400/30",
      };
    case "Very Poor":
      return {
        color: "text-rose-400",
        bg: "bg-rose-500/15",
        border: "border-rose-500/30",
        glow: "from-rose-500/25 via-red-500/10 to-transparent",
        badge: "bg-rose-500/20 text-rose-300 border-rose-400/30",
      };
    case "Severe":
      return {
        color: "text-purple-300",
        bg: "bg-purple-500/20",
        border: "border-purple-500/40",
        glow: "from-purple-600/25 via-rose-600/10 to-transparent",
        badge: "bg-purple-500/25 text-purple-200 border-purple-400/40",
      };
  }
}

export function buildSubIndices(p: PollutantBreakdown): SubIndexItem[] {
  return [
    { key: "pm25", label: "PM2.5", value: Number(p.pm25.toFixed(1)), unit: "µg/m³", subIndex: computeSubIndex("pm25", p.pm25), safeLimit: 60 },
    { key: "pm10", label: "PM10", value: Number(p.pm10.toFixed(1)), unit: "µg/m³", subIndex: computeSubIndex("pm10", p.pm10), safeLimit: 100 },
    { key: "no2", label: "NO₂", value: Number(p.no2.toFixed(1)), unit: "µg/m³", subIndex: computeSubIndex("no2", p.no2), safeLimit: 80 },
    { key: "o3", label: "O₃", value: Number(p.o3.toFixed(1)), unit: "µg/m³", subIndex: computeSubIndex("o3", p.o3), safeLimit: 100 },
    { key: "so2", label: "SO₂", value: Number(p.so2.toFixed(1)), unit: "µg/m³", subIndex: computeSubIndex("so2", p.so2), safeLimit: 80 },
    { key: "co", label: "CO", value: Number(p.co.toFixed(2)), unit: "mg/m³", subIndex: computeSubIndex("co", p.co), safeLimit: 2.0 },
  ];
}

export function findSafestWindow(hourly: HourlyAqiPoint[]): SafeWindow {
  if (hourly.length < 3) {
    return {
      startHour: hourly[0]?.hourLabel ?? "13:00",
      endHour: hourly[hourly.length - 1]?.hourLabel ?? "16:00",
      avgNaqi: hourly[0]?.naqi ?? 100,
      minNaqi: hourly[0]?.naqi ?? 100,
      reason: "Mid-afternoon thermal mixing typically disperses ground-level particulates.",
    };
  }

  let bestIdx = 0;
  let bestAvg = Infinity;
  let bestMin = Infinity;

  for (let i = 0; i <= hourly.length - 3; i++) {
    const slice = hourly.slice(i, i + 3);
    const avg = slice.reduce((acc, item) => acc + item.naqi, 0) / 3;
    const min = Math.min(...slice.map((item) => item.naqi));
    if (avg < bestAvg) {
      bestAvg = avg;
      bestMin = min;
      bestIdx = i;
    }
  }

  const start = hourly[bestIdx];
  const end = hourly[Math.min(hourly.length - 1, bestIdx + 2)];

  return {
    startHour: start.hourLabel,
    endHour: end.hourLabel,
    avgNaqi: Math.round(bestAvg),
    minNaqi: Math.round(bestMin),
    reason: "Lowest projected 3-hour PM2.5 & PM10 accumulation window in the next 24 hours.",
  };
}

export function estimateUsAqiFromPm25(pm25: number): number {
  const c = Math.max(0, pm25);
  const bp: Breakpoint[] = [
    [0, 12.0, 0, 50],
    [12.1, 35.4, 51, 100],
    [35.5, 55.4, 101, 150],
    [55.5, 150.4, 151, 200],
    [150.5, 250.4, 201, 300],
    [250.5, 500.4, 301, 500],
  ];
  for (const [cLow, cHigh, iLow, iHigh] of bp) {
    if (c <= cHigh) {
      return Math.round(iLow + ((c - cLow) / Math.max(0.01, cHigh - cLow)) * (iHigh - iLow));
    }
  }
  return 500;
}

export function calculateExposureSimulation(params: {
  ambientPm25: number;
  outdoorHours: number;
  maskType: "none" | "surgical" | "n95" | "n99";
  indoorPurifier: boolean;
  sensitivityMultiplier: number;
}): {
  effectivePm25: number;
  baselinePm25: number;
  reductionPercent: number;
  projectedCigarettes: number;
  effectiveRiskScore: number;
} {
  const { ambientPm25, outdoorHours, maskType, indoorPurifier, sensitivityMultiplier } = params;
  const maskRetention: Record<typeof maskType, number> = {
    none: 0,
    surgical: 0.35,
    n95: 0.85,
    n99: 0.94,
  };

  const outdoorFraction = Math.min(24, Math.max(0, outdoorHours)) / 24;
  const indoorFraction = 1 - outdoorFraction;

  // Typical indoor infiltration without purifier ~ 0.65 of outdoor PM2.5; with HEPA purifier ~ 0.18
  const indoorFactor = indoorPurifier ? 0.18 : 0.65;
  const outdoorFactor = 1 - maskRetention[maskType];

  const effectivePm25 = ambientPm25 * (outdoorFraction * outdoorFactor + indoorFraction * indoorFactor);
  const baselinePm25 = ambientPm25 * (outdoorFraction * 1 + indoorFraction * 0.65);

  const reductionPercent =
    baselinePm25 > 0 ? Math.max(0, Math.round(((baselinePm25 - effectivePm25) / baselinePm25) * 100)) : 0;

  const projectedCigarettes = Number((effectivePm25 / 22).toFixed(1));
  const rawRisk = Math.min(100, Math.round((effectivePm25 / 160) * 75 * sensitivityMultiplier));

  return {
    effectivePm25: Number(effectivePm25.toFixed(1)),
    baselinePm25: Number(baselinePm25.toFixed(1)),
    reductionPercent,
    projectedCigarettes,
    effectiveRiskScore: Math.max(5, rawRisk),
  };
}

/**
 * Generates a realistic offline baseline dataset for a city when network access
 * to Open-Meteo is unavailable so the hackathon demo remains 100% functional.
 */
export function buildOfflineFallbackReport(city: CityOption): AqiReport {
  const baselineById: Record<string, PollutantBreakdown> = {
    delhi: { pm25: 168, pm10: 274, no2: 64, so2: 18, o3: 46, co: 1.9 },
    gurugram: { pm25: 152, pm10: 255, no2: 58, so2: 16, o3: 48, co: 1.7 },
    noida: { pm25: 162, pm10: 268, no2: 61, so2: 17, o3: 44, co: 1.8 },
    mumbai: { pm25: 76, pm10: 138, no2: 45, so2: 14, o3: 52, co: 1.1 },
    bengaluru: { pm25: 38, pm10: 68, no2: 29, so2: 9, o3: 48, co: 0.7 },
    hyderabad: { pm25: 54, pm10: 96, no2: 34, so2: 11, o3: 51, co: 0.9 },
    chennai: { pm25: 42, pm10: 78, no2: 31, so2: 12, o3: 49, co: 0.8 },
    kolkata: { pm25: 114, pm10: 192, no2: 52, so2: 16, o3: 45, co: 1.5 },
    pune: { pm25: 62, pm10: 112, no2: 38, so2: 11, o3: 54, co: 0.95 },
    lucknow: { pm25: 138, pm10: 224, no2: 49, so2: 15, o3: 43, co: 1.6 },
    patna: { pm25: 144, pm10: 236, no2: 46, so2: 14, o3: 41, co: 1.5 },
    jaipur: { pm25: 94, pm10: 176, no2: 41, so2: 13, o3: 53, co: 1.1 },
  };

  const pollutants = baselineById[city.id] ?? {
    pm25: 82,
    pm10: 146,
    no2: 39,
    so2: 12,
    o3: 48,
    co: 1.1,
  };

  const now = new Date();
  const hourly: HourlyAqiPoint[] = Array.from({ length: 24 }, (_, idx) => {
    const dt = new Date(now.getTime() + idx * 3600 * 1000);
    const hour = dt.getHours();
    // Realistic diurnal pattern: lower mid-afternoon (13-16), higher late night / early morning
    const diurnalFactor =
      hour >= 12 && hour <= 16
        ? 0.72
        : hour >= 6 && hour <= 9
        ? 1.18
        : hour >= 20 || hour <= 4
        ? 1.15
        : 0.95;

    const pm25 = Number((pollutants.pm25 * diurnalFactor).toFixed(1));
    const pm10 = Number((pollutants.pm10 * diurnalFactor).toFixed(1));
    const naqi = Math.max(computeSubIndex("pm25", pm25), computeSubIndex("pm10", pm10));
    return {
      time: dt.toISOString(),
      hourLabel: `${String(hour).padStart(2, "0")}:00`,
      pm25,
      pm10,
      naqi,
      usAqi: estimateUsAqiFromPm25(pm25),
    };
  });

  const subIndices = buildSubIndices(pollutants);
  const dominant = [...subIndices].sort((a, b) => b.subIndex - a.subIndex)[0];
  const naqi = dominant.subIndex;
  const peak = [...hourly].sort((a, b) => b.naqi - a.naqi)[0];

  return {
    city,
    fetchedAt: now.toISOString(),
    source: "offline-baseline",
    naqi,
    usAqi: estimateUsAqiFromPm25(pollutants.pm25),
    category: getAqiCategory(naqi),
    dominantPollutant: dominant.label,
    cigaretteEquivalent: Number((pollutants.pm25 / 22).toFixed(1)),
    pollutants,
    subIndices,
    hourly,
    safestWindow: findSafestWindow(hourly),
    peakWindow: {
      hourLabel: peak.hourLabel,
      naqi: peak.naqi,
    },
  };
}
