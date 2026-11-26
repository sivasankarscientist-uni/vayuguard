import { describe, expect, it } from "vitest";
import {
  INDIAN_CITIES,
  buildOfflineFallbackReport,
  buildSubIndices,
  calculateExposureSimulation,
  computeSubIndex,
  estimateUsAqiFromPm25,
  findSafestWindow,
  getAqiCategory,
  getCategoryTheme,
} from "@/lib/naqi";
import type { HourlyAqiPoint } from "@/lib/types";

describe("CPCB NAQI Calculations", () => {
  it("computes accurate PM2.5 sub-indices across CPCB breakpoints", () => {
    expect(computeSubIndex("pm25", -10)).toBe(0);
    expect(computeSubIndex("pm25", 0)).toBe(0);
    expect(computeSubIndex("pm25", 30)).toBe(50);
    expect(computeSubIndex("pm25", 60)).toBe(100);
    expect(computeSubIndex("pm25", 90)).toBe(200);
    expect(computeSubIndex("pm25", 120)).toBe(300);
    expect(computeSubIndex("pm25", 250)).toBe(400);
    expect(computeSubIndex("pm25", 650)).toBe(500);
  });

  it("computes sub-indices for PM10, NO2, O3, SO2, and CO", () => {
    expect(computeSubIndex("pm10", 50)).toBe(50);
    expect(computeSubIndex("no2", 80)).toBe(100);
    expect(computeSubIndex("o3", 100)).toBe(100);
    expect(computeSubIndex("so2", 40)).toBe(50);
    expect(computeSubIndex("co", 2.0)).toBe(100);
  });

  it("maps NAQI values to the 6 official CPCB categories and themes", () => {
    expect(getAqiCategory(40)).toBe("Good");
    expect(getAqiCategory(90)).toBe("Satisfactory");
    expect(getAqiCategory(150)).toBe("Moderate");
    expect(getAqiCategory(250)).toBe("Poor");
    expect(getAqiCategory(350)).toBe("Very Poor");
    expect(getAqiCategory(450)).toBe("Severe");

    expect(getCategoryTheme("Good").color).toContain("emerald");
    expect(getCategoryTheme("Severe").color).toContain("purple");
  });

  it("builds formatted sub-indices for all 6 pollutants", () => {
    const subs = buildSubIndices({
      pm25: 120.44,
      pm10: 210.12,
      no2: 45.67,
      so2: 12.34,
      o3: 55.89,
      co: 1.456,
    });
    expect(subs).toHaveLength(6);
    expect(subs.find((s) => s.key === "pm25")?.value).toBe(120.4);
    expect(subs.find((s) => s.key === "co")?.value).toBe(1.46);
  });

  it("converts PM2.5 to US EPA AQI accurately", () => {
    expect(estimateUsAqiFromPm25(12)).toBe(50);
    expect(estimateUsAqiFromPm25(35.4)).toBe(100);
    expect(estimateUsAqiFromPm25(600)).toBe(500);
  });
});

describe("Safest Window & Exposure Simulator", () => {
  it("finds the lowest-average 3-hour window in hourly data", () => {
    const hourly: HourlyAqiPoint[] = [
      { time: "t0", hourLabel: "08:00", pm25: 150, pm10: 220, naqi: 320, usAqi: 200 },
      { time: "t1", hourLabel: "09:00", pm25: 140, pm10: 200, naqi: 310, usAqi: 195 },
      { time: "t2", hourLabel: "13:00", pm25: 55, pm10: 90, naqi: 92, usAqi: 148 },
      { time: "t3", hourLabel: "14:00", pm25: 48, pm10: 80, naqi: 80, usAqi: 132 },
      { time: "t4", hourLabel: "15:00", pm25: 52, pm10: 85, naqi: 87, usAqi: 141 },
      { time: "t5", hourLabel: "21:00", pm25: 160, pm10: 240, naqi: 330, usAqi: 210 },
    ];
    const win = findSafestWindow(hourly);
    expect(win.startHour).toBe("13:00");
    expect(win.endHour).toBe("15:00");
    expect(win.minNaqi).toBe(80);
    expect(win.avgNaqi).toBe(86);
  });

  it("handles short hourly arrays gracefully", () => {
    const shortHourly: HourlyAqiPoint[] = [
      { time: "t0", hourLabel: "10:00", pm25: 60, pm10: 90, naqi: 100, usAqi: 153 },
    ];
    const win = findSafestWindow(shortHourly);
    expect(win.startHour).toBe("10:00");
    expect(win.avgNaqi).toBe(100);
  });

  it("reduces effective PM2.5 dose with N95/N99 mask and HEPA purifier", () => {
    const unprotected = calculateExposureSimulation({
      ambientPm25: 160,
      outdoorHours: 4,
      maskType: "none",
      indoorPurifier: false,
      sensitivityMultiplier: 1.0,
    });
    const protectedSim = calculateExposureSimulation({
      ambientPm25: 160,
      outdoorHours: 4,
      maskType: "n95",
      indoorPurifier: true,
      sensitivityMultiplier: 1.0,
    });

    expect(unprotected.reductionPercent).toBe(0);
    expect(protectedSim.effectivePm25).toBeLessThan(unprotected.effectivePm25);
    expect(protectedSim.reductionPercent).toBeGreaterThan(65);
    expect(protectedSim.projectedCigarettes).toBeLessThan(unprotected.projectedCigarettes);
  });

  it("handles zero ambient PM2.5 without NaN", () => {
    const zeroSim = calculateExposureSimulation({
      ambientPm25: 0,
      outdoorHours: 2,
      maskType: "n95",
      indoorPurifier: true,
      sensitivityMultiplier: 1.0,
    });
    expect(zeroSim.effectivePm25).toBe(0);
    expect(zeroSim.reductionPercent).toBe(0);
    expect(zeroSim.effectiveRiskScore).toBe(5);
  });

  it("builds a complete offline fallback report for any city", () => {
    const delhi = INDIAN_CITIES[0];
    const report = buildOfflineFallbackReport(delhi);
    expect(report.source).toBe("offline-baseline");
    expect(report.hourly).toHaveLength(24);
    expect(report.subIndices).toHaveLength(6);
    expect(report.naqi).toBeGreaterThan(100);
  });
});
