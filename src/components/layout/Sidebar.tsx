import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { RailAILogo } from '../logos';
import { MODULE_LOGOS_BY_PATH } from '../logos/moduleLogoConfig';
import { NAV_ITEMS, SIDEBAR_SECTIONS } from './navigation';
import { cn } from '../../utils/format';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  isOnline: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  isOnline,
}) => {
  const location = useLocation();

  const isItemActive = (path: string) => {
    if (path.includes('?')) {
      return `${location.pathname}${location.search}` === path;
    }
    if (path === '/') return location.pathname === '/';
    if (path === '/settings') {
      return location.pathname === '/settings' && !location.search.includes('tab=support');
    }
    return location.pathname.startsWith(path);
  };

  const renderContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-rail-navy text-slate-200">
      {/* Brand header */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-white/10 px-4',
          collapsed && !isMobile ? 'justify-center' : 'justify-between'
        )}
      >
        <NavLink
          to="/"
          title="Return to RailAI 2.0 Landing Page"
          className="flex items-center gap-2 overflow-hidden"
          onClick={onCloseMobile}
        >
          <RailAILogo
            variant={collapsed && !isMobile ? 'icon' : 'compact'}
            theme="dark"
            size={collapsed && !isMobile ? 40 : 42}
            autoPlay={false}
          />
        </NavLink>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation items */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {SIDEBAR_SECTIONS.map((section) => {
          const items = NAV_ITEMS.filter((item) => item.section === section.id);
          return (
            <div key={section.id} className="space-y-1">
              {(!collapsed || isMobile) && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400/80">
                  {section.label}
                </p>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item.path);
                const moduleLogoMeta = MODULE_LOGOS_BY_PATH[item.path];
                const ModuleLogo = moduleLogoMeta?.Component;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onCloseMobile}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={cn(
                      'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
                      active
                        ? 'bg-gradient-to-r from-rail-blue/80 to-rail-cyan/20 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white',
                      collapsed && !isMobile && 'justify-center px-2'
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-rail-cyan" />
                    )}
                    {ModuleLogo ? (
                      <ModuleLogo
                        size={22}
                        theme="dark"
                        autoPlay={false}
                        isStatic={!active}
                        interactive={false}
                        className="shrink-0"
                      />
                    ) : (
                      <Icon
                        className={cn(
                          'h-[18px] w-[18px] shrink-0 transition-colors',
                          active ? 'text-rail-cyan' : 'text-slate-400 group-hover:text-white'
                        )}
                      />
                    )}
                    {(!collapsed || isMobile) && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.badge && (
                          <span className="rounded-md bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200 border border-purple-400/30">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* API Status footer */}
      <div className="shrink-0 border-t border-white/10 p-3">
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5',
            collapsed && !isMobile && 'justify-center px-2'
          )}
          title={
            isOnline
              ? 'FastAPI backend connected'
              : 'FastAPI backend disconnected — illustrative mode'
          }
        >
          <span
            className={cn(
              'h-2.5 w-2.5 shrink-0 rounded-full',
              isOnline
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]'
            )}
          />
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {isOnline ? 'FastAPI Connected' : 'Demo / Offline Mode'}
              </p>
              <p className="truncate text-[10px] text-slate-400">
                {isOnline ? 'ML & PostgreSQL active' : 'No live predictions'}
              </p>
            </div>
          )}
        </div>

        {!isMobile && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse Menu</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'no-print sticky top-0 hidden h-screen shrink-0 border-r border-slate-800/40 transition-all duration-200 lg:block',
          collapsed ? 'w-[76px]' : 'w-[264px]'
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-rail-navy/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[272px] shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
