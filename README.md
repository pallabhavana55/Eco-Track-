# EcoTrack: AI-Powered Personal Carbon Footprint Monitoring and Sustainability Recommendation System

EcoTrack helps individuals measure, understand, and reduce their personal carbon footprint across **Transportation**, **Food Consumption**, and **Household Energy Usage** with transparent `kg CO₂e` calculations, personalized carbon budgets, interactive Recharts visualizations, habit streaks, achievement badges, and AI-generated recommendations.

## Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, TypeScript, Recharts, Lucide React
- **Backend**: Express.js (`server.ts`) running on Node.js 22
- **Database & Auth**: Persistent SQLite (`node:sqlite`), `scrypt` password hashing, HMAC-SHA256 Bearer + `HttpOnly` sessions
- **AI Integration**: Groq LLM API (`GROQ_API_KEY`), Gemini Interactions API (`GEMINI_API_KEY`), and rule-based sustainability fallback
- **Carbon Estimation**: Documented local emission-factor engine + optional Carbon Interface API (`CARBON_INTERFACE_API_KEY`)

## Folder Structure

- `server.ts` — Express REST API server & Vite middleware / production static server
- `server/carbonEngine.ts` — Documented emission factor calculation engine & Carbon Interface integration
- `server/db.ts` — SQLite schema, summary aggregation, streak tracking, and 8-badge evaluator
- `server/auth.ts` — Password hashing and session token verification middleware
- `server/aiService.ts` — Groq, Gemini, and rule-based sustainability advisor
- `src/` — React SPA pages (`LandingPage`, `AuthPage`, `DashboardPage`, `TrackActivitiesPage`, `AnalyticsPage`, `RecommendationsPage`, `AchievementsPage`, `SettingsPage`)
- `docs/` — Architecture, database design, and API documentation
- `tests/` — Automated backend calculation and API tests

## Environment Variables (`.env.example`)

- `GROQ_API_KEY` — Optional Groq API key from https://console.groq.com/keys
- `GEMINI_API_KEY` — Gemini API key (automatically injected in AI Studio)
- `CARBON_INTERFACE_API_KEY` — Optional Carbon Interface API key from https://www.carboninterface.com/
- `APP_URL` — Public application URL
- `FRONTEND_ORIGIN` — Optional extra allowed CORS origin
- `PORT` — Server port (default `3000`)

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Running Tests & Build Verification

```bash
npm run lint
npm run build
npx tsx --test tests/ecotrack.test.ts
```

## Live Hosting & Deployment Notes

In Google AI Studio Build, the full-stack Express + Vite application is served directly on port `3000` and published to Cloud Run (`npm run build && npm start`).
If deploying separately in the future:
- **Frontend**: Set `VITE_API_BASE_URL` to your backend URL and run `npm run build`.
- **Backend**: Configure `GROQ_API_KEY`, `CARBON_INTERFACE_API_KEY`, `FRONTEND_ORIGIN`, and run `npm start`.
