import React from 'react';
import { Clock } from 'lucide-react';
import { cn } from '../../utils/format';

export interface TimePickerProps {
  /** 24-hour HH:MM string (e.g. "18:45"). */
  value: string;
  onChange: (hhmm: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  minuteStep?: number;
  error?: string;
}

export const TimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  disabled = false,
  ariaLabel = 'Select time (24-hour HH:MM)',
  className,
  minuteStep = 1,
  error,
}) => {
  const parts = /^(\d{2}):(\d{2})$/.exec((value || '00:00').trim());
  const hour = parts ? parts[1] : '00';
  const minute = parts ? parts[2] : '00';

  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const minutes: string[] = [];
  for (let m = 0; m < 60; m += Math.max(1, minuteStep)) {
    minutes.push(String(m).padStart(2, '0'));
  }
  if (!minutes.includes(minute)) {
    minutes.push(minute);
    minutes.sort();
  }

  return (
    <div className={cn('w-full', className)}>
      <div
        className={cn(
          'flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 transition focus-within:border-rail-cyan focus-within:ring-2 focus-within:ring-rail-cyan/20 dark:border-slate-700 dark:bg-[#0B1D36]',
          error && 'border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/20',
          disabled && 'opacity-60'
        )}
        role="group"
        aria-label={ariaLabel}
      >
        <Clock className="h-4 w-4 shrink-0 text-rail-blue dark:text-rail-cyan" />
        <select
          disabled={disabled}
          value={hour}
          onChange={(e) => onChange(`${e.target.value}:${minute}`)}
          aria-label="Hour (00-23)"
          className="flex-1 bg-transparent py-1 text-center font-mono text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-100 sm:text-sm"
        >
          {hours.map((h) => (
            <option key={h} value={h} className="bg-white text-slate-900 dark:bg-[#0B1D36] dark:text-slate-100">
              {h}
            </option>
          ))}
        </select>
        <span className="font-mono text-sm font-bold text-slate-400">:</span>
        <select
          disabled={disabled}
          value={minute}
          onChange={(e) => onChange(`${hour}:${e.target.value}`)}
          aria-label="Minute (00-59)"
          className="flex-1 bg-transparent py-1 text-center font-mono text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-100 sm:text-sm"
        >
          {minutes.map((m) => (
            <option key={m} value={m} className="bg-white text-slate-900 dark:bg-[#0B1D36] dark:text-slate-100">
              {m}
            </option>
          ))}
        </select>
        <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          24h
        </span>
      </div>
      {error && <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
};
