import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as getAqi } from "@/app/api/aqi/route";
import { GET as getCities } from "@/app/api/cities/route";
import { POST as postAdvisory } from "@/app/api/advisory/route";
import { POST as postChat } from "@/app/api/chat/route";
import { INDIAN_CITIES, buildOfflineFallbackReport } from "@/lib/naqi";

describe("Next.js API Routes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("GET /api/cities returns curated cities when query is empty", async () => {
    const req = new NextRequest("http://localhost:3000/api/cities");
    const res = await getCities(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cities.length).toBe(INDIAN_CITIES.length);
  });

  it("GET /api/cities merges geocoding matches with local cities", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          results: [
            {
              id: 101,
              name: "Indore",
              admin1: "Madhya Pradesh",
              country: "India",
              country_code: "IN",
              latitude: 22.7196,
              longitude: 75.8577,
            },
          ],
        }),
      })
    );

    const req = new NextRequest("http://localhost:3000/api/cities?q=Indore");
    const res = await getCities(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cities.some((c: { name: string }) => c.name === "Indore")).toBe(true);
  });

  it("GET /api/aqi computes live CPCB NAQI from Open-Meteo payload", async () => {
    const hours = Array.from({ length: 24 }, (_, idx) => {
      const h = String(idx).padStart(2, "0");
      return `2026-11-26T${h}:00`;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          current: {
            pm2_5: 90,
            pm10: 140,
            nitrogen_dioxide: 42,
            sulphur_dioxide: 12,
            ozone: 55,
            carbon_monoxide: 1100,
            us_aqi: 169,
          },
          hourly: {
            time: hours,
            pm2_5: hours.map(() => 85),
            pm10: hours.map(() => 130),
            us_aqi: hours.map(() => 166),
          },
        }),
      })
    );

    const req = new NextRequest("http://localhost:3000/api/aqi?cityId=delhi");
    const res = await getAqi(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe("open-meteo-live");
    expect(body.naqi).toBe(200);
    expect(body.category).toBe("Moderate");
  });

  it("GET /api/aqi gracefully falls back to offline baseline when upstream fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));
    const req = new NextRequest("http://localhost:3000/api/aqi?cityId=mumbai");
    const res = await getAqi(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe("offline-baseline");
    expect(body.city.id).toBe("mumbai");
  });

  it("POST /api/advisory validates payload and returns advisory", async () => {
    const badReq = new NextRequest("http://localhost:3000/api/advisory", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const badRes = await postAdvisory(badReq);
    expect(badRes.status).toBe(400);

    vi.stubEnv("GEMINI_API_KEY", "");
    const report = buildOfflineFallbackReport(INDIAN_CITIES[0]);
    const goodReq = new NextRequest("http://localhost:3000/api/advisory", {
      method: "POST",
      body: JSON.stringify({
        aqiReport: report,
        profile: "asthma",
        activity: "Daily Commute",
        outdoorHours: 2,
        language: "en",
      }),
    });
    const goodRes = await postAdvisory(goodReq);
    expect(goodRes.status).toBe(200);
    const body = await goodRes.json();
    expect(body.headline).toBeTruthy();
    expect(body.actionChecklist.length).toBeGreaterThan(0);
  });

  it("POST /api/chat validates payload and returns grounded reply", async () => {
    const badReq = new NextRequest("http://localhost:3000/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: "   " }),
    });
    const badRes = await postChat(badReq);
    expect(badRes.status).toBe(400);

    vi.stubEnv("GEMINI_API_KEY", "");
    const report = buildOfflineFallbackReport(INDIAN_CITIES[4]); // Bengaluru
    const goodReq = new NextRequest("http://localhost:3000/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: "Should I wear a mask today?",
        history: [],
        aqiReport: report,
        profile: "general",
        language: "en",
      }),
    });
    const goodRes = await postChat(goodReq);
    expect(goodRes.status).toBe(200);
    const body = await goodRes.json();
    expect(body.reply).toContain("Bengaluru");
  });
});
