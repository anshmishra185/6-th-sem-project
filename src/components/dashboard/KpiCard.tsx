import React from 'react';
import { useAnimatedCounter } from '../../hooks/useAnimatedCounter';
import { cn } from '../../utils/format';

interface KpiCardProps {
  label: string;
  value: number | null;
  displayValue?: string;
  suffix?: string;
  decimals?: number;
  icon: React.ElementType;
  tone?: 'navy' | 'blue' | 'cyan' | 'emerald' | 'amber' | 'rose';
  subtitle?: string;
  badgeText?: string;
}

const TONE_MAP = {
  navy: 'bg-rail-navy/10 text-rail-navy dark:bg-slate-700/60 dark:text-slate-100',
  blue: 'bg-rail-blue/10 text-rail-blue dark:bg-rail-blue/25 dark:text-sky-300',
  cyan: 'bg-rail-cyan/10 text-rail-cyan dark:bg-rail-cyan/20 dark:text-cyan-300',
  emerald: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
  amber: 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
  rose: 'bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  displayValue,
  suffix = '',
  decimals = 0,
  icon: Icon,
  tone = 'blue',
  subtitle,
  badgeText,
}) => {
  const animated = useAnimatedCounter(value ?? 0, 750);

  const formatted =
    displayValue !== undefined
      ? displayValue
      : value === null
        ? '—'
        : decimals > 0
          ? `${animated.toFixed(decimals)}${suffix}`
          : `${new Intl.NumberFormat('en-IN').format(Math.round(animated))}${suffix}`;

  return (
    <div className="rail-card rail-card-hover flex flex-col justify-between p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {formatted}
          </p>
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TONE_MAP[tone])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>

      {(subtitle || badgeText) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {subtitle}
          </span>
          {badgeText && (
            <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {badgeText}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
