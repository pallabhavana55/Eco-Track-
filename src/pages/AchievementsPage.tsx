import { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Flame, Lock } from 'lucide-react';
import { api } from '../services/api';
import type { AchievementBadge, StreakInfo } from '../types/ecotrack';

export function AchievementsPage() {
  const [badges, setBadges] = useState<AchievementBadge[]>([]);
  const [streak, setStreak] = useState<StreakInfo>({
    currentStreak: 0,
    longestStreak: 0,
    lastActivityDate: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAchievements = useCallback(async () => {
    setError('');
    try {
      const res = await api.getAchievements();
      setBadges(res.badges);
      setStreak(res.streak);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load achievements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAchievements();
  }, [loadAchievements]);

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Streak & Progress Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Current Tracking Streak</span>
            <Flame className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-950">
            {streak.currentStreak} <span className="text-sm font-normal text-slate-500">days</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {streak.lastActivityDate
              ? `Last logged: ${streak.lastActivityDate}`
              : 'Log an activity today to start'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Longest Streak</span>
            <Flame className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-950">
            {streak.longestStreak} <span className="text-sm font-normal text-slate-500">days</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Personal consecutive record</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Badges Earned</span>
            <Award className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-950">
            {unlockedCount}{' '}
            <span className="text-sm font-normal text-slate-500">/ {badges.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Evaluated automatically on every activity log
          </p>
        </div>
      </div>

      {/* Badge Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-40 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {badges.map((badge) => (
            <div
              key={badge.badgeType}
              className={`rounded-xl border p-5 flex flex-col justify-between ${
                badge.unlocked
                  ? 'border-emerald-300 bg-white'
                  : 'border-slate-200 bg-slate-50/80 opacity-80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      badge.unlocked
                        ? 'bg-emerald-900 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {badge.unlocked ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      badge.unlocked ? 'text-emerald-800' : 'text-slate-500'
                    }`}
                  >
                    {badge.unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>

                <h3 className="font-display text-base font-bold text-slate-950">
                  {badge.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {badge.description}
                </p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                {badge.unlocked && badge.earnedAt
                  ? `Earned ${new Date(badge.earnedAt).toLocaleDateString()}`
                  : badge.criteria}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
