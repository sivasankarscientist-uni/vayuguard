import { NextRequest, NextResponse } from "next/server";
import { generateChatReply } from "@/lib/ai-engine";
import { HEALTH_PROFILES } from "@/lib/naqi";
import type { ChatRequest, HealthProfileId, LanguageCode } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_LANGUAGES = new Set<LanguageCode>(["en", "hi", "hinglish"]);
const ALLOWED_PROFILES = new Set<HealthProfileId>(
  HEALTH_PROFILES.map((p) => p.id)
);

/**
 * Handles telemetry-grounded VayuBot conversational queries.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<ChatRequest>;
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (!message || !body?.aqiReport?.city) {
      return NextResponse.json(
        { error: "Missing message or aqiReport payload" },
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

    const safeHistory = Array.isArray(body.history)
      ? body.history
          .filter(
            (m) =>
              m &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string"
          )
          .slice(-10)
          .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }))
      : [];

    const response = await generateChatReply({
      message: message.slice(0, 600),
      history: safeHistory,
      aqiReport: body.aqiReport,
      profile,
      language,
      customApiKey:
        typeof body.customApiKey === "string"
          ? body.customApiKey.slice(0, 256)
          : undefined,
    });

    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process chat" },
      { status: 500 }
    );
  }
}
