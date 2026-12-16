import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  Car,
  Flame,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Sparkles,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppRoute } from '../types/ecotrack';

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  title: string;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'track', label: 'Track Activities', icon: PlusCircle },
  { route: 'analytics', label: 'Analytics', icon: BarChart3 },
  { route: 'recommendations', label: 'AI Recommendations', icon: Sparkles },
  { route: 'achievements', label: 'Achievements', icon: Award },
  { route: 'settings', label: 'Settings', icon: Settings },
];

const TRACK_SUBITEMS: Array<{ route: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { route: 'track-transportation', label: 'Transportation', icon: Car },
  { route: 'track-food', label: 'Food Consumption', icon: Utensils },
  { route: 'track-energy', label: 'Household Energy', icon: Zap },
];

export function AppShell({ currentRoute, onNavigate, title, children }: AppShellProps) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    onNavigate('landing');
  };

  const isTrackActive =
    currentRoute === 'track' ||
    currentRoute === 'track-transportation' ||
    currentRoute === 'track-food' ||
    currentRoute === 'track-energy';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 px-4 py-5">
      <div>
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 px-2 pb-6 text-left cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-900 text-white shrink-0">
            <Leaf className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-emerald-950 whitespace-nowrap">
            EcoTrack
          </span>
        </button>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.route === 'track' ? isTrackActive : currentRoute === item.route;
            return (
              <div key={item.route}>
                <button
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-emerald-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>

                {item.route === 'track' && (
                  <div className="mt-1 ml-4 space-y-0.5 border-l border-slate-200 pl-3">
                    {TRACK_SUBITEMS.map((sub) => {
                      const SubIcon = sub.icon;
                      const subActive = currentRoute === sub.route;
                      return (
                        <button
                          key={sub.route}
                          type="button"
                          onClick={() => handleNav(sub.route)}
                          className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            subActive
                              ? 'bg-emerald-50 text-emerald-900 font-semibold'
                              : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                          }`}
                        >
                          <SubIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4 space-y-3">
        {user && (
          <div className="px-2">
            <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">
              {user.country} · {user.dailyBudget} kg/day
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-4 px-4 sm:px-8 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-slate-400 hidden sm:inline">EcoTrack</span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <h1 className="font-display text-base sm:text-lg font-bold text-slate-950 truncate">
                  {title}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleNav('track')}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5 sm:hidden" />
                <PlusCircle className="h-4 w-4 hidden sm:block" />
                <span>Log Activity</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
