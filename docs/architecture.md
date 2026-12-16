# EcoTrack System Architecture

## Overview

EcoTrack is a full-stack personal carbon footprint monitoring and sustainability recommendation platform built with a React + Vite + Tailwind CSS frontend, an Express.js TypeScript REST API backend, persistent SQLite storage (`node:sqlite`), and multi-provider AI + Carbon Interface API integration.

## High-Level Architecture Diagram

```
+-------------------------------------------------------------------+
|                        Browser / Client SPA                       |
|   React 19 · Vite · Tailwind CSS · Recharts · Lucide Icons        |
|   Pages: Landing, Auth, Dashboard, Trackers, Analytics, AI,       |
|          Achievements, Settings                                   |
+---------------------------------+---------------------------------+
                                  |
                                  | HTTPS REST JSON (/api/*)
                                  | Authorization: Bearer + HttpOnly Cookie
                                  v
+-------------------------------------------------------------------+
|                     Express.js Backend (server.ts)                |
|  - Auth & Session Middleware (scrypt + HMAC-SHA256)               |
|  - Carbon Emission Engine (server/carbonEngine.ts)                |
|  - Streak & Achievement Evaluator (server/db.ts)                  |
|  - AI Recommendation Service (server/aiService.ts)                |
+--------+-------------------------+-----------------------+--------+
         |                         |                       |
         v                         v                       v
+-----------------+    +-----------------------+   +----------------+
| SQLite Database |    | Groq LLM / Gemini API |   | Carbon         |
| data/           |    | + Rule-Engine         |   | Interface API  |
| ecotrack.sqlite |    |   Fallback            |   | (Optional      |
|                 |    |                       |   |  Verification) |
+-----------------+    +-----------------------+   +----------------+
```

## Application Workflow

1. **Authentication**: Users register with regional settings (country & daily carbon budget) or launch a 14-day interactive demo workspace. Passwords are salted and hashed with `scrypt`, and sessions are verified on every protected `/api/*` route.
2. **Activity Logging & Emission Calculation**:
   - Users log Transportation, Food, or Household Energy entries.
   - `server/carbonEngine.ts` computes approximate `kg CO₂e` using documented emission factors (and Carbon Interface API for electricity when configured).
   - `carbon_summaries`, `user_streaks`, and `achievements` are recalculated atomically on every create, update, or delete.
3. **AI Recommendations**:
   - `POST /api/recommendations/generate` aggregates the user's real 30-day category totals, top activities, and budget utilization.
   - Calls Groq (`llama-3.3-70b-versatile`) if `GROQ_API_KEY` is present, falls back to Gemini (`gemini-4-hydrogen`) if `GEMINI_API_KEY` is present, and guarantees deterministic rule-based insights if external AI APIs are offline.
