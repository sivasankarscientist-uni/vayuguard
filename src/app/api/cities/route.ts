import { NextRequest, NextResponse } from "next/server";
import { INDIAN_CITIES } from "@/lib/naqi";
import type { CityOption } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  if (!query) {
    return NextResponse.json({ cities: INDIAN_CITIES });
  }

  const localMatches = INDIAN_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.state.toLowerCase().includes(query.toLowerCase())
  );

  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", query);
    url.searchParams.set("count", "6");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url.toString(), { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) {
      return NextResponse.json({ cities: localMatches });
    }

    const data = await res.json();
    const results: Array<{
      id?: number;
      name: string;
      admin1?: string;
      country?: string;
      country_code?: string;
      latitude: number;
      longitude: number;
    }> = data?.results ?? [];

    const mapped: CityOption[] = results.map((item) => ({
      id: `geo-${item.id ?? `${item.latitude}-${item.longitude}`}`,
      name: item.name,
      state: [item.admin1, item.country].filter(Boolean).join(", ") || "Global",
      lat: item.latitude,
      lon: item.longitude,
      regionTag: item.country_code === "IN" ? "India" : item.country_code || "Global",
    }));

    // Prioritize India results first, merge without duplicates
    const sorted = [...mapped].sort((a, b) => {
      if (a.regionTag === "India" && b.regionTag !== "India") return -1;
      if (a.regionTag !== "India" && b.regionTag === "India") return 1;
      return 0;
    });

    const combined = [...localMatches];
    for (const item of sorted) {
      if (!combined.some((c) => c.name.toLowerCase() === item.name.toLowerCase())) {
        combined.push(item);
      }
    }

    return NextResponse.json({ cities: combined.slice(0, 8) });
  } catch {
    return NextResponse.json({ cities: localMatches });
  }
}
