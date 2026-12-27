import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useTheme } from '../../hooks/useTheme';
import type { HealthResponse } from '../../types';

interface AppLayoutProps {
  children: React.ReactNode;
  health: HealthResponse;
  checkingHealth: boolean;
  onRefreshHealth: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  health,
  checkingHealth,
  onRefreshHealth,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isOnline = health.status === 'ok';

  return (
    <div className="flex min-h-screen w-full bg-[#F4F7FB] text-slate-900 dark:bg-[#050F1E] dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        isOnline={isOnline}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          isOnline={isOnline}
          checkingHealth={checkingHealth}
          onRefreshHealth={onRefreshHealth}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="no-print border-t border-slate-200/70 bg-white/60 px-6 py-3.5 text-xs text-slate-500 dark:border-slate-800/70 dark:bg-[#07162A]/60 dark:text-slate-400">
          <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 sm:flex-row">
            <p>
              <span className="font-semibold text-rail-navy dark:text-white">RailAI</span> — Enterprise Railway Delay Prediction &amp; Analytics Platform
            </p>
            <p className="text-[11px]">
              Historical datasets, ML outputs, and demo previews are clearly distinguished • Photos via Wikimedia Commons
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
};
