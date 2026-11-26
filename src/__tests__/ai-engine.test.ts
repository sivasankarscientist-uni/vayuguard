import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildLocalAdvisory,
  buildLocalChatReply,
  generateAdvisory,
  generateChatReply,
} from "@/lib/ai-engine";
import { INDIAN_CITIES, buildOfflineFallbackReport } from "@/lib/naqi";
import type { LanguageCode } from "@/lib/types";

describe("VayuGuard AI Engine (Local Fallback & Multilingual)", () => {
  const delhiReport = buildOfflineFallbackReport(INDIAN_CITIES[0]);

  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("GEMINI_API_KEY", "");
  });

  it.each<LanguageCode>(["en", "hi", "hinglish"])(
    "generates complete localized advisories in %s",
    (language) => {
      const advisory = buildLocalAdvisory({
        aqiReport: delhiReport,
        profile: "asthma",
        activity: "Morning Walk",
        outdoorHours: 2,
        language,
      });

      expect(advisory.engine).toBe("local-ai-engine");
      expect(advisory.riskScore).toBeGreaterThanOrEqual(8);
      expect(advisory.riskScore).toBeLessThanOrEqual(100);
      expect(advisory.headline.length).toBeGreaterThan(10);
      expect(advisory.actionChecklist.length).toBeGreaterThanOrEqual(3);
      expect(advisory.indoorStrategy.length).toBeGreaterThanOrEqual(2);
      expect(advisory.nutritionTip.length).toBeGreaterThan(10);
    }
  );

  it("falls back to local-ai-engine when no Gemini API key is present", async () => {
    const advisory = await generateAdvisory({
      aqiReport: delhiReport,
      profile: "elderly",
      activity: "Daily Commute",
      outdoorHours: 3,
      language: "en",
    });
    expect(advisory.engine).toBe("local-ai-engine");
    expect(advisory.riskLevel).toMatch(/Low|Moderate|High|Critical/);
  });

  it("answers topic-specific VayuBot chat queries across languages", async () => {
    const walkReply = buildLocalChatReply({
      message: "When is the safest time for a walk today?",
      history: [],
      aqiReport: delhiReport,
      profile: "general",
      language: "en",
    });
    expect(walkReply.reply).toContain(delhiReport.safestWindow.startHour);

    const purifierReply = buildLocalChatReply({
      message: "What HEPA purifier CADR do I need?",
      history: [],
      aqiReport: delhiReport,
      profile: "asthma",
      language: "hinglish",
    });
    expect(purifierReply.reply.toLowerCase()).toContain("cadr");

    const hindiReply = await generateChatReply({
      message: "Explain PM2.5 cigarette equivalent",
      history: [],
      aqiReport: delhiReport,
      profile: "child",
      language: "hi",
    });
    expect(hindiReply.engine).toBe("local-ai-engine");
    expect(hindiReply.reply).toContain("PM2.5");
  });
});
