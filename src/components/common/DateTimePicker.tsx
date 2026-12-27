import React from 'react';
import { DatePicker } from './DatePicker';
import { TimePicker } from './TimePicker';
import { cn } from '../../utils/format';

export interface DateTimePickerProps {
  /** ISO date YYYY-MM-DD */
  dateValue: string;
  /** 24-hour HH:MM */
  timeValue: string;
  onChange: (next: { date: string; time: string }) => void;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  label?: string;
  error?: string;
  className?: string;
}

/** Combined DD-MM-YYYY + HH:MM (24h, Asia/Kolkata) picker for railway journey scheduling. */
export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  dateValue,
  timeValue,
  onChange,
  minDate,
  maxDate,
  disabled = false,
  label,
  error,
  className,
}) => {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label}
        </label>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
        <div className="sm:col-span-7">
          <DatePicker
            value={dateValue}
            minDate={minDate}
            maxDate={maxDate}
            disabled={disabled}
            clearable={false}
            onChange={(nextDate) => onChange({ date: nextDate, time: timeValue })}
          />
        </div>
        <div className="sm:col-span-5">
          <TimePicker
            value={timeValue}
            disabled={disabled}
            onChange={(nextTime) => onChange({ date: dateValue, time: nextTime })}
          />
        </div>
      </div>
      {error && <p className="text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
};
