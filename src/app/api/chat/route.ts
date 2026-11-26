import { NextRequest, NextResponse } from "next/server";
import { generateChatReply } from "@/lib/ai-engine";
import type { ChatRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ChatRequest;
    if (!body?.message?.trim() || !body?.aqiReport?.city) {
      return NextResponse.json(
        { error: "Missing message or aqiReport payload" },
        { status: 400 }
      );
    }
    const response = await generateChatReply(body);
    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process chat" },
      { status: 500 }
    );
  }
}
