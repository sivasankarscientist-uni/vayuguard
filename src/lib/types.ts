export type LanguageCode = "en" | "hi" | "hinglish";

export type HealthProfileId =
  | "general"
  | "asthma"
  | "elderly"
  | "child"
  | "runner"
  | "pregnant";

export type AqiCategory =
  | "Good"
  | "Satisfactory"
  | "Moderate"
  | "Poor"
  | "Very Poor"
  | "Severe";

export interface CityOption {
  id: string;
  name: string;
  state: string;
  lat: number;
  lon: number;
  regionTag: string;
}

export interface PollutantBreakdown {
  pm25: number; // µg/m³
  pm10: number; // µg/m³
  no2: number;  // µg/m³
  so2: number;  // µg/m³
  o3: number;   // µg/m³
  co: number;   // mg/m³
}

export interface SubIndexItem {
  key: keyof PollutantBreakdown;
  label: string;
  value: number;
  unit: string;
  subIndex: number;
  safeLimit: number;
}

export interface HourlyAqiPoint {
  time: string;      // ISO timestamp
  hourLabel: string; // e.g., "14:00"
  pm25: number;
  pm10: number;
  naqi: number;
  usAqi: number;
}

export interface SafeWindow {
  startHour: string;
  endHour: string;
  avgNaqi: number;
  minNaqi: number;
  reason: string;
}

export interface AqiReport {
  city: CityOption;
  fetchedAt: string;
  source: "open-meteo-live" | "offline-baseline";
  naqi: number;
  usAqi: number;
  category: AqiCategory;
  dominantPollutant: string;
  cigaretteEquivalent: number;
  pollutants: PollutantBreakdown;
  subIndices: SubIndexItem[];
  hourly: HourlyAqiPoint[];
  safestWindow: SafeWindow;
  peakWindow: {
    hourLabel: string;
    naqi: number;
  };
}

export interface AdvisoryRequest {
  aqiReport: AqiReport;
  profile: HealthProfileId;
  activity: string;
  outdoorHours: number;
  language: LanguageCode;
  customApiKey?: string;
}

export interface AdvisoryResponse {
  engine: "gemini-live" | "local-ai-engine";
  modelUsed: string;
  riskLevel: "Low" | "Moderate" | "High" | "Critical";
  riskScore: number; // 0-100
  headline: string;
  summary: string;
  maskRecommendation: string;
  safeWindowAdvice: string;
  actionChecklist: string[];
  indoorStrategy: string[];
  nutritionTip: string;
  generatedAt: string;
}

export interface ChatRequest {
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  aqiReport: AqiReport;
  profile: HealthProfileId;
  language: LanguageCode;
  customApiKey?: string;
}

export interface ChatResponse {
  reply: string;
  engine: "gemini-live" | "local-ai-engine";
  modelUsed: string;
}
