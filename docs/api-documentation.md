# EcoTrack REST API Documentation

All protected endpoints require a verified session (`Authorization: Bearer <token>` or `HttpOnly` session cookie).

## Health & Reference
- `GET /api/health` — Returns database connectivity and configured AI / Carbon Interface status.
- `GET /api/factors` — Returns transportation, food, energy, and country electricity emission factors.

## Authentication & Profile
- `POST /api/auth/register` — Register a new user account.
- `POST /api/auth/login` — Authenticate an existing user.
- `POST /api/auth/demo` — Provision an isolated 14-day demo workspace.
- `POST /api/auth/logout` — Clear active session cookie.
- `GET /api/auth/me` — Retrieve authenticated user profile.
- `GET /api/profile` — Fetch profile settings.
- `PUT /api/profile` — Update name, region, units, and carbon budgets.

## Activities & Calculations
- `POST /api/calculate-emissions` — Preview emission calculation without saving.
- `POST /api/activities` — Log activity, recalculate daily summary, streak, and badges.
- `GET /api/activities` — List activities with optional `category`, `startDate`, `endDate`, `search`, `limit`.
- `GET /api/activities/:id` — Retrieve single activity owned by user.
- `PUT /api/activities/:id` — Update activity and recompute summaries.
- `DELETE /api/activities/:id` — Delete activity and recompute summaries.

## Dashboard, Budgets & Analytics
- `GET /api/dashboard/summary` — Unified dashboard metrics, budget utilization, streak, badges, and recommendations.
- `GET /api/budget` / `PUT /api/budget` — Retrieve or update daily/weekly/monthly budgets.
- `GET /api/analytics/daily?days=14` — Daily stacked category series.
- `GET /api/analytics/weekly` — Weekly aggregated totals.
- `GET /api/analytics/monthly` — Monthly aggregated totals.
- `GET /api/analytics/history` — 84-day heatmap matrix and 7-day period comparison.

## AI Recommendations & Achievements
- `POST /api/recommendations/generate` — Generate 4 personalized sustainability insights.
- `GET /api/recommendations` — Retrieve stored recommendations.
- `GET /api/achievements` / `POST /api/achievements/evaluate` — Evaluate and list all 8 badges + streak.
