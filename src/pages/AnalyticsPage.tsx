import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Filter } from 'lucide-react';
import { EmissionHeatmap } from '../components/EmissionHeatmap';
import { api } from '../services/api';
import type {
  Activity,
  DailyPoint,
  HistoryAnalytics,
  MonthlyPoint,
  WeeklyPoint,
} from '../types/ecotrack';

export function AnalyticsPage() {
  const [daysWindow, setDaysWindow] = useState<14 | 30>(14);
  const [daily, setDaily] = useState<DailyPoint[]>([]);
  const [weekly, setWeekly] = useState<WeeklyPoint[]>([]);
  const [monthly, setMonthly] = useState<MonthlyPoint[]>([]);
  const [history, setHistory] = useState<HistoryAnalytics | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setError('');
    try {
      const [dRes, wRes, mRes, hRes] = await Promise.all([
        api.getDailyAnalytics(daysWindow),
        api.getWeeklyAnalytics(),
        api.getMonthlyAnalytics(),
        api.getHistoryAnalytics(),
      ]);
      setDaily(dRes.series);
      setWeekly(wRes.series);
      setMonthly(mRes.series);
      setHistory(hRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [daysWindow]);

  const loadFilteredLogs = useCallback(async () => {
    try {
      const res = await api.listActivities({
        category: category || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        limit: 150,
      });
      setActivities(res.activities);
    } catch {
      // handled cleanly
    }
  }, [category, startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    loadFilteredLogs();
  }, [loadFilteredLogs]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-xl border border-slate-200 bg-white animate-pulse" />
        <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  const delta = history?.comparison.deltaPct ?? null;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Period Comparison KPI Strip */}
      {history && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Current 7-Day Total</p>
            <p className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-950">
              {history.comparison.current7DaysKg.toFixed(2)}{' '}
              <span className="text-sm font-normal text-slate-500">kg CO₂e</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Previous 7-Day Total</p>
            <p className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-950">
              {history.comparison.previous7DaysKg.toFixed(2)}{' '}
              <span className="text-sm font-normal text-slate-500">kg CO₂e</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Week-over-Week Change</p>
            {delta === null ? (
              <p className="mt-2 text-sm text-slate-500">Log 2+ weeks to compare</p>
            ) : (
              <div className="mt-2 flex items-center gap-2">
                {delta <= 0 ? (
                  <ArrowDownRight className="h-5 w-5 text-emerald-700" />
                ) : (
                  <ArrowUpRight className="h-5 w-5 text-red-600" />
                )}
                <span
                  className={`font-mono-tabular text-2xl font-semibold ${
                    delta <= 0 ? 'text-emerald-800' : 'text-red-700'
                  }`}
                >
                  {delta > 0 ? `+${delta}%` : `${delta}%`}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Daily Trend Bar Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">
              Daily Carbon Footprint
            </h2>
            <p className="text-xs text-slate-500">
              Category contributions across recent days
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setDaysWindow(14)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                daysWindow === 14 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              14 Days
            </button>
            <button
              type="button"
              onClick={() => setDaysWindow(30)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                daysWindow === 30 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              30 Days
            </button>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={daily} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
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

      {/* Weekly & Monthly Trends */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-950 mb-1">
            Weekly Emission Trend
          </h3>
          <p className="text-xs text-slate-500 mb-4">Aggregated weekly totals (kg CO₂e)</p>
          {weekly.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No weekly data recorded yet.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weekly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total kg CO₂e"
                    stroke="#065F46"
                    fill="#D1FAE5"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-950 mb-1">
            Monthly Emission Trend
          </h3>
          <p className="text-xs text-slate-500 mb-4">Monthly footprint trajectory (kg CO₂e)</p>
          {monthly.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No monthly data recorded yet.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar
                    dataKey="total"
                    name="Monthly Total (kg CO₂e)"
                    fill="#14532D"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Heatmap */}
      {history && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-950 mb-1">
            12-Week Emission Heatmap
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Spot high-impact days at a glance
          </p>
          <EmissionHeatmap cells={history.heatmap} dailyBudget={history.dailyBudget} />
        </div>
      )}

      {/* Historical Activity Filter Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-emerald-800" />
            <h3 className="font-display text-base font-bold text-slate-950">
              Historical Activity Records
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start date"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="">All Categories</option>
              <option value="transportation">Transportation</option>
              <option value="food">Food</option>
              <option value="energy">Energy</option>
            </select>
            {(startDate || endDate || category) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setCategory('');
                }}
                className="text-xs font-semibold text-emerald-800 hover:underline px-2 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {activities.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No historical entries match the selected filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Category</th>
                  <th className="pb-2 font-medium">Activity</th>
                  <th className="pb-2 font-medium text-right">Quantity</th>
                  <th className="pb-2 font-medium text-right">Factor</th>
                  <th className="pb-2 font-medium text-right">Emissions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activities.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-3 font-mono-tabular text-slate-600">
                      {a.activityDate}
                    </td>
                    <td className="py-2.5 pr-3 capitalize text-slate-700">{a.category}</td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{a.label}</td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular text-slate-600">
                      {a.quantity} {a.unit}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular text-slate-500">
                      {a.emissionFactor}
                    </td>
                    <td className="py-2.5 text-right font-mono-tabular font-semibold text-slate-900">
                      {a.emissions.toFixed(2)} kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
