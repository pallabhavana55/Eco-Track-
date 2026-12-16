import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Car,
  CheckCircle2,
  Flame,
  Loader2,
  PlusCircle,
  RefreshCw,
  Sparkles,
  TrendingDown,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmissionHeatmap } from '../components/EmissionHeatmap';
import { api } from '../services/api';
import type {
  AppRoute,
  DailyPoint,
  DashboardSummary,
  HistoryAnalytics,
} from '../types/ecotrack';

const PIE_COLORS = ['#14532D', '#059669', '#D97706'];

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [dailySeries, setDailySeries] = useState<DailyPoint[]>([]);
  const [history, setHistory] = useState<HistoryAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [sumRes, dailyRes, histRes] = await Promise.all([
        api.getDashboardSummary(),
        api.getDailyAnalytics(14),
        api.getHistoryAnalytics(),
      ]);
      setSummary(sumRes);
      setDailySeries(dailyRes.series);
      setHistory(histRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateRecommendations = async () => {
    setGeneratingAI(true);
    setError('');
    try {
      const res = await api.generateRecommendations();
      setSummary((prev) => (prev ? { ...prev, recommendations: res.recommendations } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate recommendations.');
    } finally {
      setGeneratingAI(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!summary) return null;

  const { today, weekly, monthly, carbonSavings, streak } = summary;
  const hasAnyData = carbonSavings.trackedDays > 0;

  const pieData = [
    { name: 'Transportation', value: Number(monthly.transportation.toFixed(2)) },
    { name: 'Food', value: Number(monthly.food.toFixed(2)) },
    { name: 'Household Energy', value: Number(monthly.energy.toFixed(2)) },
  ].filter((d) => d.value > 0);

  const budgetStatus =
    today.utilizationPct >= 100
      ? { label: 'Over Daily Budget', color: 'text-red-700', bar: 'bg-red-600', icon: AlertTriangle }
      : today.utilizationPct >= 80
        ? { label: 'Approaching Limit', color: 'text-amber-700', bar: 'bg-amber-500', icon: AlertTriangle }
        : { label: 'Within Budget', color: 'text-emerald-700', bar: 'bg-emerald-600', icon: CheckCircle2 };

  const StatusIcon = budgetStatus.icon;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Welcome Banner & Quick Actions */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-950">
            Welcome back, {summary.user.name.split(' ')[0]}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {summary.user.country}
            {summary.user.city ? ` · ${summary.user.city}` : ''} · Today ({today.date}) ·
            Approximate kg CO₂e tracking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAF9] px-3.5 py-2">
            <Flame className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-semibold text-slate-900 tabular-nums">
              {streak.currentStreak} day streak
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('track')}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Record Activity</span>
          </button>
        </div>
      </div>

      {/* Empty State Prompt for Brand New Users */}
      {!hasAnyData && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold text-emerald-950">
              Your carbon ledger is ready for its first entry
            </h3>
            <p className="mt-1 text-sm text-emerald-900/80">
              Log a commute, meal, or electricity reading to unlock real-time charts, streak
              tracking, achievement badges, and personalized AI sustainability tips.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('track')}
            className="rounded-lg bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Log First Activity
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Today&apos;s Footprint</span>
            <StatusIcon className={`h-4 w-4 ${budgetStatus.color}`} />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-950">
            {today.total.toFixed(2)} <span className="text-sm font-normal text-slate-500">kg CO₂e</span>
          </p>
          <p className={`mt-1 text-xs font-medium ${budgetStatus.color}`}>
            {budgetStatus.label} · {today.utilizationPct}% of {today.budget} kg
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Remaining Daily Budget</span>
            <span className="font-mono-tabular text-slate-400">Limit {today.budget} kg</span>
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-950">
            {today.remainingBudget >= 0 ? today.remainingBudget.toFixed(2) : '0.00'}{' '}
            <span className="text-sm font-normal text-slate-500">kg left</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {today.remainingBudget < 0
              ? `${Math.abs(today.remainingBudget).toFixed(2)} kg above today's target`
              : 'Headroom remaining for today'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Weekly &amp; Monthly Totals</span>
            <span className="font-mono-tabular text-slate-400">7d / 30d</span>
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-950">
            {weekly.total.toFixed(1)} <span className="text-sm font-normal text-slate-500">kg (7d)</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono-tabular">
            30d: {monthly.total.toFixed(1)} / {monthly.budget} kg ({monthly.utilizationPct}%)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Estimated Savings vs Baseline</span>
            <TrendingDown className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-emerald-800">
            {carbonSavings.estimatedSavedKg.toFixed(1)}{' '}
            <span className="text-sm font-normal text-slate-500">kg saved</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {carbonSavings.trackedDays} tracked day{carbonSavings.trackedDays === 1 ? '' : 's'} ·{' '}
            {summary.unlockedBadgesCount}/{summary.totalBadgesCount} badges
          </p>
        </div>
      </div>

      {/* Category Snapshot & Carbon Budget Progress */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Today Category Breakdown */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-base font-bold text-slate-950 mb-4">
            Today&apos;s Category Breakdown
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <div className="flex items-center gap-2.5 text-sm text-slate-700">
                <Car className="h-4 w-4 text-emerald-900" />
                <span>Transportation</span>
              </div>
              <span className="font-mono-tabular text-sm font-semibold text-slate-900">
                {today.transportation.toFixed(2)} kg CO₂e
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <div className="flex items-center gap-2.5 text-sm text-slate-700">
                <Utensils className="h-4 w-4 text-emerald-700" />
                <span>Food Consumption</span>
              </div>
              <span className="font-mono-tabular text-sm font-semibold text-slate-900">
                {today.food.toFixed(2)} kg CO₂e
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2.5 text-sm text-slate-700">
                <Zap className="h-4 w-4 text-amber-600" />
                <span>Household Energy</span>
              </div>
              <span className="font-mono-tabular text-sm font-semibold text-slate-900">
                {today.energy.toFixed(2)} kg CO₂e
              </span>
            </div>
          </div>
        </div>

        {/* Carbon Budget Progress Bars */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-slate-950">
              Personalized Carbon Budgets
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              Adjust Budgets
            </button>
          </div>
          <div className="space-y-4">
            {[
              {
                label: 'Daily Budget',
                used: today.total,
                limit: today.budget,
                pct: today.utilizationPct,
              },
              {
                label: 'Weekly Budget (7d)',
                used: weekly.total,
                limit: weekly.budget,
                pct: weekly.utilizationPct,
              },
              {
                label: 'Monthly Budget (30d)',
                used: monthly.total,
                limit: monthly.budget,
                pct: monthly.utilizationPct,
              },
            ].map((item) => {
              const barColor =
                item.pct >= 100
                  ? 'bg-red-600'
                  : item.pct >= 80
                    ? 'bg-amber-500'
                    : 'bg-emerald-700';
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-mono-tabular text-slate-600">
                      {item.used.toFixed(1)} / {item.limit.toFixed(1)} kg ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(item.pct, 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Charts Row: Daily Stacked Bar + Category Pie */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-950">
                14-Day Carbon Emission Breakdown
              </h3>
              <p className="text-xs text-slate-500">
                Daily kg CO₂e stacked across transportation, food, and energy
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              Full Analytics
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailySeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="transportation" name="Transportation" stackId="a" fill="#14532D" />
                <Bar dataKey="food" name="Food" stackId="a" fill="#059669" />
                <Bar
                  dataKey="energy"
                  name="Energy"
                  stackId="a"
                  fill="#D97706"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-base font-bold text-slate-950 mb-1">
            30-Day Category Share
          </h3>
          <p className="text-xs text-slate-500 mb-3">Proportional footprint by source</p>
          {pieData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-500 text-center px-4">
              Log activities across categories to visualize your 30-day breakdown.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => `${Number(val).toFixed(2)} kg CO₂e`}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap justify-center gap-4 text-xs text-slate-600 -mt-2">
                {pieData.map((item, idx) => (
                  <span key={item.name} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    <span>{item.name}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Historical Heatmap */}
      {history && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-base font-bold text-slate-950 mb-1">
            Historical Emission Heatmap
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Daily carbon intensity relative to your personal budget
          </p>
          <EmissionHeatmap cells={history.heatmap} dailyBudget={history.dailyBudget} />
        </div>
      )}

      {/* AI Recommendations + Achievements & Recent Logs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <h3 className="font-display text-base font-bold text-slate-950">
                AI Sustainability Recommendations
              </h3>
            </div>
            <button
              type="button"
              onClick={handleGenerateRecommendations}
              disabled={generatingAI}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
            >
              {generatingAI ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>{generatingAI ? 'Analyzing...' : 'Refresh Insights'}</span>
            </button>
          </div>

          {summary.recommendations.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-[#F8FAF9] p-5 text-center">
              <p className="text-sm text-slate-600 mb-3">
                Generate personalized sustainability tips grounded in your real activity patterns.
              </p>
              <button
                type="button"
                onClick={handleGenerateRecommendations}
                disabled={generatingAI}
                className="rounded-lg bg-emerald-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                {generatingAI ? 'Generating...' : 'Generate AI Recommendations'}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {summary.recommendations.map((rec) => (
                <div key={rec.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                    <span className="capitalize font-medium text-emerald-800">
                      {rec.category} · {rec.impactEstimate}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900">{rec.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {rec.recommendationText}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-base font-bold text-slate-950">
                  Achievement Badges
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('achievements')}
                className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                View All ({summary.unlockedBadgesCount}/{summary.totalBadgesCount})
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {summary.badges.slice(0, 4).map((b) => (
                <div
                  key={b.badgeType}
                  className={`rounded-lg border p-3 ${
                    b.unlocked
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-slate-200 bg-slate-50 opacity-65'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900 truncate">{b.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {b.unlocked ? 'Unlocked' : 'Locked'}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-slate-950">
                Recent Activities
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('track')}
                className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                Manage All
              </button>
            </div>
            {summary.recentActivities.length === 0 ? (
              <p className="text-xs text-slate-500">No activities recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.recentActivities.slice(0, 4).map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{act.label}</p>
                      <p className="text-slate-500">
                        {act.activityDate} · {act.quantity} {act.unit}
                      </p>
                    </div>
                    <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                      {act.emissions.toFixed(2)} kg
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
