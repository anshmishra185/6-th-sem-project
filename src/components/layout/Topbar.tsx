import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Sun,
  User,
} from 'lucide-react';
import { ROUTE_TITLES } from './navigation';
import { MODULE_LOGOS_BY_PATH } from '../logos/moduleLogoConfig';
import type { Theme } from '../../hooks/useTheme';
import { cn } from '../../utils/format';
import { LiveIstClock } from '../common/LiveIstClock';

interface TopbarProps {
  onOpenMobileMenu: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  isOnline: boolean;
  checkingHealth: boolean;
  onRefreshHealth: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  isOnline,
  checkingHealth,
  onRefreshHealth,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotif, setShowNotif] = useState(false);

  const meta = ROUTE_TITLES[location.pathname] || {
    title: 'RailAI 2.0 Platform',
    breadcrumb: 'Overview',
  };
  const ActiveModuleLogo = MODULE_LOGOS_BY_PATH[location.pathname]?.Component;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/trains?q=${encodeURIComponent(q)}`);
    setSearchQuery('');
  };

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#07162A]/90 sm:px-6">
      {/* Left: mobile toggle + title & breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {ActiveModuleLogo && (
          <ActiveModuleLogo
            size={34}
            theme={theme === 'dark' ? 'dark' : 'light'}
            autoPlay={false}
            className="hidden shrink-0 sm:block"
          />
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>RailAI 2.0</span>
            <ChevronRight className="h-3 w-3" />
            <span className="truncate text-rail-blue dark:text-rail-cyan">{meta.breadcrumb}</span>
          </div>
          <h1 className="truncate text-base font-bold text-slate-900 dark:text-white sm:text-lg">
            {meta.title}
          </h1>
        </div>
      </div>

      {/* Center: Global train search */}
      <form
        onSubmit={handleSearchSubmit}
        className="hidden max-w-md flex-1 items-center md:flex"
      >
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search train number, route or station..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/90 py-2 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 transition focus:border-rail-cyan focus:bg-white focus:outline-none focus:ring-2 focus:ring-rail-cyan/20 dark:border-slate-700 dark:bg-[#0B1D36] dark:text-slate-100 dark:focus:bg-[#0D2342]"
          />
        </div>
      </form>

      {/* Right: Live IST clock, health ping, theme, notifications, profile */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <LiveIstClock />

        <button
          type="button"
          onClick={onRefreshHealth}
          className={cn(
            'hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition sm:inline-flex',
            isOnline
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300'
          )}
          title="Recheck GET /api/health"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', checkingHealth && 'animate-spin')} />
          <span>{isOnline ? 'Model Mode' : 'Demo Mode'}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/monitoring')}
          className={cn(
            'hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition xl:inline-flex',
            isOnline
              ? 'border-cyan-200 bg-cyan-50 text-cyan-800 hover:bg-cyan-100 dark:border-cyan-800/60 dark:bg-cyan-950/40 dark:text-cyan-300'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0B1D36] dark:text-slate-300'
          )}
          title="View ML model availability & monitoring"
        >
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              isOnline ? 'bg-emerald-500' : 'bg-slate-400'
            )}
          />
          <span>{isOnline ? 'Models Ready' : 'Models Offline'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="rounded-xl border border-slate-200/80 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-rail-blue dark:border-slate-800 dark:bg-[#0B1D36] dark:text-slate-300 dark:hover:text-rail-cyan"
          aria-label="Toggle color theme"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotif((prev) => !prev)}
            className="relative rounded-xl border border-slate-200/80 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-rail-blue dark:border-slate-800 dark:bg-[#0B1D36] dark:text-slate-300 dark:hover:text-rail-cyan"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rail-cyan ring-2 ring-white dark:ring-[#0B1D36]" />
          </button>

          {showNotif && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl animate-fade-in dark:border-slate-700 dark:bg-[#0D2342]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-700">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  System Notifications
                </p>
                <button
                  type="button"
                  onClick={() => setShowNotif(false)}
                  className="text-[11px] font-medium text-rail-blue hover:underline dark:text-rail-cyan"
                >
                  Close
                </button>
              </div>
              <div className="mt-2 space-y-2 text-xs">
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900/50">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    {isOnline ? 'FastAPI Backend Connected' : 'Backend API Not Detected'}
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {isOnline
                      ? 'Prediction and analytics endpoints are reachable.'
                      : 'Viewing clearly labelled sample data. ML scores remain blank until connected.'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900/50">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Data Transparency Notice
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    Live train running status is never fabricated. Historical records, ML predictions, and demo layouts are clearly separated.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white py-1 pl-1.5 pr-2.5 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0B1D36] dark:hover:bg-[#10294C]"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-rail-navy to-rail-blue text-white">
            <User className="h-3.5 w-3.5" />
          </div>
          <div className="hidden text-left leading-tight sm:block">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Analyst</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">RailAI Workspace</p>
          </div>
        </button>
      </div>
    </header>
  );
};
