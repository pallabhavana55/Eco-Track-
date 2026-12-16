import { useState } from 'react';
import { ArrowRight, BarChart3, Car, Leaf, ShieldCheck, Utensils, Zap } from 'lucide-react';
import type { AppRoute } from '../types/ecotrack';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  onStartDemo: () => Promise<void>;
  isAuthenticated: boolean;
}

export function LandingPage({ onNavigate, onStartDemo, isAuthenticated }: LandingPageProps) {
  const [demoLoading, setDemoLoading] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [mobilityImgFailed, setMobilityImgFailed] = useState(false);

  const handleDemo = async () => {
    setDemoLoading(true);
    try {
      await onStartDemo();
      onNavigate('dashboard');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-bold tracking-tight text-emerald-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            EcoTrack
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#capabilities"
              className="hover:text-emerald-900 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#methodology"
              className="hover:text-emerald-900 transition-colors whitespace-nowrap shrink-0"
            >
              Methodology
            </a>
            <a
              href="#intelligence"
              className="hover:text-emerald-900 transition-colors whitespace-nowrap shrink-0"
            >
              AI Insights
            </a>
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'login')}
              className="hover:text-emerald-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Dashboard' : 'Sign In'}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isAuthenticated ? 'Open Dashboard' : 'Get Started'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section className="mx-auto max-w-6xl px-6 pt-12 pb-10 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-emerald-800 mb-3">
                Personal Carbon Accounting & Sustainability Guidance
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-950 leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Measure daily emissions with clarity and cut what matters most.
              </h1>
              <p className="text-base leading-relaxed text-slate-600 max-w-xl mb-8">
                Log daily transportation, meals, and household energy in seconds. EcoTrack converts
                everyday habits into transparent kg CO₂e estimates, tracks personal carbon budgets,
                and turns your real history into practical reduction steps.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDemo}
                  disabled={demoLoading}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {demoLoading ? 'Preparing Workspace...' : 'Explore Live Demo'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-emerald-950">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_ecotrack_sustainability_1797401575078.jpg"
                    alt="Modern timber and solar-powered residence surrounded by forest greenery"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center bg-gradient-to-br from-emerald-900 to-emerald-950 p-8 text-white">
                    <Leaf className="h-10 w-10 text-emerald-300 mb-3" />
                    <p className="font-display text-lg font-semibold">EcoTrack Climate Ledger</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Metric & Domain Strip below Hero */}
          <div
            id="capabilities"
            className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-slate-200 pt-8"
          >
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                <span>Transportation</span>
                <Car className="h-4 w-4 text-emerald-800" />
              </div>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums">8 Modes</p>
              <p className="mt-1 text-sm text-slate-600">
                Car, EV, rail, metro, bus, motorcycle, cycling, and walking.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                <span>Food Footprint</span>
                <Utensils className="h-4 w-4 text-emerald-800" />
              </div>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums">8 Categories</p>
              <p className="mt-1 text-sm text-slate-600">
                Portion-based estimates across plant-forward and meat diets.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                <span>Household Energy</span>
                <Zap className="h-4 w-4 text-emerald-800" />
              </div>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums">10 Grids</p>
              <p className="mt-1 text-sm text-slate-600">
                Country-aware kWh grid factors plus LPG, gas, and solar tracking.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                <span>Carbon Budgets</span>
                <BarChart3 className="h-4 w-4 text-emerald-800" />
              </div>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums">3 Horizons</p>
              <p className="mt-1 text-sm text-slate-600">
                Daily, weekly, and monthly targets with streaks and 8 badges.
              </p>
            </div>
          </div>
        </section>

        {/* Mechanism-to-Outcome Workflow */}
        <section id="methodology" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-5">
                <div className="h-full min-h-[280px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {!mobilityImgFailed ? (
                    <img
                      src="/src/assets/images/feature_clean_mobility_1797401573793.jpg"
                      alt="Commuter bicycle alongside an electric urban tram"
                      referrerPolicy="no-referrer"
                      onError={() => setMobilityImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full min-h-[280px] items-center justify-center bg-emerald-50">
                      <Car className="h-10 w-10 text-emerald-800" />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col justify-center lg:col-span-7 space-y-6">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                    Transparent carbon accounting without guesswork
                  </h2>
                  <p className="mt-2 text-sm sm:text-base text-slate-600">
                    Every calculation shows its emission factor, unit conversion, and whether it was
                    externally verified or locally estimated.
                  </p>
                </div>

                <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                  <div className="py-4">
                    <h3 className="text-base font-semibold text-slate-900">
                      01. Documented Emission Factor Engine
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Transportation distance, food portions, and household kWh are computed with
                      DEFRA/EPA/IEA baseline factors and optional Carbon Interface API verification.
                    </p>
                  </div>
                  <div className="py-4">
                    <h3 className="text-base font-semibold text-slate-900">
                      02. Real-Time Carbon Budgets & Streaks
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Set daily, weekly, and monthly limits in kg CO₂e. Spot high-footprint days on
                      your 12-week heatmap and earn sustainability badges automatically.
                    </p>
                  </div>
                  <div id="intelligence" className="py-4">
                    <h3 className="text-base font-semibold text-slate-900">
                      03. Grounded AI Recommendations
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Our AI advisor analyzes only your actual logged history—identifying your top
                      emitting category and suggesting realistic swaps without inventing records.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-slate-200 bg-emerald-950 p-8 sm:p-10 text-white lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-xs text-emerald-300 mb-2">
                <ShieldCheck className="h-4 w-4" />
                <span>Private Personal Ledger · Isolated User Records</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Start tracking your footprint today
              </h2>
              <p className="mt-2 text-sm text-emerald-100/80">
                Create your personal account in seconds or launch the pre-populated demo workspace to
                explore charts, heatmaps, and AI recommendations right away.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-emerald-950 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="rounded-lg border border-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-slate-500 sm:flex-row">
          <span className="font-medium text-slate-700">
            EcoTrack · AI-Powered Personal Carbon Monitoring
          </span>
          <div className="flex items-center gap-4">
            <span>kg CO₂e Estimates</span>
            <span aria-hidden="true">·</span>
            <span>Transportation, Food & Energy</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
