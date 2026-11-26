import { GoogleGenAI } from "@google/genai";
import { HEALTH_PROFILES } from "./naqi";
import type {
  AdvisoryRequest,
  AdvisoryResponse,
  ChatRequest,
  ChatResponse,
  LanguageCode,
} from "./types";

function getLanguageInstruction(lang: LanguageCode): string {
  switch (lang) {
    case "hi":
      return "Respond strictly in natural, clear Hindi (Devanagari script) suitable for Indian families.";
    case "hinglish":
      return "Respond in warm, crisp Hinglish (Hindi written in Latin script mixed with clear English medical/AQI terms like N95, PM2.5, AQI).";
    default:
      return "Respond in crisp, actionable English tailored to Indian urban living.";
  }
}

function resolveApiKey(customApiKey?: string): string | undefined {
  const trimmed = customApiKey?.trim();
  if (trimmed) return trimmed;
  const envKey = process.env.GEMINI_API_KEY?.trim();
  return envKey || undefined;
}

function computeRiskScore(req: AdvisoryRequest): {
  riskScore: number;
  riskLevel: AdvisoryResponse["riskLevel"];
} {
  const profileMeta =
    HEALTH_PROFILES.find((p) => p.id === req.profile) ?? HEALTH_PROFILES[0];
  const base = (req.aqiReport.naqi / 400) * 75;
  const durationFactor = 0.8 + Math.min(8, Math.max(0.5, req.outdoorHours)) * 0.05;
  const score = Math.min(
    100,
    Math.max(8, Math.round(base * profileMeta.sensitivityMultiplier * durationFactor))
  );

  let riskLevel: AdvisoryResponse["riskLevel"] = "Low";
  if (score >= 78) riskLevel = "Critical";
  else if (score >= 55) riskLevel = "High";
  else if (score >= 30) riskLevel = "Moderate";

  return { riskScore: score, riskLevel };
}

export function buildLocalAdvisory(req: AdvisoryRequest): AdvisoryResponse {
  const { aqiReport, profile, activity, outdoorHours, language } = req;
  const profileMeta =
    HEALTH_PROFILES.find((p) => p.id === profile) ?? HEALTH_PROFILES[0];
  const { riskScore, riskLevel } = computeRiskScore(req);
  const { naqi, category, dominantPollutant, safestWindow, city, pollutants } = aqiReport;

  const needN95 = naqi > 150 || (naqi > 90 && profile !== "general");
  const needStayIndoors = naqi > 250 || (naqi > 180 && profile !== "general");

  if (language === "hi") {
    return {
      engine: "local-ai-engine",
      modelUsed: "VayuGuard Local Intelligence v1",
      riskLevel,
      riskScore,
      headline: `${city.name} में NAQI ${naqi} (${category}) — ${profileMeta.label} के लिए ${riskLevel === "Critical" || riskLevel === "High" ? "उच्च सतर्कता" : "नियंत्रित जोखिम"}`,
      summary: `वर्तमान में ${dominantPollutant} प्रमुख प्रदूषक है (PM2.5: ${pollutants.pm25} µg/m³)। ${outdoorHours} घंटे की "${activity}" गतिविधि के लिए सुरक्षा सावधानियाँ अपनाएँ।`,
      maskRecommendation: needN95
        ? "बाहर निकलते समय अच्छी फिटिंग वाला N95 या N99 मास्क अनिवार्य रूप से पहनें। कपड़े का मास्क PM2.5 को नहीं रोकता।"
        : "सामान्य बाहर जाने पर मास्क वैकल्पिक है, लेकिन व्यस्त ट्रैफिक वाले चौराहों पर N95 रखें।",
      safeWindowAdvice: `आज सबसे सुरक्षित बाहरी समय ${safestWindow.startHour} से ${safestWindow.endHour} के बीच है (औसत NAQI ~${safestWindow.avgNaqi})।`,
      actionChecklist: [
        needStayIndoors
          ? "सुबह जल्दी या देर रात भारी बाहरी व्यायाम टालें; इनडोर स्ट्रेचिंग चुनें।"
          : `अपनी "${activity}" को ${safestWindow.startHour}–${safestWindow.endHour} के सुरक्षित स्लॉट में रखें।`,
        profile === "asthma"
          ? "अपना रेस्क्यू इनहेलर (salbutamol) हमेशा साथ रखें और सीने में जकड़न पर तुरंत अंदर आ जाएँ।"
          : "व्यस्त मुख्य सड़कों के बजाय कम ट्रैफिक वाली गलियों का रास्ता चुनें।",
        "घर लौटने पर चेहरा धोएँ और गुनगुने पानी से गरारे करें ताकि गले में जमा कण साफ हों।",
      ],
      indoorStrategy: [
        naqi > 150
          ? "सुबह 6–9 और रात में खिड़कियाँ बंद रखें; दोपहर में केवल 15 मिनट क्रॉस-वेंटिलेशन करें।"
          : "दोपहर के साफ समय में घर की खिड़कियाँ खोलकर हवा बदलें।",
        "यदि संभव हो तो बेडरूम में HEPA एयर प्यूरीफायर चलाएँ या गीले पोंछे से धूल साफ रखें।",
      ],
      nutritionTip:
        "आँवला, हल्दी-अदरक का काढ़ा, विटामिन-C युक्त फल और पर्याप्त पानी लें ताकि ऑक्सीडेटिव तनाव कम हो।",
      generatedAt: new Date().toISOString(),
    };
  }

  if (language === "hinglish") {
    return {
      engine: "local-ai-engine",
      modelUsed: "VayuGuard Local Intelligence v1",
      riskLevel,
      riskScore,
      headline: `${city.name} mein NAQI ${naqi} (${category}) — ${profileMeta.shortLabel} ke liye ${riskLevel} Risk`,
      summary: `Abhi main culprit ${dominantPollutant} hai (PM2.5 ${pollutants.pm25} µg/m³). Aapke ${outdoorHours}h "${activity}" plan ke hisaab se smart protection zaroori hai.`,
      maskRecommendation: needN95
        ? "Fitted N95 ya N99 mask zaroor pehnein — normal cloth/surgical mask PM2.5 ko filter nahi karta."
        : "Normal areas mein mask optional hai, par heavy traffic ya construction zone mein N95 use karein.",
      safeWindowAdvice: `Aaj bahar jaane ka best window ${safestWindow.startHour} se ${safestWindow.endHour} hai (avg NAQI ~${safestWindow.avgNaqi}).`,
      actionChecklist: [
        needStayIndoors
          ? "Early morning ya late night outdoor cardio avoid karein; indoor workout better rahega."
          : `"${activity}" ko ${safestWindow.startHour}–${safestWindow.endHour} wale cleanest slot mein schedule karein.`,
        profile === "asthma"
          ? "Apna rescue inhaler hamesha pocket mein rakhein aur wheezing feel hone par turant indoor shift karein."
          : "Main arterial roads ki jagah inner tree-lined lanes prefer karein — NO2 exposure 30% kam hota hai.",
        "Ghar aakar face wash aur warm saline gargle karein taaki settled dust clear ho jaaye.",
      ],
      indoorStrategy: [
        naqi > 150
          ? "Peak smog hours (6–9 AM & night) mein windows sealed rakhein; sirf afternoon dip mein ventilate karein."
          : "Afternoon cleanest hours mein 20 mins cross-ventilation zaroor karein.",
        "Dry sweeping ki jagah wet mopping karein aur bedroom mein HEPA purifier Sleep/Auto mode par rakhein.",
      ],
      nutritionTip:
        "Tulsi-adrak tea, amla, aur Vitamin-C/Omega-3 rich foods add karein — yeh lung inflammation ko calm karne mein help karte hain.",
      generatedAt: new Date().toISOString(),
    };
  }

  return {
    engine: "local-ai-engine",
    modelUsed: "VayuGuard Local Intelligence v1",
    riskLevel,
    riskScore,
    headline: `${city.name} NAQI ${naqi} (${category}) — ${riskLevel} Risk for ${profileMeta.label}`,
    summary: `${dominantPollutant} is currently the primary driver (PM2.5 at ${pollutants.pm25} µg/m³). Planning ${outdoorHours}h of "${activity}" calls for targeted timing and filtration.`,
    maskRecommendation: needN95
      ? "Wear a snug, nose-pin-sealed N95 or N99 respirator outdoors. Surgical or cloth masks let fine PM2.5 pass through."
      : "Mask optional in low-traffic zones, but keep an N95 handy near busy junctions or dusty corridors.",
    safeWindowAdvice: `Best outdoor window today is ${safestWindow.startHour}–${safestWindow.endHour} (projected avg NAQI ~${safestWindow.avgNaqi}).`,
    actionChecklist: [
      needStayIndoors
        ? `Move "${activity}" indoors or trim exposure; avoid dawn/late-evening inversion spikes.`
        : `Shift "${activity}" into the ${safestWindow.startHour}–${safestWindow.endHour} clean-air window.`,
      profile === "asthma"
        ? "Keep your rescue inhaler accessible and pre-check peak flow if stepping into >150 NAQI air."
        : "Route commutes along inner streets rather than arterial highways to cut NO₂ & brake-dust exposure.",
      "Rinse nasal passages or wash face upon returning indoors to clear settled coarse particulates.",
    ],
    indoorStrategy: [
      naqi > 150
        ? "Seal windows during morning/evening rush hours; briefly cross-ventilate only during afternoon dispersion."
        : "Open windows for 20 minutes during the mid-afternoon clean window to flush indoor CO₂.",
      "Use wet mopping instead of dry brooming, and run a HEPA purifier in bedrooms overnight.",
    ],
    nutritionTip:
      "Prioritize hydration plus antioxidant-rich foods (amla, turmeric, citrus, walnuts) to counter PM2.5-induced oxidative stress.",
    generatedAt: new Date().toISOString(),
  };
}

export async function generateAdvisory(
  req: AdvisoryRequest
): Promise<AdvisoryResponse> {
  const apiKey = resolveApiKey(req.customApiKey);
  if (!apiKey) {
    return buildLocalAdvisory(req);
  }

  const profileMeta =
    HEALTH_PROFILES.find((p) => p.id === req.profile) ?? HEALTH_PROFILES[0];
  const { riskScore, riskLevel } = computeRiskScore(req);
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const prompt = `You are VayuGuard, an expert Indian respiratory & environmental health AI guardian.
Analyze the live air quality data below and generate a personalized, practical protection plan.

CONTEXT:
- City: ${req.aqiReport.city.name}, ${req.aqiReport.city.state}
- Indian CPCB NAQI: ${req.aqiReport.naqi} (${req.aqiReport.category})
- Dominant Pollutant: ${req.aqiReport.dominantPollutant}
- PM2.5: ${req.aqiReport.pollutants.pm25} µg/m³, PM10: ${req.aqiReport.pollutants.pm10} µg/m³, NO2: ${req.aqiReport.pollutants.no2} µg/m³, O3: ${req.aqiReport.pollutants.o3} µg/m³
- Daily cigarette equivalent: ${req.aqiReport.cigaretteEquivalent} cigarettes/day
- Safest 3-hour window in next 24h: ${req.aqiReport.safestWindow.startHour} to ${req.aqiReport.safestWindow.endHour} (avg NAQI ${req.aqiReport.safestWindow.avgNaqi})
- Peak pollution hour: ${req.aqiReport.peakWindow.hourLabel} (NAQI ${req.aqiReport.peakWindow.naqi})
- User Health Profile: ${profileMeta.label} (${profileMeta.description})
- Planned Activity: ${req.activity} for ${req.outdoorHours} hours
- Computed Risk Level: ${riskLevel} (${riskScore}/100)

LANGUAGE REQUIREMENT:
${getLanguageInstruction(req.language)}

Return ONLY valid JSON with these exact string / string[] keys:
{
  "headline": "concise 1-line status headline",
  "summary": "2-sentence personalized risk summary referencing the live numbers",
  "maskRecommendation": "specific mask guidance",
  "safeWindowAdvice": "specific timing recommendation referencing ${req.aqiReport.safestWindow.startHour}-${req.aqiReport.safestWindow.endHour}",
  "actionChecklist": ["3 concise, specific action bullets"],
  "indoorStrategy": ["2 concise indoor air protection bullets"],
  "nutritionTip": "1 concise practical hydration/dietary tip for Indian households"
}`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const rawText = result.text?.trim();
    if (!rawText) {
      return buildLocalAdvisory(req);
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned);

    return {
      engine: "gemini-live",
      modelUsed: modelName,
      riskLevel,
      riskScore,
      headline: String(parsed.headline || ""),
      summary: String(parsed.summary || ""),
      maskRecommendation: String(parsed.maskRecommendation || ""),
      safeWindowAdvice: String(parsed.safeWindowAdvice || ""),
      actionChecklist: Array.isArray(parsed.actionChecklist)
        ? parsed.actionChecklist.map(String).slice(0, 4)
        : [],
      indoorStrategy: Array.isArray(parsed.indoorStrategy)
        ? parsed.indoorStrategy.map(String).slice(0, 3)
        : [],
      nutritionTip: String(parsed.nutritionTip || ""),
      generatedAt: new Date().toISOString(),
    };
  } catch {
    return buildLocalAdvisory(req);
  }
}

export function buildLocalChatReply(req: ChatRequest): ChatResponse {
  const { message, aqiReport, profile, language } = req;
  const q = message.toLowerCase();
  const profileMeta =
    HEALTH_PROFILES.find((p) => p.id === profile) ?? HEALTH_PROFILES[0];
  const { city, naqi, category, pollutants, safestWindow, peakWindow, cigaretteEquivalent } =
    aqiReport;

  let reply = "";

  if (q.includes("walk") || q.includes("run") || q.includes("jog") || q.includes("outside") || q.includes("window") || q.includes("time") || q.includes("kab")) {
    if (language === "hi") {
      reply = `${city.name} में अभी NAQI ${naqi} (${category}) है। आज बाहर टहलने या दौड़ने के लिए सबसे अच्छा समय ${safestWindow.startHour} से ${safestWindow.endHour} है (औसत NAQI ~${safestWindow.avgNaqi})। ${peakWindow.hourLabel} के आसपास (NAQI ${peakWindow.naqi}) बाहर जाने से बचें।`;
    } else if (language === "hinglish") {
      reply = `${city.name} mein abhi NAQI ${naqi} (${category}) hai. Walk ya outdoor kaam ke liye aaj ka safest window ${safestWindow.startHour}–${safestWindow.endHour} hai (avg NAQI ~${safestWindow.avgNaqi}). ${peakWindow.hourLabel} ke aaspaas pollution peak (${peakWindow.naqi}) par hoga — us time bahar heavy activity avoid karein.`;
    } else {
      reply = `In ${city.name}, current NAQI is ${naqi} (${category}). For ${profileMeta.label}, the cleanest 3-hour window today is **${safestWindow.startHour}–${safestWindow.endHour}** (avg NAQI ~${safestWindow.avgNaqi}). Avoid strenuous outdoor activity near **${peakWindow.hourLabel}** when NAQI peaks around ${peakWindow.naqi}.`;
    }
  } else if (q.includes("mask") || q.includes("purifier") || q.includes("cadr") || q.includes("hepa")) {
    if (language === "hinglish") {
      reply = `PM2.5 abhi ${pollutants.pm25} µg/m³ hai. Agar NAQI 150+ hai toh nose-sealed N95/N99 mask zaroori hai (cloth mask fail ho jaata hai). Ek 200 sq ft bedroom ke liye kam se kam 250–300 m³/h CADR wala true-HEPA H13 purifier ideal rehta hai.`;
    } else if (language === "hi") {
      reply = `अभी PM2.5 ${pollutants.pm25} µg/m³ है। सुरक्षा के लिए N95/N99 मास्क चुनें। 200 वर्ग फुट कमरे के लिए कम से कम 250–300 m³/h CADR वाला True-HEPA (H13) एयर प्यूरीफायर प्रभावी रहता है।`;
    } else {
      reply = `With PM2.5 at ${pollutants.pm25} µg/m³ in ${city.name}: use a snug **N95/N99 respirator** whenever NAQI > 150 (or > 100 for sensitive groups). For indoor protection in a standard 200 sq ft Indian bedroom, pick a **True HEPA (H13)** purifier rated at **250–300 m³/h CADR** and keep doors/windows sealed during peak smog.`;
    }
  } else if (q.includes("cig") || q.includes("explain") || q.includes("pm2.5") || q.includes("hindi")) {
    if (language === "hi" || q.includes("hindi")) {
      reply = `${city.name} में हवा की गुणवत्ता (NAQI) ${naqi} (${category}) है। यहाँ हवा में बहुत बारीक धूल के कण (PM2.5 = ${pollutants.pm25} µg/m³) हैं, जो लगभग रोज़ ${cigaretteEquivalent} सिगरेट पीने के बराबर फेफड़ों पर असर डाल सकते हैं। सबसे साफ समय ${safestWindow.startHour}–${safestWindow.endHour} है।`;
    } else {
      reply = `${city.name}'s current PM2.5 is **${pollutants.pm25} µg/m³** (Indian NAQI **${naqi} — ${category}**). At 24h continuous exposure, that equals roughly **${cigaretteEquivalent} cigarettes/day** in fine-particulate burden. Switching to an N95 outdoors and HEPA indoors can slash inhaled dose by over 70%.`;
    }
  } else {
    if (language === "hi") {
      reply = `${city.name} (NAQI ${naqi}, ${category}) और आपकी प्रोफाइल (${profileMeta.label}) के अनुसार: ${safestWindow.startHour}–${safestWindow.endHour} के बीच बाहर निकलना सबसे सुरक्षित है। अधिक सटीक और विस्तृत संवाद के लिए ऊपर Settings में अपनी Gemini API Key जोड़ सकते हैं।`;
    } else if (language === "hinglish") {
      reply = `${city.name} mein abhi NAQI ${naqi} (${category}) aur PM2.5 ${pollutants.pm25} µg/m³ hai. ${profileMeta.shortLabel} profile ke liye aaj ka safest slot ${safestWindow.startHour}–${safestWindow.endHour} hai. Agar aap live Gemini LLM answers chahte hain, toh top bar mein Gemini Key icon se apni key add kar sakte hain!`;
    } else {
      reply = `Here is your live snapshot for **${city.name}** (NAQI **${naqi} · ${category}**, PM2.5 **${pollutants.pm25} µg/m³**, ~${cigaretteEquivalent} cigs/day eq): For **${profileMeta.label}**, prioritize the **${safestWindow.startHour}–${safestWindow.endHour}** window and wear an N95 if commuting through high-traffic corridors. *(Tip: Add a ` + "`GEMINI_API_KEY`" + ` via the top-right Key button for unrestricted live Gemini reasoning!)*`;
    }
  }

  return {
    reply,
    engine: "local-ai-engine",
    modelUsed: "VayuGuard Local Intelligence v1",
  };
}

export async function generateChatReply(req: ChatRequest): Promise<ChatResponse> {
  const apiKey = resolveApiKey(req.customApiKey);
  if (!apiKey) {
    return buildLocalChatReply(req);
  }

  const profileMeta =
    HEALTH_PROFILES.find((p) => p.id === req.profile) ?? HEALTH_PROFILES[0];
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const recentHistory = req.history
    .slice(-6)
    .map((m) => `${m.role === "user" ? "User" : "VayuBot"}: ${m.content}`)
    .join("\n");

  const prompt = `You are VayuBot, the conversational AI respiratory & air quality assistant inside VayuGuard (built for Build with AI 2026 India).
Always ground your answer in the user's LIVE telemetry below. Keep replies crisp, empathetic, practical, and under 130 words.

LIVE TELEMETRY:
- City: ${req.aqiReport.city.name}, ${req.aqiReport.city.state}
- Indian CPCB NAQI: ${req.aqiReport.naqi} (${req.aqiReport.category})
- US AQI: ${req.aqiReport.usAqi}
- Dominant Pollutant: ${req.aqiReport.dominantPollutant}
- PM2.5: ${req.aqiReport.pollutants.pm25} µg/m³, PM10: ${req.aqiReport.pollutants.pm10} µg/m³, NO2: ${req.aqiReport.pollutants.no2} µg/m³, O3: ${req.aqiReport.pollutants.o3} µg/m³
- Cigarette Equivalent: ${req.aqiReport.cigaretteEquivalent} cigarettes/day
- Safest 3h Window: ${req.aqiReport.safestWindow.startHour}–${req.aqiReport.safestWindow.endHour} (avg NAQI ${req.aqiReport.safestWindow.avgNaqi})
- Peak Hour: ${req.aqiReport.peakWindow.hourLabel} (NAQI ${req.aqiReport.peakWindow.naqi})
- User Profile: ${profileMeta.label}

LANGUAGE:
${getLanguageInstruction(req.language)}

RECENT CONVERSATION:
${recentHistory || "(None)"}

User: ${req.message}
VayuBot:`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
    });
    const text = result.text?.trim();
    if (!text) return buildLocalChatReply(req);
    return {
      reply: text,
      engine: "gemini-live",
      modelUsed: modelName,
    };
  } catch {
    return buildLocalChatReply(req);
  }
}
