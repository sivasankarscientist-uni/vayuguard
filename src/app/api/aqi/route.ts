import { NextRequest, NextResponse } from "next/server";
import {
  INDIAN_CITIES,
  buildOfflineFallbackReport,
  buildSubIndices,
  computeSubIndex,
  estimateUsAqiFromPm25,
  findSafestWindow,
  getAqiCategory,
} from "@/lib/naqi";
import type { AqiReport, CityOption, HourlyAqiPoint, PollutantBreakdown } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const cityId = searchParams.get("cityId");
  const latParam = searchParams.get("lat");
  const lonParam = searchParams.get("lon");
  const nameParam = searchParams.get("name");
  const stateParam = searchParams.get("state");

  let city: CityOption =
    INDIAN_CITIES.find((c) => c.id === cityId) ?? INDIAN_CITIES[0];

  if (latParam && lonParam) {
    const lat = Number(latParam);
    const lon = Number(lonParam);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      city = {
        id: cityId ?? `custom-${lat.toFixed(2)}-${lon.toFixed(2)}`,
        name: nameParam?.trim() || "Custom Location",
        state: stateParam?.trim() || "India",
        lat,
        lon,
        regionTag: "Custom",
      };
    }
  }

  try {
    const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
    url.searchParams.set("latitude", String(city.lat));
    url.searchParams.set("longitude", String(city.lon));
    url.searchParams.set(
      "current",
      "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi"
    );
    url.searchParams.set("hourly", "pm10,pm2_5,us_aqi");
    url.searchParams.set("timezone", "Asia/Kolkata");
    url.searchParams.set("forecast_days", "2");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const data = await res.json();
    const cur = data?.current ?? {};

    const pollutants: PollutantBreakdown = {
      pm25: Number(cur.pm2_5 ?? 45),
      pm10: Number(cur.pm10 ?? 80),
      no2: Number(cur.nitrogen_dioxide ?? 28),
      so2: Number(cur.sulphur_dioxide ?? 10),
      o3: Number(cur.ozone ?? 42),
      co: Number(((cur.carbon_monoxide ?? 600) / 1000).toFixed(2)),
    };

    const hourlyTimes: string[] = data?.hourly?.time ?? [];
    const hourlyPm25: number[] = data?.hourly?.pm2_5 ?? [];
    const hourlyPm10: number[] = data?.hourly?.pm10 ?? [];
    const hourlyUsAqi: number[] = data?.hourly?.us_aqi ?? [];

    // Slice 24 hours starting near current local time
    const nowIsoPrefix = new Date(
      Date.now() + 5.5 * 3600 * 1000
    )
      .toISOString()
      .slice(0, 13);
    let startIdx = hourlyTimes.findIndex((t) => t.slice(0, 13) >= nowIsoPrefix);
    if (startIdx < 0) startIdx = 0;

    const hourly: HourlyAqiPoint[] = [];
    for (let i = startIdx; i < Math.min(hourlyTimes.length, startIdx + 24); i++) {
      const pm25Val = Number((hourlyPm25[i] ?? pollutants.pm25).toFixed(1));
      const pm10Val = Number((hourlyPm10[i] ?? pollutants.pm10).toFixed(1));
      const naqiVal = Math.max(
        computeSubIndex("pm25", pm25Val),
        computeSubIndex("pm10", pm10Val)
      );
      const timeStr = hourlyTimes[i];
      hourly.push({
        time: timeStr,
        hourLabel: timeStr.slice(11, 16) || `${String(i % 24).padStart(2, "0")}:00`,
        pm25: pm25Val,
        pm10: pm10Val,
        naqi: naqiVal,
        usAqi: Math.round(hourlyUsAqi[i] ?? estimateUsAqiFromPm25(pm25Val)),
      });
    }

    const subIndices = buildSubIndices(pollutants);
    const dominant = [...subIndices].sort((a, b) => b.subIndex - a.subIndex)[0];
    const naqi = dominant.subIndex;
    const peak =
      hourly.length > 0
        ? [...hourly].sort((a, b) => b.naqi - a.naqi)[0]
        : { hourLabel: "08:00", naqi };

    const report: AqiReport = {
      city,
      fetchedAt: new Date().toISOString(),
      source: "open-meteo-live",
      naqi,
      usAqi: Math.round(cur.us_aqi ?? estimateUsAqiFromPm25(pollutants.pm25)),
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

    return NextResponse.json(report);
  } catch {
    const fallback = buildOfflineFallbackReport(city);
    return NextResponse.json(fallback);
  }
}
