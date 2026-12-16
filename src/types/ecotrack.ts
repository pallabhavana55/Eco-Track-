export type ActivityCategory = 'transportation' | 'food' | 'energy';

export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'track'
  | 'track-transportation'
  | 'track-food'
  | 'track-energy'
  | 'analytics'
  | 'recommendations'
  | 'achievements'
  | 'settings';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  country: string;
  city: string;
  preferredUnits: 'metric' | 'imperial';
  dailyBudget: number;
  weeklyBudget: number;
  monthlyBudget: number;
  createdAt: string;
}

export interface Activity {
  id: string;
  userId: string;
  category: ActivityCategory;
  activityType: string;
  label: string;
  quantity: number;
  normalizedQuantity: number;
  trips: number;
  unit: string;
  emissionFactor: number;
  emissions: number;
  calculationSource: 'externally_verified' | 'locally_estimated';
  assumptions: string;
  activityDate: string;
  createdAt: string;
}

export interface AchievementBadge {
  badgeType: string;
  title: string;
  description: string;
  criteria: string;
  unlocked: boolean;
  earnedAt: string | null;
}

export interface Recommendation {
  id: string;
  userId: string;
  title: string;
  recommendationText: string;
  category: 'transportation' | 'food' | 'energy' | 'general';
  impactEstimate: string;
  provider: 'groq' | 'gemini' | 'rule_engine';
  generatedAt: string;
}

export interface StreakInfo {
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null;
}

export interface DashboardSummary {
  user: UserProfile;
  today: {
    date: string;
    total: number;
    transportation: number;
    food: number;
    energy: number;
    budget: number;
    remainingBudget: number;
    utilizationPct: number;
    withinBudget: boolean;
  };
  weekly: {
    total: number;
    transportation: number;
    food: number;
    energy: number;
    budget: number;
    utilizationPct: number;
  };
  monthly: {
    total: number;
    transportation: number;
    food: number;
    energy: number;
    budget: number;
    utilizationPct: number;
  };
  carbonSavings: {
    estimatedSavedKg: number;
    trackedDays: number;
    baselineDailyKg: number;
  };
  streak: StreakInfo;
  unlockedBadgesCount: number;
  totalBadgesCount: number;
  badges: AchievementBadge[];
  recentActivities: Activity[];
  recommendations: Recommendation[];
}

export interface DailyPoint {
  date: string;
  label: string;
  transportation: number;
  food: number;
  energy: number;
  total: number;
}

export interface WeeklyPoint {
  week: string;
  startDate: string;
  transportation: number;
  food: number;
  energy: number;
  total: number;
}

export interface MonthlyPoint {
  month: string;
  transportation: number;
  food: number;
  energy: number;
  total: number;
}

export interface HistoryAnalytics {
  heatmap: Array<{ date: string; total: number; level: number }>;
  dailyBudget: number;
  comparison: {
    current7DaysKg: number;
    previous7DaysKg: number;
    deltaPct: number | null;
  };
}

export interface FactorMetadata {
  factor: number;
  unit: string;
  label: string;
  assumption: string;
}

export interface FactorsResponse {
  transportation: Record<string, FactorMetadata>;
  food: Record<string, FactorMetadata>;
  energy: Record<string, FactorMetadata>;
  countryElectricity: Record<string, { factor: number; label: string }>;
}
