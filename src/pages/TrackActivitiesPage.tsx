import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Car,
  Check,
  Loader2,
  Pencil,
  Search,
  Trash2,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { Activity, ActivityCategory, FactorsResponse } from '../types/ecotrack';

interface TrackActivitiesPageProps {
  initialCategory?: ActivityCategory | 'all';
}

const TRANSPORT_OPTIONS = [
  { value: 'car', label: 'Passenger Car (Petrol)' },
  { value: 'electric_vehicle', label: 'Electric Vehicle (EV)' },
  { value: 'motorcycle', label: 'Motorcycle / Scooter' },
  { value: 'bus', label: 'City Bus' },
  { value: 'train', label: 'Commuter / Regional Train' },
  { value: 'metro', label: 'Metro / Subway' },
  { value: 'bicycle', label: 'Bicycle' },
  { value: 'walking', label: 'Walking' },
];

const FOOD_OPTIONS = [
  { value: 'vegetarian', label: 'Vegetarian Meal' },
  { value: 'vegan', label: 'Vegan Meal' },
  { value: 'chicken', label: 'Chicken / Poultry' },
  { value: 'fish', label: 'Fish / Seafood' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'dairy', label: 'Dairy Products' },
  { value: 'beef', label: 'Beef / Red Meat' },
  { value: 'other', label: 'Other Mixed Meal' },
];

const ENERGY_OPTIONS = [
  { value: 'electricity', label: 'Grid Electricity (kWh)' },
  { value: 'renewable', label: 'Solar / Renewable Energy (kWh)' },
  { value: 'lpg', label: 'LPG Cooking Gas (kg)' },
  { value: 'natural_gas', label: 'Natural Gas (m³)' },
];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function TrackActivitiesPage({ initialCategory = 'all' }: TrackActivitiesPageProps) {
  const { user } = useAuth();
  const [formCategory, setFormCategory] = useState<ActivityCategory>(
    initialCategory === 'all' ? 'transportation' : initialCategory
  );
  const [activityType, setActivityType] = useState('car');
  const [quantity, setQuantity] = useState('10');
  const [trips, setTrips] = useState('1');
  const [unit, setUnit] = useState(user?.preferredUnits === 'imperial' ? 'miles' : 'km');
  const [activityDate, setActivityDate] = useState(todayISO());

  const [preview, setPreview] = useState<{
    emissions: number;
    emissionFactor: number;
    unit: string;
    calculationSource: string;
    assumptions: string;
  } | null>(null);

  const [factors, setFactors] = useState<FactorsResponse | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>(
    initialCategory === 'all' ? '' : initialCategory
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editDate, setEditDate] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialCategory !== 'all') {
      setFormCategory(initialCategory);
      setFilterCategory(initialCategory);
    } else {
      setFilterCategory('');
    }
  }, [initialCategory]);

  useEffect(() => {
    if (formCategory === 'transportation') {
      setActivityType('car');
      setUnit(user?.preferredUnits === 'imperial' ? 'miles' : 'km');
      setQuantity('10');
    } else if (formCategory === 'food') {
      setActivityType('vegetarian');
      setUnit('portions');
      setQuantity('1');
    } else {
      setActivityType('electricity');
      setUnit('kWh');
      setQuantity('8');
    }
  }, [formCategory, user?.preferredUnits]);

  const loadFactors = useCallback(async () => {
    try {
      const f = await api.getFactors();
      setFactors(f);
    } catch {
      // ignore factor reference error
    }
  }, []);

  const loadActivities = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await api.listActivities({
        category: filterCategory || undefined,
        search: searchTerm || undefined,
        limit: 100,
      });
      setActivities(res.activities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch activities.');
    } finally {
      setLoadingList(false);
    }
  }, [filterCategory, searchTerm]);

  useEffect(() => {
    loadFactors();
  }, [loadFactors]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  // Live emission preview
  useEffect(() => {
    const qtyNum = Number(quantity);
    const tripsNum = Number(trips);
    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      setPreview(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.calculatePreview({
          category: formCategory,
          activityType,
          quantity: qtyNum,
          trips: formCategory === 'transportation' ? Math.max(1, tripsNum || 1) : 1,
          unit: formCategory === 'transportation' ? unit : undefined,
        });
        setPreview(res.calculation);
      } catch {
        setPreview(null);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [formCategory, activityType, quantity, trips, unit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError('Please enter a value greater than 0.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createActivity({
        category: formCategory,
        activityType,
        quantity: qtyNum,
        trips: formCategory === 'transportation' ? Math.max(1, Number(trips) || 1) : 1,
        unit: formCategory === 'transportation' ? unit : undefined,
        activityDate,
      });
      const badgeMsg =
        res.newlyUnlocked.length > 0
          ? ` Unlocked ${res.newlyUnlocked.length} new badge${res.newlyUnlocked.length > 1 ? 's' : ''}!`
          : '';
      setNotice(
        `Saved ${res.activity.label} (~${res.activity.emissions.toFixed(2)} kg CO₂e). Streak: ${res.streak.currentStreak} day(s).${badgeMsg}`
      );
      await loadActivities();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save activity.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (act: Activity) => {
    const qtyNum = Number(editQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError('Quantity must be greater than 0.');
      return;
    }
    setError('');
    try {
      await api.updateActivity(act.id, {
        quantity: qtyNum,
        activityDate: editDate || act.activityDate,
      });
      setEditingId(null);
      setNotice('Activity updated and carbon totals recalculated.');
      await loadActivities();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update activity.');
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await api.deleteActivity(id);
      setNotice('Activity removed and daily totals updated.');
      await loadActivities();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete activity.');
    }
  };

  const options =
    formCategory === 'transportation'
      ? TRANSPORT_OPTIONS
      : formCategory === 'food'
        ? FOOD_OPTIONS
        : ENERGY_OPTIONS;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <Award className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Activity Logging Form */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-slate-950 mb-1">
            Record Daily Activity
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Select a category to compute approximate kg CO₂e emissions
          </p>

          {/* Segmented Category Selector */}
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 mb-5">
            {[
              { id: 'transportation' as const, label: 'Transport', icon: Car },
              { id: 'food' as const, label: 'Food', icon: Utensils },
              { id: 'energy' as const, label: 'Energy', icon: Zap },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = formCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFormCategory(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-emerald-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {formCategory === 'transportation'
                  ? 'Transportation Mode'
                  : formCategory === 'food'
                    ? 'Food Category'
                    : 'Energy Source'}
              </label>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {formCategory === 'transportation'
                    ? `Distance (${unit})`
                    : formCategory === 'food'
                      ? 'Portions / Servings'
                      : activityType === 'lpg'
                        ? 'Quantity (kg)'
                        : activityType === 'natural_gas'
                          ? 'Volume (m³)'
                          : 'Consumption (kWh)'}
                </label>
                <input
                  type="number"
                  min="0.1"
                  max="100000"
                  step="0.1"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              {formCategory === 'transportation' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Number of Trips
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    required
                    value={trips}
                    onChange={(e) => setTrips(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Activity Date
                  </label>
                  <input
                    type="date"
                    required
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {formCategory === 'transportation' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Distance Unit
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="km">Kilometers (km)</option>
                    <option value="miles">Miles (mi)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Travel Date
                  </label>
                  <input
                    type="date"
                    required
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Live Calculation Preview */}
            {preview && (
              <div className="rounded-lg border border-slate-200 bg-[#F8FAF9] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">
                    Estimated Footprint
                  </span>
                  <span className="font-mono-tabular text-lg font-bold text-emerald-900">
                    {preview.emissions.toFixed(2)} kg CO₂e
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                  {preview.assumptions} ·{' '}
                  {preview.calculationSource === 'externally_verified'
                    ? 'Verified via Carbon Interface API'
                    : 'Local emission factor baseline'}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{submitting ? 'Saving Entry...' : 'Save Activity'}</span>
            </button>
          </form>

          {factors && formCategory === 'energy' && user && (
            <p className="mt-4 text-[11px] text-slate-500">
              Active grid region: <strong>{user.country}</strong> (
              {(
                factors.countryElectricity[user.country]?.factor ??
                factors.countryElectricity['Global Average'].factor
              ).toFixed(3)}{' '}
              kg CO₂e/kWh). Change region in Settings.
            </p>
          )}
        </div>

        {/* Recorded Activity Table */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 flex flex-col">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                Activity History
              </h2>
              <p className="text-xs text-slate-500">
                Edit or delete logged entries; summaries update automatically
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search activities..."
                  className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-700 focus:outline-none"
              >
                <option value="">All Categories</option>
                <option value="transportation">Transportation</option>
                <option value="food">Food</option>
                <option value="energy">Energy</option>
              </select>
            </div>
          </div>

          {loadingList ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading activities...</div>
          ) : activities.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No activities match the current filter. Add an entry using the form.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2.5 font-medium">Activity</th>
                    <th className="pb-2.5 font-medium">Date</th>
                    <th className="pb-2.5 font-medium text-right">Amount</th>
                    <th className="pb-2.5 font-medium text-right">Emissions</th>
                    <th className="pb-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activities.map((act) => {
                    const isEditing = editingId === act.id;
                    return (
                      <tr key={act.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-900">{act.label}</p>
                          <p className="text-[11px] text-slate-500 capitalize">
                            {act.category} ·{' '}
                            {act.calculationSource === 'externally_verified'
                              ? 'Carbon Interface'
                              : 'Local Factor'}
                          </p>
                        </td>
                        <td className="py-3 pr-3 font-mono-tabular text-slate-600">
                          {isEditing ? (
                            <input
                              type="date"
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          ) : (
                            act.activityDate
                          )}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono-tabular text-slate-700">
                          {isEditing ? (
                            <input
                              type="number"
                              min="0.1"
                              step="0.1"
                              value={editQty}
                              onChange={(e) => setEditQty(e.target.value)}
                              className="w-20 rounded border border-slate-300 px-2 py-1 text-right text-xs"
                            />
                          ) : (
                            `${act.quantity} ${act.unit}${act.trips > 1 ? ` × ${act.trips}` : ''}`
                          )}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono-tabular font-semibold text-slate-900">
                          {act.emissions.toFixed(2)} kg
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(act)}
                                  aria-label="Save edit"
                                  className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  aria-label="Cancel edit"
                                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(act.id);
                                    setEditQty(String(act.quantity));
                                    setEditDate(act.activityDate);
                                  }}
                                  aria-label="Edit activity"
                                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(act.id)}
                                  aria-label="Delete activity"
                                  className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
