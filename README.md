# VayuGuard — AI Air Quality & Respiratory Health Guardian

> Built for **Build with AI 2026** — turning raw Indian pollution numbers into hyper-personalized, multilingual respiratory protection plans.

## The Problem
Every winter and peak-traffic day across Indian cities (Delhi NCR, Gurugram, Noida, Mumbai, Kolkata, Patna, Lucknow, and beyond), millions check an AQI number—like **NAQI 312**—without knowing:
- **When** is the safest 3-hour window today to walk, commute, or send children to school?
- **How** does today's pollutant mix (`PM2.5`, `PM10`, `NO2`, `O3`) affect *their* specific vulnerability (Asthma, Senior 60+, Child, Athlete, Expecting Mother)?
- **How much** does wearing an N95 mask or running a HEPA purifier actually reduce their inhaled lung dose?

## Key Features
- **Live Indian CPCB NAQI Engine (`/api/aqi`, `/api/cities`)**:
  - Fetches real-time and 24-hour hourly air quality telemetry from the Open-Meteo Air Quality & Geocoding APIs for any Indian city (plus 12 curated quick-pick cities).
  - Computes official **CPCB National Air Quality Index (NAQI)** sub-indices across `PM2.5`, `PM10`, `NO2`, `O3`, `SO2`, and `CO`, identifies the dominant pollutant, compares against **US EPA AQI**, and calculates a 24h **cigarette-equivalent exposure**.
  - Automatic **Offline Baseline Fallback** so live demos never crash even without internet access.
- **24-Hour Trajectory & Safest Window Optimizer**:
  - Interactive SVG chart pinpointing the **cleanest 3-hour outdoor window** and **peak smog hour** in the next 24 hours.
- **VayuPulse Personalized AI Health Guardian (`/api/advisory`)**:
  - Powered by **Google Gemini (`@google/genai`)** with a deterministic **Smart Local AI Engine** fallback when no API key is configured.
  - Adapts mask guidance, outdoor timing, indoor ventilation strategy, and Indian household nutrition tips across **6 health profiles** and **3 languages (`English`, `हिन्दी`, `Hinglish`)**.
- **What-If Lung Dose Simulator**:
  - Real-time exposure calculator modeling outdoor hours, mask filtration (`None`, `Surgical/Cloth`, `N95`, `N99`), and indoor True-HEPA filtration.
- **VayuBot AI Copilot (`/api/chat`)**:
  - Context-aware conversational assistant grounded in the selected city's live telemetry and your active health profile.

## Tech Stack
- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS v4 + Lucide Icons
- **AI**: Google GenAI SDK (`@google/genai`, `gemini-2.5-flash`) + Smart Local AI Engine fallback
- **Telemetry**: Open-Meteo Air Quality & Geocoding APIs (no API key required)

## Quick Start
```bash
npm install
cp .env.example .env.local   # Optional: add GEMINI_API_KEY for live Gemini generation
npm run dev
```
Open `http://localhost:3000`. You can also add a Gemini API key directly in the UI via the **Add Gemini Key** button for your current session.

## Verification & Automated Tests
```bash
npx tsc --noEmit
npm test
npm run build
```
- **Unit & API Route Tests (`src/__tests__/`)**: Powered by Vitest covering CPCB NAQI sub-index breakpoints, 3-hour safest window detection, mask/HEPA lung-dose simulations, multilingual AI fallback (`en`, `hi`, `hinglish`), and Next.js API route handlers (`/api/aqi`, `/api/cities`, `/api/advisory`, `/api/chat`).
- **CI Workflow**: Configured in `.github/workflows/ci.yml` to run type-checking, tests, and production builds automatically.
