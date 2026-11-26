import { NextRequest, NextResponse } from "next/server";
import { generateAdvisory } from "@/lib/ai-engine";
import type { AdvisoryRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AdvisoryRequest;
    if (!body?.aqiReport?.city) {
      return NextResponse.json(
        { error: "Missing aqiReport payload" },
        { status: 400 }
      );
    }
    const advisory = await generateAdvisory(body);
    return NextResponse.json(advisory);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate advisory" },
      { status: 500 }
    );
  }
}
