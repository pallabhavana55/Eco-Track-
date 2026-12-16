import { useCallback, useEffect, useState } from 'react';
import { Car, Leaf, Loader2, RefreshCw, Sparkles, Utensils, Zap } from 'lucide-react';
import { api } from '../services/api';
import type { Recommendation } from '../types/ecotrack';

const CATEGORY_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  transportation: Car,
  food: Utensils,
  energy: Zap,
  general: Leaf,
};

const PROVIDER_LABELS: Record<string, string> = {
  groq: 'Groq LLM Advisor',
  gemini: 'Gemini AI Advisor',
  rule_engine: 'Sustainability Rule Engine',
};

export function RecommendationsPage() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadRecommendations = useCallback(async () => {
    setError('');
    try {
      const res = await api.listRecommendations();
      setRecommendations(res.recommendations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recommendations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await api.generateRecommendations();
      setRecommendations(res.recommendations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate recommendations.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold mb-1">
            <Sparkles className="h-4 w-4" />
            <span>Personalized Sustainability Intelligence</span>
          </div>
          <h2 className="font-display text-xl font-bold text-slate-950">
            AI Recommendations Based on Your Logged Habits
          </h2>
          <p className="mt-1 text-xs text-slate-600 max-w-2xl">
            Suggestions are generated strictly from your recorded transportation, food, and
            household energy logs alongside your active carbon budgets. Figures are approximate
            estimates.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          <span>{generating ? 'Analyzing Patterns...' : 'Generate New Insights'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-40 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : recommendations.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-emerald-700 mb-3" />
          <h3 className="font-display text-lg font-bold text-slate-950">
            No recommendations generated yet
          </h3>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto mb-5">
            Click &quot;Generate New Insights&quot; to analyze your logged activities and carbon
            budget performance.
          </p>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="rounded-lg bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
          >
            {generating ? 'Generating...' : 'Generate Recommendations'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {recommendations.map((rec) => {
            const Icon = CATEGORY_ICON[rec.category] || Leaf;
            return (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-3">
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800 capitalize">
                      <Icon className="h-3.5 w-3.5" />
                      <span>{rec.category}</span>
                    </span>
                    <span>{PROVIDER_LABELS[rec.provider] || rec.provider}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-950">
                    {rec.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {rec.recommendationText}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-3 flex items-center justify-between text-xs">
                  <span className="font-medium text-emerald-800">{rec.impactEstimate}</span>
                  <span className="text-slate-400">
                    {new Date(rec.generatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
