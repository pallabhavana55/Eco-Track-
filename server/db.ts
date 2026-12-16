import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'ecotrack.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'United States',
    city TEXT NOT NULL DEFAULT '',
    preferredUnits TEXT NOT NULL DEFAULT 'metric',
    dailyBudget REAL NOT NULL DEFAULT 12.0,
    weeklyBudget REAL NOT NULL DEFAULT 80.0,
    monthlyBudget REAL NOT NULL DEFAULT 320.0,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activities (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    category TEXT NOT NULL,
    activityType TEXT NOT NULL,
    label TEXT NOT NULL,
    quantity REAL NOT NULL,
    normalizedQuantity REAL NOT NULL,
    trips INTEGER NOT NULL DEFAULT 1,
    unit TEXT NOT NULL,
    emissionFactor REAL NOT NULL,
    emissions REAL NOT NULL,
    calculationSource TEXT NOT NULL DEFAULT 'locally_estimated',
    assumptions TEXT NOT NULL DEFAULT '',
    activityDate TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_activities_user_date ON activities(userId, activityDate);

  CREATE TABLE IF NOT EXISTS carbon_summaries (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    date TEXT NOT NULL,
    transportationEmissions REAL NOT NULL DEFAULT 0,
    foodEmissions REAL NOT NULL DEFAULT 0,
    energyEmissions REAL NOT NULL DEFAULT 0,
    totalEmissions REAL NOT NULL DEFAULT 0,
    updatedAt TEXT NOT NULL,
    UNIQUE(userId, date),
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS recommendations (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    title TEXT NOT NULL,
    recommendationText TEXT NOT NULL,
    category TEXT NOT NULL,
    impactEstimate TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'rule_engine',
    generatedAt TEXT NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS achievements (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    badgeType TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    earnedAt TEXT NOT NULL,
    UNIQUE(userId, badgeType),
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_streaks (
    userId TEXT PRIMARY KEY,
    currentStreak INTEGER NOT NULL DEFAULT 0,
    longestStreak INTEGER NOT NULL DEFAULT 0,
    lastActivityDate TEXT,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  country: string;
  city: string;
  preferredUnits: string;
  dailyBudget: number;
  weeklyBudget: number;
  monthlyBudget: number;
  createdAt: string;
}

export interface ActivityRecord {
  id: string;
  userId: string;
  category: 'transportation' | 'food' | 'energy';
  activityType: string;
  label: string;
  quantity: number;
  normalizedQuantity: number;
  trips: number;
  unit: string;
  emissionFactor: number;
  emissions: number;
  calculationSource: string;
  assumptions: string;
  activityDate: string;
  createdAt: string;
}

export interface BadgeDefinition {
  badgeType: string;
  title: string;
  description: string;
  criteria: string;
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    badgeType: 'first_step',
    title: 'First Step',
    description: 'Recorded your very first lifestyle carbon activity.',
    criteria: 'Log at least 1 activity in any category.',
  },
  {
    badgeType: 'green_beginner',
    title: 'Green Beginner',
    description: 'Completed a full day of multi-category carbon tracking.',
    criteria: 'Log at least 2 distinct categories on any single day.',
  },
  {
    badgeType: 'budget_champion',
    title: 'Budget Champion',
    description: 'Finished a tracked day strictly within your daily carbon budget.',
    criteria: 'Have at least 1 tracked day with total emissions at or below your daily budget.',
  },
  {
    badgeType: 'eco_warrior',
    title: 'Eco Warrior',
    description: 'Maintained a 7-day consecutive sustainability tracking streak.',
    criteria: 'Reach a 7-day tracking streak.',
  },
  {
    badgeType: 'sustainable_star',
    title: 'Sustainable Star',
    description: 'Maintained a 30-day consecutive tracking streak.',
    criteria: 'Reach a 30-day tracking streak.',
  },
  {
    badgeType: 'transport_hero',
    title: 'Transport Hero',
    description: 'Chose low-emission mobility (walking, cycling, metro, train, or EV).',
    criteria: 'Log at least 3 low-emission transport trips.',
  },
  {
    badgeType: 'energy_saver',
    title: 'Energy Saver',
    description: 'Logged renewable energy usage or kept daily energy under 3 kg CO₂e.',
    criteria: 'Log renewable energy or achieve a tracked day with energy <= 3 kg CO₂e.',
  },
  {
    badgeType: 'green_champion',
    title: 'Green Champion',
    description: 'Demonstrated sustained climate progress across 10+ logged activities.',
    criteria: 'Log 10+ activities with at least 3 days within daily budget.',
  },
];

export function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function recomputeDailySummary(userId: string, date: string): void {
  const row = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN category = 'transportation' THEN emissions ELSE 0 END), 0) AS trans,
        COALESCE(SUM(CASE WHEN category = 'food' THEN emissions ELSE 0 END), 0) AS food,
        COALESCE(SUM(CASE WHEN category = 'energy' THEN emissions ELSE 0 END), 0) AS energy,
        COALESCE(SUM(emissions), 0) AS total,
        COUNT(*) AS cnt
      FROM activities
      WHERE userId = ? AND activityDate = ?`
    )
    .get(userId, date) as {
    trans: number;
    food: number;
    energy: number;
    total: number;
    cnt: number;
  };

  if (!row || row.cnt === 0) {
    db.prepare('DELETE FROM carbon_summaries WHERE userId = ? AND date = ?').run(userId, date);
    return;
  }

  const now = new Date().toISOString();
  const id = `${userId}_${date}`;
  db.prepare(
    `INSERT INTO carbon_summaries (id, userId, date, transportationEmissions, foodEmissions, energyEmissions, totalEmissions, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(userId, date) DO UPDATE SET
       transportationEmissions = excluded.transportationEmissions,
       foodEmissions = excluded.foodEmissions,
       energyEmissions = excluded.energyEmissions,
       totalEmissions = excluded.totalEmissions,
       updatedAt = excluded.updatedAt`
  ).run(
    id,
    userId,
    date,
    Number(row.trans.toFixed(3)),
    Number(row.food.toFixed(3)),
    Number(row.energy.toFixed(3)),
    Number(row.total.toFixed(3)),
    now
  );
}

function diffDays(dateA: string, dateB: string): number {
  const msA = Date.parse(`${dateA}T00:00:00Z`);
  const msB = Date.parse(`${dateB}T00:00:00Z`);
  return Math.round((msB - msA) / 86400000);
}

export function recomputeUserStreak(userId: string): {
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null;
} {
  const rows = db
    .prepare('SELECT DISTINCT activityDate FROM activities WHERE userId = ? ORDER BY activityDate ASC')
    .all(userId) as { activityDate: string }[];

  if (rows.length === 0) {
    db.prepare(
      `INSERT INTO user_streaks (userId, currentStreak, longestStreak, lastActivityDate)
       VALUES (?, 0, 0, NULL)
       ON CONFLICT(userId) DO UPDATE SET currentStreak = 0, longestStreak = 0, lastActivityDate = NULL`
    ).run(userId);
    return { currentStreak: 0, longestStreak: 0, lastActivityDate: null };
  }

  let longest = 1;
  let running = 1;
  for (let i = 1; i < rows.length; i++) {
    const gap = diffDays(rows[i - 1].activityDate, rows[i].activityDate);
    if (gap === 1) {
      running += 1;
      if (running > longest) longest = running;
    } else if (gap > 1) {
      running = 1;
    }
  }

  const lastDate = rows[rows.length - 1].activityDate;
  const today = getTodayISO();
  const gapFromToday = diffDays(lastDate, today);
  const currentStreak = gapFromToday <= 1 && gapFromToday >= -1 ? running : 0;

  db.prepare(
    `INSERT INTO user_streaks (userId, currentStreak, longestStreak, lastActivityDate)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(userId) DO UPDATE SET
       currentStreak = excluded.currentStreak,
       longestStreak = MAX(user_streaks.longestStreak, excluded.longestStreak),
       lastActivityDate = excluded.lastActivityDate`
  ).run(userId, currentStreak, longest, lastDate);

  const saved = db
    .prepare('SELECT currentStreak, longestStreak, lastActivityDate FROM user_streaks WHERE userId = ?')
    .get(userId) as {
    currentStreak: number;
    longestStreak: number;
    lastActivityDate: string | null;
  };

  return saved;
}

export function evaluateAchievements(userId: string): {
  newlyUnlocked: string[];
  badges: Array<BadgeDefinition & { unlocked: boolean; earnedAt: string | null }>;
} {
  const user = db.prepare('SELECT dailyBudget FROM users WHERE id = ?').get(userId) as
    | { dailyBudget: number }
    | undefined;
  if (!user) {
    return { newlyUnlocked: [], badges: [] };
  }

  const totalActivities = (
    db.prepare('SELECT COUNT(*) AS cnt FROM activities WHERE userId = ?').get(userId) as { cnt: number }
  ).cnt;

  const multiCatDays = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM (
          SELECT activityDate FROM activities WHERE userId = ? GROUP BY activityDate HAVING COUNT(DISTINCT category) >= 2
        )`
      )
      .get(userId) as { cnt: number }
  ).cnt;

  const withinBudgetDays = (
    db
      .prepare('SELECT COUNT(*) AS cnt FROM carbon_summaries WHERE userId = ? AND totalEmissions <= ?')
      .get(userId, user.dailyBudget) as { cnt: number }
  ).cnt;

  const lowTransportCount = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM activities
         WHERE userId = ? AND category = 'transportation'
         AND activityType IN ('walking', 'bicycle', 'metro', 'train', 'electric_vehicle')`
      )
      .get(userId) as { cnt: number }
  ).cnt;

  const renewableOrLowEnergy = (
    db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM activities WHERE userId = ? AND category = 'energy' AND activityType = 'renewable') +
          (SELECT COUNT(*) FROM carbon_summaries WHERE userId = ? AND energyEmissions > 0 AND energyEmissions <= 3.0) AS cnt`
      )
      .get(userId, userId) as { cnt: number }
  ).cnt;

  const streak = recomputeUserStreak(userId);

  const conditions: Record<string, boolean> = {
    first_step: totalActivities >= 1,
    green_beginner: multiCatDays >= 1,
    budget_champion: withinBudgetDays >= 1,
    eco_warrior: streak.longestStreak >= 7,
    sustainable_star: streak.longestStreak >= 30,
    transport_hero: lowTransportCount >= 3,
    energy_saver: renewableOrLowEnergy >= 1,
    green_champion: totalActivities >= 10 && withinBudgetDays >= 3,
  };

  const existingRows = db
    .prepare('SELECT badgeType, earnedAt FROM achievements WHERE userId = ?')
    .all(userId) as { badgeType: string; earnedAt: string }[];
  const existingMap = new Map(existingRows.map((r) => [r.badgeType, r.earnedAt]));

  const newlyUnlocked: string[] = [];
  const now = new Date().toISOString();

  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO achievements (id, userId, badgeType, title, description, earnedAt)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  for (const def of BADGE_CATALOG) {
    if (conditions[def.badgeType] && !existingMap.has(def.badgeType)) {
      const id = `${userId}_${def.badgeType}`;
      insertStmt.run(id, userId, def.badgeType, def.title, def.description, now);
      existingMap.set(def.badgeType, now);
      newlyUnlocked.push(def.badgeType);
    }
  }

  const badges = BADGE_CATALOG.map((def) => ({
    ...def,
    unlocked: existingMap.has(def.badgeType),
    earnedAt: existingMap.get(def.badgeType) || null,
  }));

  return { newlyUnlocked, badges };
}
