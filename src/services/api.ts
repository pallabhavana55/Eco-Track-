import type {
  Activity,
  ActivityCategory,
  AchievementBadge,
  DashboardSummary,
  DailyPoint,
  FactorsResponse,
  HistoryAnalytics,
  MonthlyPoint,
  Recommendation,
  StreakInfo,
  UserProfile,
  WeeklyPoint,
} from '../types/ecotrack';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'EcoTrack',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === 'string' ? data.error : `Request failed (${response.status})`
    );
  }
  return data as T;
}

export const api = {
  health: () =>
    request<{
      status: string;
      database: string;
      aiProvider: string;
      carbonInterfaceConfigured: boolean;
    }>('/api/health'),

  getFactors: () => request<FactorsResponse>('/api/factors'),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    country: string;
    city?: string;
    dailyBudget?: number;
  }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startDemo: () =>
    request<{ token: string; user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  me: () => request<{ user: UserProfile }>('/api/auth/me'),

  getProfile: () => request<{ profile: UserProfile }>('/api/profile'),

  updateProfile: (payload: Partial<UserProfile>) =>
    request<{ profile: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateBudget: (payload: {
    dailyBudget: number;
    weeklyBudget: number;
    monthlyBudget: number;
  }) =>
    request<{ dailyBudget: number; weeklyBudget: number; monthlyBudget: number }>(
      '/api/budget',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  calculatePreview: (payload: {
    category: ActivityCategory;
    activityType: string;
    quantity: number;
    trips?: number;
    unit?: string;
  }) =>
    request<{
      calculation: {
        emissions: number;
        emissionFactor: number;
        unit: string;
        calculationSource: string;
        assumptions: string;
      };
    }>('/api/calculate-emissions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createActivity: (payload: {
    category: ActivityCategory;
    activityType: string;
    quantity: number;
    trips?: number;
    unit?: string;
    activityDate: string;
  }) =>
    request<{
      activity: Activity;
      streak: StreakInfo;
      newlyUnlocked: string[];
    }>('/api/activities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listActivities: (params?: {
    category?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    if (params?.search) qs.set('search', params.search);
    if (params?.limit) qs.set('limit', String(params.limit));
    const queryStr = qs.toString();
    return request<{ activities: Activity[] }>(
      `/api/activities${queryStr ? `?${queryStr}` : ''}`
    );
  },

  updateActivity: (
    id: string,
    payload: Partial<{
      category: ActivityCategory;
      activityType: string;
      quantity: number;
      trips: number;
      unit: string;
      activityDate: string;
    }>
  ) =>
    request<{ activity: Activity; streak: StreakInfo; newlyUnlocked: string[] }>(
      `/api/activities/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  deleteActivity: (id: string) =>
    request<{ deletedId: string; streak: StreakInfo }>(`/api/activities/${id}`, {
      method: 'DELETE',
    }),

  getDashboardSummary: () => request<DashboardSummary>('/api/dashboard/summary'),

  getDailyAnalytics: (days = 14) =>
    request<{ days: number; series: DailyPoint[] }>(`/api/analytics/daily?days=${days}`),

  getWeeklyAnalytics: () =>
    request<{ series: WeeklyPoint[] }>('/api/analytics/weekly'),

  getMonthlyAnalytics: () =>
    request<{ series: MonthlyPoint[] }>('/api/analytics/monthly'),

  getHistoryAnalytics: () => request<HistoryAnalytics>('/api/analytics/history'),

  generateRecommendations: () =>
    request<{ recommendations: Recommendation[]; provider: string }>(
      '/api/recommendations/generate',
      { method: 'POST' }
    ),

  listRecommendations: () =>
    request<{ recommendations: Recommendation[] }>('/api/recommendations'),

  getAchievements: () =>
    request<{
      badges: AchievementBadge[];
      newlyUnlocked: string[];
      streak: StreakInfo;
    }>('/api/achievements'),
};
