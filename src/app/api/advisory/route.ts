import { NextRequest, NextResponse } from "next/server";
import { generateAdvisory } from "@/lib/ai-engine";
import { HEALTH_PROFILES } from "@/lib/naqi";
import type { AdvisoryRequest, HealthProfileId, LanguageCode } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_LANGUAGES = new Set<LanguageCode>(["en", "hi", "hinglish"]);
const ALLOWED_PROFILES = new Set<HealthProfileId>(
  HEALTH_PROFILES.map((p) => p.id)
);

/**
 * Generates a personalized respiratory protection advisory for the submitted telemetry.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<AdvisoryRequest>;
    if (!body?.aqiReport?.city || typeof body.aqiReport.naqi !== "number") {
      return NextResponse.json(
        { error: "Missing or invalid aqiReport payload" },
        { status: 400 }
      );
    }

    const profile: HealthProfileId = ALLOWED_PROFILES.has(
      body.profile as HealthProfileId
    )
      ? (body.profile as HealthProfileId)
      : "general";

    const language: LanguageCode = ALLOWED_LANGUAGES.has(
      body.language as LanguageCode
    )
      ? (body.language as LanguageCode)
      : "en";

    const outdoorHours = Number.isFinite(Number(body.outdoorHours))
      ? Math.min(24, Math.max(0.5, Number(body.outdoorHours)))
      : 2;

    const activity = String(body.activity || "Daily Commute")
      .trim()
      .slice(0, 80);

    const advisory = await generateAdvisory({
      aqiReport: body.aqiReport,
      profile,
      activity: activity || "Daily Commute",
      outdoorHours,
      language,
      customApiKey:
        typeof body.customApiKey === "string"
          ? body.customApiKey.slice(0, 256)
          : undefined,
    });

    return NextResponse.json(advisory);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate advisory" },
      { status: 500 }
    );
  }
}
