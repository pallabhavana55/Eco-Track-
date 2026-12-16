import React, { useState } from 'react';
import { CheckCircle2, Loader2, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { AppRoute } from '../types/ecotrack';

const COUNTRIES = [
  'United States',
  'India',
  'United Kingdom',
  'Germany',
  'France',
  'Canada',
  'Australia',
  'Brazil',
  'Japan',
  'Global Average',
];

interface SettingsPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function SettingsPage({ onNavigate }: SettingsPageProps) {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [country, setCountry] = useState(user?.country || 'United States');
  const [city, setCity] = useState(user?.city || '');
  const [preferredUnits, setPreferredUnits] = useState<'metric' | 'imperial'>(
    user?.preferredUnits || 'metric'
  );
  const [dailyBudget, setDailyBudget] = useState(String(user?.dailyBudget ?? 12));
  const [weeklyBudget, setWeeklyBudget] = useState(String(user?.weeklyBudget ?? 80));
  const [monthlyBudget, setMonthlyBudget] = useState(String(user?.monthlyBudget ?? 320));

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const daily = Number(dailyBudget);
    const weekly = Number(weeklyBudget);
    const monthly = Number(monthlyBudget);

    if (
      !Number.isFinite(daily) ||
      daily <= 0 ||
      !Number.isFinite(weekly) ||
      weekly <= 0 ||
      !Number.isFinite(monthly) ||
      monthly <= 0
    ) {
      setError('All carbon budgets must be positive numbers.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        country,
        city: city.trim(),
        preferredUnits,
        dailyBudget: daily,
        weeklyBudget: weekly,
        monthlyBudget: monthly,
      });
      setUser(res.profile);
      setNotice('Profile, regional grid settings, and carbon budgets saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    onNavigate('landing');
  };

  return (
    <div className="max-w-3xl space-y-6">
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-950">
            Profile &amp; Regional Settings
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Preferred Distance Units
              </label>
              <select
                value={preferredUnits}
                onChange={(e) =>
                  setPreferredUnits(e.target.value === 'imperial' ? 'imperial' : 'metric')
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                <option value="metric">Metric (km, kg CO₂e)</option>
                <option value="imperial">Imperial (miles, kg CO₂e)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Country / Electricity Grid Region
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                City (Optional)
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">
              Carbon Budget Targets
            </h2>
            <p className="text-xs text-slate-500">
              Configure your daily, weekly, and monthly thresholds in kg CO₂e
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Daily Budget (kg CO₂e)
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                required
                value={dailyBudget}
                onChange={(e) => setDailyBudget(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Weekly Budget (kg CO₂e)
              </label>
              <input
                type="number"
                min="5"
                step="1"
                required
                value={weeklyBudget}
                onChange={(e) => setWeeklyBudget(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Monthly Budget (kg CO₂e)
              </label>
              <input
                type="number"
                min="20"
                step="5"
                required
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? 'Saving Changes...' : 'Save Settings'}</span>
            </button>
          </div>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-sm text-slate-900">Account Information</p>
          <p>
            Email: <span className="font-medium text-slate-800">{user.email}</span>
          </p>
          <p>
            Account Created:{' '}
            <span className="font-mono-tabular">
              {new Date(user.createdAt).toLocaleDateString()}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
