import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell } from './layouts/AppShell';
import { AchievementsPage } from './pages/AchievementsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TrackActivitiesPage } from './pages/TrackActivitiesPage';
import type { AppRoute } from './types/ecotrack';

const ROUTE_TITLES: Record<AppRoute, string> = {
  landing: 'EcoTrack',
  login: 'Sign In',
  register: 'Create Account',
  dashboard: 'Sustainability Dashboard',
  track: 'Track Daily Activities',
  'track-transportation': 'Transportation Tracking',
  'track-food': 'Food Consumption Tracking',
  'track-energy': 'Household Energy Tracking',
  analytics: 'Historical Analytics',
  recommendations: 'AI Recommendations',
  achievements: 'Achievements & Streaks',
  settings: 'Profile & Settings',
};

function AppRouter() {
  const { user, loading, startDemo } = useAuth();
  const [route, setRoute] = useState<AppRoute>('landing');

  useEffect(() => {
    if (!loading && user && (route === 'login' || route === 'register')) {
      setRoute('dashboard');
    }
  }, [loading, user, route]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-900">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading EcoTrack...</span>
        </div>
      </div>
    );
  }

  if (route === 'landing') {
    return (
      <LandingPage
        onNavigate={setRoute}
        onStartDemo={startDemo}
        isAuthenticated={Boolean(user)}
      />
    );
  }

  if (!user) {
    if (route === 'register') {
      return <AuthPage mode="register" onNavigate={setRoute} />;
    }
    return <AuthPage mode="login" onNavigate={setRoute} />;
  }

  const pageTitle = ROUTE_TITLES[route] || 'Dashboard';

  return (
    <AppShell currentRoute={route} onNavigate={setRoute} title={pageTitle}>
      {route === 'dashboard' && <DashboardPage onNavigate={setRoute} />}
      {route === 'track' && <TrackActivitiesPage initialCategory="all" />}
      {route === 'track-transportation' && (
        <TrackActivitiesPage initialCategory="transportation" />
      )}
      {route === 'track-food' && <TrackActivitiesPage initialCategory="food" />}
      {route === 'track-energy' && <TrackActivitiesPage initialCategory="energy" />}
      {route === 'analytics' && <AnalyticsPage />}
      {route === 'recommendations' && <RecommendationsPage />}
      {route === 'achievements' && <AchievementsPage />}
      {route === 'settings' && <SettingsPage onNavigate={setRoute} />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
