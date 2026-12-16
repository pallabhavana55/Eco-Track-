import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import {
  db,
  evaluateAchievements,
  getTodayISO,
  recomputeDailySummary,
  recomputeUserStreak,
  type ActivityRecord,
  type UserRecord,
} from './server/db.ts';
import {
  COUNTRY_ELECTRICITY_FACTORS,
  ENERGY_FACTORS,
  FOOD_FACTORS,
  TRANSPORTATION_FACTORS,
  calculateEmissions,
  type ActivityCategory,
} from './server/carbonEngine.ts';
import {
  clearSessionCookie,
  hashPassword,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { generateSustainabilityRecommendations } from './server/aiService.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

function getAllowedOrigins(): string[] {
  const origins: string[] = ['http://localhost:3000', 'http://127.0.0.1:3000'];
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    origins.push(process.env.APP_URL.replace(/\/$/, ''));
  }
  if (process.env.FRONTEND_ORIGIN) {
    for (const o of process.env.FRONTEND_ORIGIN.split(',')) {
      const trimmed = o.trim().replace(/\/$/, '');
      if (trimmed) origins.push(trimmed);
    }
  }
  return origins;
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowed = getAllowedOrigins();
  if (origin && (allowed.includes(origin) || origin.endsWith('.run.app') || origin.endsWith('.vercel.app'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

function sanitizeUser(user: UserRecord) {
  return {
    uid: user.id,
    name: user.name,
    email: user.email,
    country: user.country,
    city: user.city,
    preferredUnits: user.preferredUnits,
    dailyBudget: user.dailyBudget,
    weeklyBudget: user.weeklyBudget,
    monthlyBudget: user.monthlyBudget,
    createdAt: user.createdAt,
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidDateString(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && !Number.isNaN(Date.parse(`${dateStr}T00:00:00Z`));
}

// Health check
app.get('/api/health', (_req, res) => {
  try {
    const check = db.prepare('SELECT 1 AS ok').get() as { ok: number };
    const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
    const hasGemini = Boolean(
      process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const hasCarbonInterface = Boolean(process.env.CARBON_INTERFACE_API_KEY?.trim());
    res.json({
      status: 'healthy',
      database: check.ok === 1 ? 'connected' : 'error',
      aiProvider: hasGroq ? 'groq' : hasGemini ? 'gemini' : 'rule_engine',
      carbonInterfaceConfigured: hasCarbonInterface,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ status: 'unhealthy', error: String(err) });
  }
});

// Emission factors reference
app.get('/api/factors', (_req, res) => {
  res.json({
    transportation: TRANSPORTATION_FACTORS,
    food: FOOD_FACTORS,
    energy: ENERGY_FACTORS,
    countryElectricity: COUNTRY_ELECTRICITY_FACTORS,
  });
});

// Auth: Register
app.post('/api/auth/register', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const country = typeof body.country === 'string' && body.country.trim() ? body.country.trim() : 'United States';
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 80) : '';
    const dailyBudget = Number(body.dailyBudget) > 0 ? Number(body.dailyBudget) : 12.0;
    const weeklyBudget = Number(body.weeklyBudget) > 0 ? Number(body.weeklyBudget) : Number((dailyBudget * 7).toFixed(1));
    const monthlyBudget = Number(body.monthlyBudget) > 0 ? Number(body.monthlyBudget) : Number((dailyBudget * 30).toFixed(1));

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
      return;
    }
    if (!isValidEmail(email) || email.length > 120) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      `INSERT INTO users (id, name, email, passwordHash, country, city, preferredUnits, dailyBudget, weeklyBudget, monthlyBudget, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, 'metric', ?, ?, ?, ?)`
    ).run(id, name, email, passwordHash, country, city, dailyBudget, weeklyBudget, monthlyBudget, now);

    db.prepare(
      `INSERT INTO user_streaks (userId, currentStreak, longestStreak, lastActivityDate) VALUES (?, 0, 0, NULL)`
    ).run(id);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRecord;
    const token = signSessionToken(id);
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to register user.', details: String(err) });
  }
});

// Auth: Login
app.post('/api/auth/login', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRecord | undefined;
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ error: 'Login failed.', details: String(err) });
  }
});

// Auth: Interactive Demo Workspace (creates a clean personal sandbox user with 14 days of realistic sample history)
app.post('/api/auth/demo', async (req, res) => {
  try {
    const id = crypto.randomUUID();
    const shortTag = id.slice(0, 6);
    const email = `demo.${shortTag}@ecotrack.local`;
    const passwordHash = hashPassword(crypto.randomBytes(24).toString('hex'));
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO users (id, name, email, passwordHash, country, city, preferredUnits, dailyBudget, weeklyBudget, monthlyBudget, createdAt)
       VALUES (?, ?, ?, ?, 'United States', 'Portland', 'metric', 12.0, 80.0, 320.0, ?)`
    ).run(id, 'Maya Lin (Demo)', email, passwordHash, now);

    const today = new Date();
    const samples: Array<{
      daysAgo: number;
      category: ActivityCategory;
      activityType: string;
      quantity: number;
      trips?: number;
    }> = [
      { daysAgo: 0, category: 'transportation', activityType: 'metro', quantity: 14, trips: 2 },
      { daysAgo: 0, category: 'food', activityType: 'vegetarian', quantity: 2 },
      { daysAgo: 0, category: 'energy', activityType: 'electricity', quantity: 7.5 },
      { daysAgo: 1, category: 'transportation', activityType: 'bicycle', quantity: 8, trips: 2 },
      { daysAgo: 1, category: 'food', activityType: 'vegan', quantity: 2 },
      { daysAgo: 1, category: 'food', activityType: 'chicken', quantity: 1 },
      { daysAgo: 1, category: 'energy', activityType: 'electricity', quantity: 6.8 },
      { daysAgo: 2, category: 'transportation', activityType: 'car', quantity: 22, trips: 1 },
      { daysAgo: 2, category: 'food', activityType: 'dairy', quantity: 2 },
      { daysAgo: 2, category: 'energy', activityType: 'electricity', quantity: 9.2 },
      { daysAgo: 3, category: 'transportation', activityType: 'bus', quantity: 18, trips: 2 },
      { daysAgo: 3, category: 'food', activityType: 'fish', quantity: 1 },
      { daysAgo: 3, category: 'energy', activityType: 'renewable', quantity: 6.0 },
      { daysAgo: 4, category: 'transportation', activityType: 'walking', quantity: 4, trips: 2 },
      { daysAgo: 4, category: 'food', activityType: 'vegetarian', quantity: 3 },
      { daysAgo: 4, category: 'energy', activityType: 'electricity', quantity: 7.1 },
      { daysAgo: 5, category: 'transportation', activityType: 'electric_vehicle', quantity: 30, trips: 1 },
      { daysAgo: 5, category: 'food', activityType: 'beef', quantity: 1 },
      { daysAgo: 5, category: 'energy', activityType: 'electricity', quantity: 8.4 },
      { daysAgo: 6, category: 'transportation', activityType: 'train', quantity: 45, trips: 1 },
      { daysAgo: 6, category: 'food', activityType: 'vegan', quantity: 2 },
      { daysAgo: 6, category: 'energy', activityType: 'lpg', quantity: 0.6 },
      { daysAgo: 8, category: 'transportation', activityType: 'car', quantity: 26, trips: 1 },
      { daysAgo: 8, category: 'food', activityType: 'chicken', quantity: 2 },
      { daysAgo: 10, category: 'transportation', activityType: 'metro', quantity: 16, trips: 2 },
      { daysAgo: 10, category: 'energy', activityType: 'electricity', quantity: 8.0 },
      { daysAgo: 12, category: 'food', activityType: 'vegetarian', quantity: 2 },
      { daysAgo: 12, category: 'energy', activityType: 'natural_gas', quantity: 1.5 },
    ];

    const insertActivity = db.prepare(
      `INSERT INTO activities (id, userId, category, activityType, label, quantity, normalizedQuantity, trips, unit, emissionFactor, emissions, calculationSource, assumptions, activityDate, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const touchedDates = new Set<string>();
    for (const item of samples) {
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() - item.daysAgo);
      const dateStr = d.toISOString().slice(0, 10);
      touchedDates.add(dateStr);

      const calc = await calculateEmissions({
        category: item.category,
        activityType: item.activityType,
        quantity: item.quantity,
        trips: item.trips ?? 1,
        country: 'United States',
      });

      insertActivity.run(
        crypto.randomUUID(),
        id,
        calc.category,
        calc.activityType,
        calc.label,
        calc.quantity,
        calc.normalizedQuantity,
        calc.trips,
        calc.unit,
        calc.emissionFactor,
        calc.emissions,
        calc.calculationSource,
        calc.assumptions,
        dateStr,
        now
      );
    }

    for (const d of touchedDates) {
      recomputeDailySummary(id, d);
    }
    recomputeUserStreak(id);
    evaluateAchievements(id);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRecord;
    const token = signSessionToken(id);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create demo session.', details: String(err) });
  }
});

// Auth: Logout
app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// Auth: Me
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as UserRecord | undefined;
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: sanitizeUser(user) });
});

// Profile: GET & PUT
app.get('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as UserRecord | undefined;
  if (!user) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  res.json({ profile: sanitizeUser(user) });
});

app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as UserRecord | undefined;
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' && body.name.trim().length >= 2 ? body.name.trim().slice(0, 80) : user.name;
    const country = typeof body.country === 'string' && body.country.trim() ? body.country.trim().slice(0, 60) : user.country;
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 80) : user.city;
    const preferredUnits = body.preferredUnits === 'imperial' ? 'imperial' : body.preferredUnits === 'metric' ? 'metric' : user.preferredUnits;

    const dailyBudget = body.dailyBudget !== undefined ? Number(body.dailyBudget) : user.dailyBudget;
    const weeklyBudget = body.weeklyBudget !== undefined ? Number(body.weeklyBudget) : user.weeklyBudget;
    const monthlyBudget = body.monthlyBudget !== undefined ? Number(body.monthlyBudget) : user.monthlyBudget;

    if (
      !Number.isFinite(dailyBudget) ||
      dailyBudget <= 0 ||
      !Number.isFinite(weeklyBudget) ||
      weeklyBudget <= 0 ||
      !Number.isFinite(monthlyBudget) ||
      monthlyBudget <= 0
    ) {
      res.status(400).json({ error: 'Carbon budgets must be positive numbers.' });
      return;
    }

    db.prepare(
      `UPDATE users SET name = ?, country = ?, city = ?, preferredUnits = ?, dailyBudget = ?, weeklyBudget = ?, monthlyBudget = ? WHERE id = ?`
    ).run(name, country, city, preferredUnits, dailyBudget, weeklyBudget, monthlyBudget, user.id);

    evaluateAchievements(user.id);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRecord;
    res.json({ profile: sanitizeUser(updated) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile.', details: String(err) });
  }
});

// Budget: GET & PUT
app.get('/api/budget', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.prepare('SELECT dailyBudget, weeklyBudget, monthlyBudget FROM users WHERE id = ?').get(req.userId!) as
    | { dailyBudget: number; weeklyBudget: number; monthlyBudget: number }
    | undefined;
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const today = getTodayISO();
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

  const todayRow = db
    .prepare('SELECT COALESCE(totalEmissions, 0) AS total FROM carbon_summaries WHERE userId = ? AND date = ?')
    .get(req.userId!, today) as { total: number } | undefined;
  const weekRow = db
    .prepare('SELECT COALESCE(SUM(totalEmissions), 0) AS total FROM carbon_summaries WHERE userId = ? AND date >= ? AND date <= ?')
    .get(req.userId!, weekAgo, today) as { total: number };
  const monthRow = db
    .prepare('SELECT COALESCE(SUM(totalEmissions), 0) AS total FROM carbon_summaries WHERE userId = ? AND date >= ? AND date <= ?')
    .get(req.userId!, monthAgo, today) as { total: number };

  const todayTotal = Number((todayRow?.total ?? 0).toFixed(2));
  const weeklyTotal = Number((weekRow?.total ?? 0).toFixed(2));
  const monthlyTotal = Number((monthRow?.total ?? 0).toFixed(2));

  res.json({
    dailyBudget: user.dailyBudget,
    weeklyBudget: user.weeklyBudget,
    monthlyBudget: user.monthlyBudget,
    todayTotal,
    weeklyTotal,
    monthlyTotal,
    dailyRemaining: Number((user.dailyBudget - todayTotal).toFixed(2)),
    dailyUtilizationPct: Number(((todayTotal / user.dailyBudget) * 100).toFixed(1)),
    withinDailyBudget: todayTotal <= user.dailyBudget,
    weeklyUtilizationPct: Number(((weeklyTotal / user.weeklyBudget) * 100).toFixed(1)),
    monthlyUtilizationPct: Number(((monthlyTotal / user.monthlyBudget) * 100).toFixed(1)),
  });
});

app.put('/api/budget', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body as Record<string, unknown>;
  const dailyBudget = Number(body.dailyBudget);
  const weeklyBudget = Number(body.weeklyBudget);
  const monthlyBudget = Number(body.monthlyBudget);

  if (
    !Number.isFinite(dailyBudget) ||
    dailyBudget <= 0 ||
    !Number.isFinite(weeklyBudget) ||
    weeklyBudget <= 0 ||
    !Number.isFinite(monthlyBudget) ||
    monthlyBudget <= 0
  ) {
    res.status(400).json({ error: 'All budget targets must be greater than 0.' });
    return;
  }

  db.prepare('UPDATE users SET dailyBudget = ?, weeklyBudget = ?, monthlyBudget = ? WHERE id = ?').run(
    dailyBudget,
    weeklyBudget,
    monthlyBudget,
    req.userId!
  );
  evaluateAchievements(req.userId!);
  res.json({ dailyBudget, weeklyBudget, monthlyBudget });
});

// Preview calculation endpoint
app.post('/api/calculate-emissions', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = db.prepare('SELECT country FROM users WHERE id = ?').get(req.userId!) as { country: string } | undefined;
    const body = req.body as Record<string, unknown>;
    const category = body.category as ActivityCategory;
    const activityType = typeof body.activityType === 'string' ? body.activityType : '';
    const quantity = Number(body.quantity);
    const trips = body.trips !== undefined ? Number(body.trips) : 1;
    const unit = typeof body.unit === 'string' ? body.unit : undefined;

    const result = await calculateEmissions({
      category,
      activityType,
      quantity,
      trips,
      unit,
      country: user?.country || 'United States',
    });
    res.json({ calculation: result });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Calculation failed.' });
  }
});

// Activities: Create
app.post('/api/activities', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = db.prepare('SELECT country FROM users WHERE id = ?').get(req.userId!) as { country: string } | undefined;
    const body = req.body as Record<string, unknown>;
    const category = body.category as ActivityCategory;
    const activityType = typeof body.activityType === 'string' ? body.activityType : '';
    const quantity = Number(body.quantity);
    const trips = body.trips !== undefined ? Number(body.trips) : 1;
    const unit = typeof body.unit === 'string' ? body.unit : undefined;
    const activityDate = typeof body.activityDate === 'string' ? body.activityDate : getTodayISO();

    if (!isValidDateString(activityDate)) {
      res.status(400).json({ error: 'Invalid activityDate. Expected YYYY-MM-DD.' });
      return;
    }

    const calc = await calculateEmissions({
      category,
      activityType,
      quantity,
      trips,
      unit,
      country: user?.country || 'United States',
    });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO activities (id, userId, category, activityType, label, quantity, normalizedQuantity, trips, unit, emissionFactor, emissions, calculationSource, assumptions, activityDate, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.userId!,
      calc.category,
      calc.activityType,
      calc.label,
      calc.quantity,
      calc.normalizedQuantity,
      calc.trips,
      calc.unit,
      calc.emissionFactor,
      calc.emissions,
      calc.calculationSource,
      calc.assumptions,
      activityDate,
      now
    );

    recomputeDailySummary(req.userId!, activityDate);
    const streak = recomputeUserStreak(req.userId!);
    const { newlyUnlocked } = evaluateAchievements(req.userId!);

    const created = db.prepare('SELECT * FROM activities WHERE id = ?').get(id);
    res.status(201).json({
      activity: created,
      streak,
      newlyUnlocked,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create activity.' });
  }
});

// Activities: List with filters
app.get('/api/activities', requireAuth, (req: AuthenticatedRequest, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : '';
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);

  let sql = 'SELECT * FROM activities WHERE userId = ?';
  const params: Array<string | number> = [req.userId!];

  if (category && ['transportation', 'food', 'energy'].includes(category)) {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (startDate && isValidDateString(startDate)) {
    sql += ' AND activityDate >= ?';
    params.push(startDate);
  }
  if (endDate && isValidDateString(endDate)) {
    sql += ' AND activityDate <= ?';
    params.push(endDate);
  }
  if (search) {
    sql += ' AND (LOWER(label) LIKE ? OR LOWER(activityType) LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  sql += ' ORDER BY activityDate DESC, createdAt DESC LIMIT ?';
  params.push(limit);

  const activities = db.prepare(sql).all(...params) as unknown as ActivityRecord[];
  res.json({ activities });
});

// Activities: Get single
app.get('/api/activities/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const activity = db
    .prepare('SELECT * FROM activities WHERE id = ? AND userId = ?')
    .get(req.params.id, req.userId!) as ActivityRecord | undefined;
  if (!activity) {
    res.status(404).json({ error: 'Activity not found.' });
    return;
  }
  res.json({ activity });
});

// Activities: Update
app.put('/api/activities/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const existing = db
      .prepare('SELECT * FROM activities WHERE id = ? AND userId = ?')
      .get(req.params.id, req.userId!) as ActivityRecord | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Activity not found.' });
      return;
    }

    const user = db.prepare('SELECT country FROM users WHERE id = ?').get(req.userId!) as { country: string } | undefined;
    const body = req.body as Record<string, unknown>;
    const category = (body.category as ActivityCategory) || existing.category;
    const activityType = typeof body.activityType === 'string' ? body.activityType : existing.activityType;
    const quantity = body.quantity !== undefined ? Number(body.quantity) : existing.quantity;
    const trips = body.trips !== undefined ? Number(body.trips) : existing.trips;
    const unit = typeof body.unit === 'string' ? body.unit : existing.unit;
    const activityDate = typeof body.activityDate === 'string' ? body.activityDate : existing.activityDate;

    if (!isValidDateString(activityDate)) {
      res.status(400).json({ error: 'Invalid activityDate. Expected YYYY-MM-DD.' });
      return;
    }

    const calc = await calculateEmissions({
      category,
      activityType,
      quantity,
      trips,
      unit,
      country: user?.country || 'United States',
    });

    db.prepare(
      `UPDATE activities SET category = ?, activityType = ?, label = ?, quantity = ?, normalizedQuantity = ?, trips = ?, unit = ?, emissionFactor = ?, emissions = ?, calculationSource = ?, assumptions = ?, activityDate = ?
       WHERE id = ? AND userId = ?`
    ).run(
      calc.category,
      calc.activityType,
      calc.label,
      calc.quantity,
      calc.normalizedQuantity,
      calc.trips,
      calc.unit,
      calc.emissionFactor,
      calc.emissions,
      calc.calculationSource,
      calc.assumptions,
      activityDate,
      existing.id,
      req.userId!
    );

    recomputeDailySummary(req.userId!, existing.activityDate);
    if (activityDate !== existing.activityDate) {
      recomputeDailySummary(req.userId!, activityDate);
    }
    const streak = recomputeUserStreak(req.userId!);
    const { newlyUnlocked } = evaluateAchievements(req.userId!);
    const updated = db.prepare('SELECT * FROM activities WHERE id = ?').get(existing.id);

    res.json({ activity: updated, streak, newlyUnlocked });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update activity.' });
  }
});

// Activities: Delete
app.delete('/api/activities/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const existing = db
    .prepare('SELECT * FROM activities WHERE id = ? AND userId = ?')
    .get(req.params.id, req.userId!) as ActivityRecord | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Activity not found.' });
    return;
  }

  db.prepare('DELETE FROM activities WHERE id = ? AND userId = ?').run(existing.id, req.userId!);
  recomputeDailySummary(req.userId!, existing.activityDate);
  const streak = recomputeUserStreak(req.userId!);
  evaluateAchievements(req.userId!);

  res.json({ deletedId: existing.id, streak });
});

// Dashboard summary
app.get('/api/dashboard/summary', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as UserRecord | undefined;
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const today = getTodayISO();
  const weekStart = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const monthStart = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

  const todayRow = db
    .prepare(
      `SELECT COALESCE(transportationEmissions, 0) AS trans, COALESCE(foodEmissions, 0) AS food, COALESCE(energyEmissions, 0) AS energy, COALESCE(totalEmissions, 0) AS total
       FROM carbon_summaries WHERE userId = ? AND date = ?`
    )
    .get(user.id, today) as { trans: number; food: number; energy: number; total: number } | undefined;

  const weekRow = db
    .prepare(
      `SELECT COALESCE(SUM(transportationEmissions), 0) AS trans, COALESCE(SUM(foodEmissions), 0) AS food, COALESCE(SUM(energyEmissions), 0) AS energy, COALESCE(SUM(totalEmissions), 0) AS total
       FROM carbon_summaries WHERE userId = ? AND date >= ? AND date <= ?`
    )
    .get(user.id, weekStart, today) as { trans: number; food: number; energy: number; total: number };

  const monthRow = db
    .prepare(
      `SELECT COALESCE(SUM(transportationEmissions), 0) AS trans, COALESCE(SUM(foodEmissions), 0) AS food, COALESCE(SUM(energyEmissions), 0) AS energy, COALESCE(SUM(totalEmissions), 0) AS total
       FROM carbon_summaries WHERE userId = ? AND date >= ? AND date <= ?`
    )
    .get(user.id, monthStart, today) as { trans: number; food: number; energy: number; total: number };

  const todayTotal = Number((todayRow?.total ?? 0).toFixed(2));
  const weeklyTotal = Number((weekRow?.total ?? 0).toFixed(2));
  const monthlyTotal = Number((monthRow?.total ?? 0).toFixed(2));

  const streak = db
    .prepare('SELECT currentStreak, longestStreak, lastActivityDate FROM user_streaks WHERE userId = ?')
    .get(user.id) as { currentStreak: number; longestStreak: number; lastActivityDate: string | null } | undefined;

  const recentActivities = db
    .prepare('SELECT * FROM activities WHERE userId = ? ORDER BY activityDate DESC, createdAt DESC LIMIT 6')
    .all(user.id);

  const recommendations = db
    .prepare('SELECT * FROM recommendations WHERE userId = ? ORDER BY generatedAt DESC LIMIT 4')
    .all(user.id);

  const { badges } = evaluateAchievements(user.id);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const baselineDaily = 14.5; // Approximate global personal baseline comparison (~14.5 kg/day)
  const trackedDaysCount = (
    db.prepare('SELECT COUNT(*) AS cnt FROM carbon_summaries WHERE userId = ?').get(user.id) as { cnt: number }
  ).cnt;
  const totalLoggedEmissions = (
    db.prepare('SELECT COALESCE(SUM(totalEmissions), 0) AS total FROM carbon_summaries WHERE userId = ?').get(user.id) as {
      total: number;
    }
  ).total;
  const estimatedCarbonSaved =
    trackedDaysCount > 0 ? Number(Math.max(0, trackedDaysCount * baselineDaily - totalLoggedEmissions).toFixed(2)) : 0;

  res.json({
    user: sanitizeUser(user),
    today: {
      date: today,
      total: todayTotal,
      transportation: Number((todayRow?.trans ?? 0).toFixed(2)),
      food: Number((todayRow?.food ?? 0).toFixed(2)),
      energy: Number((todayRow?.energy ?? 0).toFixed(2)),
      budget: user.dailyBudget,
      remainingBudget: Number((user.dailyBudget - todayTotal).toFixed(2)),
      utilizationPct: Number(((todayTotal / user.dailyBudget) * 100).toFixed(1)),
      withinBudget: todayTotal <= user.dailyBudget,
    },
    weekly: {
      total: weeklyTotal,
      transportation: Number((weekRow?.trans ?? 0).toFixed(2)),
      food: Number((weekRow?.food ?? 0).toFixed(2)),
      energy: Number((weekRow?.energy ?? 0).toFixed(2)),
      budget: user.weeklyBudget,
      utilizationPct: Number(((weeklyTotal / user.weeklyBudget) * 100).toFixed(1)),
    },
    monthly: {
      total: monthlyTotal,
      transportation: Number((monthRow?.trans ?? 0).toFixed(2)),
      food: Number((monthRow?.food ?? 0).toFixed(2)),
      energy: Number((monthRow?.energy ?? 0).toFixed(2)),
      budget: user.monthlyBudget,
      utilizationPct: Number(((monthlyTotal / user.monthlyBudget) * 100).toFixed(1)),
    },
    carbonSavings: {
      estimatedSavedKg: estimatedCarbonSaved,
      trackedDays: trackedDaysCount,
      baselineDailyKg: baselineDaily,
    },
    streak: streak || { currentStreak: 0, longestStreak: 0, lastActivityDate: null },
    unlockedBadgesCount: unlockedCount,
    totalBadgesCount: badges.length,
    badges,
    recentActivities,
    recommendations,
  });
});

// Analytics: Daily
app.get('/api/analytics/daily', requireAuth, (req: AuthenticatedRequest, res) => {
  const days = Math.min(Math.max(Number(req.query.days) || 14, 7), 90);
  const startDate = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
  const rows = db
    .prepare(
      `SELECT date, transportationEmissions, foodEmissions, energyEmissions, totalEmissions
       FROM carbon_summaries WHERE userId = ? AND date >= ? ORDER BY date ASC`
    )
    .all(req.userId!, startDate) as Array<{
    date: string;
    transportationEmissions: number;
    foodEmissions: number;
    energyEmissions: number;
    totalEmissions: number;
  }>;

  const map = new Map(rows.map((r) => [r.date, r]));
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const found = map.get(d);
    series.push({
      date: d,
      label: d.slice(5),
      transportation: found ? Number(found.transportationEmissions.toFixed(2)) : 0,
      food: found ? Number(found.foodEmissions.toFixed(2)) : 0,
      energy: found ? Number(found.energyEmissions.toFixed(2)) : 0,
      total: found ? Number(found.totalEmissions.toFixed(2)) : 0,
    });
  }
  res.json({ days, series });
});

// Analytics: Weekly
app.get('/api/analytics/weekly', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT strftime('%Y-W%W', date) AS weekKey,
        MIN(date) AS startDate,
        COALESCE(SUM(transportationEmissions), 0) AS transportation,
        COALESCE(SUM(foodEmissions), 0) AS food,
        COALESCE(SUM(energyEmissions), 0) AS energy,
        COALESCE(SUM(totalEmissions), 0) AS total
       FROM carbon_summaries
       WHERE userId = ? AND date >= date('now', '-56 days')
       GROUP BY weekKey
       ORDER BY weekKey ASC`
    )
    .all(req.userId!) as Array<{
    weekKey: string;
    startDate: string;
    transportation: number;
    food: number;
    energy: number;
    total: number;
  }>;

  res.json({
    series: rows.map((r) => ({
      week: r.weekKey,
      startDate: r.startDate,
      transportation: Number(r.transportation.toFixed(2)),
      food: Number(r.food.toFixed(2)),
      energy: Number(r.energy.toFixed(2)),
      total: Number(r.total.toFixed(2)),
    })),
  });
});

// Analytics: Monthly
app.get('/api/analytics/monthly', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT strftime('%Y-%m', date) AS monthKey,
        COALESCE(SUM(transportationEmissions), 0) AS transportation,
        COALESCE(SUM(foodEmissions), 0) AS food,
        COALESCE(SUM(energyEmissions), 0) AS energy,
        COALESCE(SUM(totalEmissions), 0) AS total
       FROM carbon_summaries
       WHERE userId = ? AND date >= date('now', '-180 days')
       GROUP BY monthKey
       ORDER BY monthKey ASC`
    )
    .all(req.userId!) as Array<{
    monthKey: string;
    transportation: number;
    food: number;
    energy: number;
    total: number;
  }>;

  res.json({
    series: rows.map((r) => ({
      month: r.monthKey,
      transportation: Number(r.transportation.toFixed(2)),
      food: Number(r.food.toFixed(2)),
      energy: Number(r.energy.toFixed(2)),
      total: Number(r.total.toFixed(2)),
    })),
  });
});

// Analytics: History (90-day heatmap + 7-day comparison)
app.get('/api/analytics/history', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.prepare('SELECT dailyBudget FROM users WHERE id = ?').get(req.userId!) as
    | { dailyBudget: number }
    | undefined;
  const dailyBudget = user?.dailyBudget ?? 12;

  const days = 84; // 12 weeks for clean 7x12 heatmap
  const startDate = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
  const rows = db
    .prepare(
      `SELECT date, transportationEmissions, foodEmissions, energyEmissions, totalEmissions
       FROM carbon_summaries WHERE userId = ? AND date >= ? ORDER BY date ASC`
    )
    .all(req.userId!, startDate) as Array<{
    date: string;
    transportationEmissions: number;
    foodEmissions: number;
    energyEmissions: number;
    totalEmissions: number;
  }>;

  const rowMap = new Map(rows.map((r) => [r.date, r]));
  const heatmap = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const entry = rowMap.get(d);
    const total = entry ? Number(entry.totalEmissions.toFixed(2)) : 0;
    let level = 0;
    if (total > 0) {
      if (total <= dailyBudget * 0.5) level = 1;
      else if (total <= dailyBudget) level = 2;
      else if (total <= dailyBudget * 1.4) level = 3;
      else level = 4;
    }
    heatmap.push({ date: d, total, level });
  }

  const today = getTodayISO();
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const twoWeeksAgo = new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10);
  const prevWeekEnd = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

  const current7 = (
    db
      .prepare('SELECT COALESCE(SUM(totalEmissions), 0) AS total FROM carbon_summaries WHERE userId = ? AND date >= ? AND date <= ?')
      .get(req.userId!, weekAgo, today) as { total: number }
  ).total;

  const previous7 = (
    db
      .prepare('SELECT COALESCE(SUM(totalEmissions), 0) AS total FROM carbon_summaries WHERE userId = ? AND date >= ? AND date <= ?')
      .get(req.userId!, twoWeeksAgo, prevWeekEnd) as { total: number }
  ).total;

  const deltaPct =
    previous7 > 0 ? Number((((current7 - previous7) / previous7) * 100).toFixed(1)) : null;

  res.json({
    heatmap,
    dailyBudget,
    comparison: {
      current7DaysKg: Number(current7.toFixed(2)),
      previous7DaysKg: Number(previous7.toFixed(2)),
      deltaPct,
    },
  });
});

// AI Recommendations: Generate
app.post('/api/recommendations/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as UserRecord | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const today = getTodayISO();
    const weekStart = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
    const monthStart = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

    const todayTotal = (
      db
        .prepare('SELECT COALESCE(totalEmissions, 0) AS total FROM carbon_summaries WHERE userId = ? AND date = ?')
        .get(user.id, today) as { total: number } | undefined
    )?.total ?? 0;

    const weeklyTotal = (
      db
        .prepare('SELECT COALESCE(SUM(totalEmissions), 0) AS total FROM carbon_summaries WHERE userId = ? AND date >= ? AND date <= ?')
        .get(user.id, weekStart, today) as { total: number }
    ).total;

    const monthCat = db
      .prepare(
        `SELECT COALESCE(SUM(transportationEmissions), 0) AS trans, COALESCE(SUM(foodEmissions), 0) AS food, COALESCE(SUM(energyEmissions), 0) AS energy, COALESCE(SUM(totalEmissions), 0) AS total
         FROM carbon_summaries WHERE userId = ? AND date >= ? AND date <= ?`
      )
      .get(user.id, monthStart, today) as { trans: number; food: number; energy: number; total: number };

    const topActivities = db
      .prepare(
        `SELECT category, label, emissions, quantity, unit FROM activities
         WHERE userId = ? AND activityDate >= ? ORDER BY emissions DESC LIMIT 5`
      )
      .all(user.id, monthStart) as Array<{
      category: string;
      label: string;
      emissions: number;
      quantity: number;
      unit: string;
    }>;

    const streak = db
      .prepare('SELECT currentStreak FROM user_streaks WHERE userId = ?')
      .get(user.id) as { currentStreak: number } | undefined;

    const result = await generateSustainabilityRecommendations({
      userName: user.name,
      country: user.country,
      dailyBudget: user.dailyBudget,
      weeklyBudget: user.weeklyBudget,
      monthlyBudget: user.monthlyBudget,
      todayTotal,
      weeklyTotal,
      monthlyTotal: monthCat.total,
      byCategory: {
        transportation: monthCat.trans,
        food: monthCat.food,
        energy: monthCat.energy,
      },
      topActivities,
      currentStreak: streak?.currentStreak ?? 0,
    });

    const now = new Date().toISOString();
    db.prepare('DELETE FROM recommendations WHERE userId = ?').run(user.id);
    const insertRec = db.prepare(
      `INSERT INTO recommendations (id, userId, title, recommendationText, category, impactEstimate, provider, generatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const saved = result.recommendations.map((rec) => {
      const id = crypto.randomUUID();
      insertRec.run(
        id,
        user.id,
        rec.title,
        rec.recommendationText,
        rec.category,
        rec.impactEstimate,
        result.provider,
        now
      );
      return {
        id,
        userId: user.id,
        title: rec.title,
        recommendationText: rec.recommendationText,
        category: rec.category,
        impactEstimate: rec.impactEstimate,
        provider: result.provider,
        generatedAt: now,
      };
    });

    res.json({ recommendations: saved, provider: result.provider });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate recommendations.', details: String(err) });
  }
});

// AI Recommendations: List
app.get('/api/recommendations', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM recommendations WHERE userId = ? ORDER BY generatedAt DESC LIMIT 12')
    .all(req.userId!);
  res.json({ recommendations: rows });
});

// Achievements
app.get('/api/achievements', requireAuth, (req: AuthenticatedRequest, res) => {
  const streak = recomputeUserStreak(req.userId!);
  const { badges, newlyUnlocked } = evaluateAchievements(req.userId!);
  res.json({ badges, newlyUnlocked, streak });
});

app.post('/api/achievements/evaluate', requireAuth, (req: AuthenticatedRequest, res) => {
  const streak = recomputeUserStreak(req.userId!);
  const { badges, newlyUnlocked } = evaluateAchievements(req.userId!);
  res.json({ badges, newlyUnlocked, streak });
});

// Mount Vite in dev or serve built dist/ in production
async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const distDir = path.resolve(process.cwd(), 'dist');

  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoTrack server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
