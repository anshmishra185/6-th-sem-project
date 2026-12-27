import React from 'react';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, WifiOff } from 'lucide-react';
import { cn } from '../../utils/format';

interface StatusBannerProps {
  variant?: 'warning' | 'info' | 'danger' | 'success';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const StatusBanner: React.FC<StatusBannerProps> = ({
  variant = 'warning',
  title,
  description,
  actionLabel,
  onAction,
  className,
}) => {
  const styles = {
    warning:
      'border-amber-200 bg-amber-50/90 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200',
    info:
      'border-sky-200 bg-sky-50/90 text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-200',
    danger:
      'border-rose-200 bg-rose-50/90 text-rose-950 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-200',
    success:
      'border-emerald-200 bg-emerald-50/90 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200',
  }[variant];

  const Icon =
    variant === 'warning'
      ? WifiOff
      : variant === 'danger'
        ? AlertTriangle
        : variant === 'success'
          ? CheckCircle2
          : Info;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between',
        styles,
        className
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 opacity-90" />
        <div className="space-y-0.5">
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs leading-relaxed opacity-85">{description}</p>
        </div>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-current/20 bg-white/70 px-3 py-1.5 text-xs font-semibold transition hover:bg-white dark:bg-black/20 dark:hover:bg-black/30"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {actionLabel}
        </button>
      )}
    </div>
  );
};
