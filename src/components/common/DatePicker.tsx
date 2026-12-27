import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  daysInMonth,
  ddmmyyyyToIso,
  getTodayIstIso,
  isValidIsoDate,
  isoToDdmmyyyy,
  toIsoDateString,
} from '../../utils/datetime';
import { cn } from '../../utils/format';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface PopupCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUp: boolean;
}

/**
 * Computes consistent, responsive calendar popup dimensions and clamps
 * all four edges strictly inside the current viewport (including zoom & mobile).
 */
function computeResponsivePopupWidth(viewportWidth: number): number {
  const gutter = viewportWidth < 640 ? 12 : 8;
  const maxAvailable = Math.max(240, viewportWidth - gutter * 2);
  if (viewportWidth < 640) {
    // Mobile: compact full-fit up to 296px with 12px horizontal breathing room
    return Math.min(296, maxAvailable);
  }
  if (viewportWidth < 1024) {
    // Tablet: compact 280px popup
    return Math.min(280, maxAvailable);
  }
  // Desktop: crisp, compact 288px popup
  return Math.min(288, maxAvailable);
}

export interface DatePickerProps {
  /** Controlled ISO date string (YYYY-MM-DD) or empty string. */
  value: string;
  /** Emits ISO YYYY-MM-DD (or '' when cleared). */
  onChange: (isoDate: string) => void;
  minDate?: string; // ISO YYYY-MM-DD
  maxDate?: string; // ISO YYYY-MM-DD
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
  inputClassName?: string;
  id?: string;
  error?: string;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  minDate,
  maxDate,
  placeholder = 'DD-MM-YYYY',
  ariaLabel = 'Select date (DD-MM-YYYY)',
  disabled = false,
  clearable = true,
  className,
  inputClassName,
  id,
  error,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [textInput, setTextInput] = useState(value && isValidIsoDate(value) ? isoToDdmmyyyy(value) : '');
  const [localError, setLocalError] = useState<string | null>(null);
  const [coords, setCoords] = useState<PopupCoords | null>(null);

  const todayIso = useMemo(() => getTodayIstIso(), [open]);

  const initialYearMonth = useMemo(() => {
    const seed = value && isValidIsoDate(value) ? value : todayIso;
    const [y, m] = seed.split('-').map(Number);
    return { year: y, month: m };
  }, [value, todayIso]);

  const [viewYear, setViewYear] = useState(initialYearMonth.year);
  const [viewMonth, setViewMonth] = useState(initialYearMonth.month);

  // Sync display input when controlled value changes externally
  useEffect(() => {
    if (value && isValidIsoDate(value)) {
      setTextInput(isoToDdmmyyyy(value));
      setLocalError(null);
      const [y, m] = value.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m);
    } else if (!value) {
      setTextInput('');
      setLocalError(null);
    }
  }, [value]);

  const updatePopupPosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const gutter = viewportW < 640 ? 12 : 8;
    const gap = 6;

    const width = computeResponsivePopupWidth(viewportW);
    const measuredH = popupRef.current?.offsetHeight ?? (viewportW < 640 ? 332 : 308);
    const maxHeight = Math.max(220, viewportH - gutter * 2);
    const effectiveH = Math.min(measuredH, maxHeight);

    // Horizontal clamping: keep left/right strictly inside viewport; center cleanly on narrow mobile
    let left: number;
    if (viewportW < 640 && viewportW - width <= gutter * 2 + 16) {
      left = Math.round((viewportW - width) / 2);
    } else {
      left = rect.left;
      if (left + width > viewportW - gutter) {
        left = rect.right - width;
      }
      left = Math.min(Math.max(gutter, left), Math.max(gutter, viewportW - width - gutter));
    }

    // Vertical placement: prefer below input, flip above near bottom edge, clamp inside viewport
    const spaceBelow = viewportH - rect.bottom - gap - gutter;
    const spaceAbove = rect.top - gap - gutter;
    const openUp = spaceBelow < effectiveH && spaceAbove > spaceBelow;

    let top = openUp ? rect.top - gap - effectiveH : rect.bottom + gap;
    top = Math.min(Math.max(gutter, top), Math.max(gutter, viewportH - effectiveH - gutter));

    setCoords({ top: Math.round(top), left: Math.round(left), width, maxHeight, openUp });
  }, []);

  // Recompute position on open, month/year change, resize, and scroll (capture phase for inner containers)
  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePopupPosition();
    const rafId = window.requestAnimationFrame(updatePopupPosition);

    const handleReposition = () => updatePopupPosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && popupRef.current) {
      observer = new ResizeObserver(handleReposition);
      observer.observe(popupRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      observer?.disconnect();
    };
  }, [open, viewMonth, viewYear, updatePopupPosition]);

  // Close on outside click or Escape key (respects portaled popup DOM node)
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      const inInput = containerRef.current?.contains(target);
      const inPopup = popupRef.current?.contains(target);
      if (!inInput && !inPopup) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const yearOptions = useMemo(() => {
    const start = Math.min(1990, viewYear - 5);
    const end = Math.max(2035, viewYear + 5);
    const list: number[] = [];
    for (let y = start; y <= end; y++) list.push(y);
    return list;
  }, [viewYear]);

  const calendarCells = useMemo(() => {
    const firstDayWeekday = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
    const totalDays = daysInMonth(viewYear, viewMonth);
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDayWeekday; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ day: d, iso: toIsoDateString(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const isDisabledDay = (iso: string) => {
    if (minDate && isValidIsoDate(minDate) && iso < minDate) return true;
    if (maxDate && isValidIsoDate(maxDate) && iso > maxDate) return true;
    return false;
  };

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDate = (iso: string) => {
    if (isDisabledDay(iso)) return;
    setTextInput(isoToDdmmyyyy(iso));
    setLocalError(null);
    onChange(iso);
    setOpen(false);
  };

  const handleManualBlur = () => {
    const raw = textInput.trim();
    if (!raw) {
      setLocalError(null);
      if (value) onChange('');
      return;
    }
    const iso = ddmmyyyyToIso(raw) ?? (isValidIsoDate(raw) ? raw : null);
    if (!iso) {
      setLocalError('Enter a valid calendar date as DD-MM-YYYY (e.g. 25-12-2026).');
      return;
    }
    if (isDisabledDay(iso)) {
      const bounds = [
        minDate ? `from ${isoToDdmmyyyy(minDate)}` : '',
        maxDate ? `to ${isoToDdmmyyyy(maxDate)}` : '',
      ]
        .filter(Boolean)
        .join(' ');
      setLocalError(`Date must be within allowed range (${bounds}).`);
      return;
    }
    setLocalError(null);
    setTextInput(isoToDdmmyyyy(iso));
    onChange(iso);
  };

  const displayedError = error || localError;

  const popupNode =
    open && !disabled && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popupRef}
            role="dialog"
            aria-label="Calendar date selector"
            aria-modal="false"
            style={{
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              width: coords ? `${coords.width}px` : '288px',
              maxHeight: coords ? `${coords.maxHeight}px` : 'calc(100dvh - 16px)',
              visibility: coords ? 'visible' : 'hidden',
            }}
            className={cn(
              'z-[100] overflow-y-auto overflow-x-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl animate-fade-in',
              'dark:border-slate-700 dark:bg-[#0B1D36]'
            )}
          >
            {/* Month / Year Navigation Header */}
            <div className="mb-2.5 flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={prevMonth}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-rail-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-cyan dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-rail-cyan"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
                <select
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  aria-label="Select month"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-rail-cyan focus:outline-none focus:ring-2 focus:ring-rail-cyan/25 dark:border-slate-700 dark:bg-[#081529] dark:text-slate-100"
                >
                  {MONTH_NAMES.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>

                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  aria-label="Select year"
                  className="w-[70px] shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1 text-xs font-semibold text-slate-800 focus:border-rail-cyan focus:outline-none focus:ring-2 focus:ring-rail-cyan/25 dark:border-slate-700 dark:bg-[#081529] dark:text-slate-100"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={nextMonth}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-rail-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-cyan dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-rail-cyan"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday Headers */}
            <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              {WEEKDAYS_SHORT.map((wd) => (
                <div key={wd} className="py-1 leading-none">
                  {wd}
                </div>
              ))}
            </div>

            {/* Day Grid — aligned cells with crisp spacing and distinct Today/Selected states */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <div key={`empty-${idx}`} className="h-9 sm:h-8" aria-hidden="true" />;
                }
                const isSelected = value === cell.iso;
                const isToday = todayIso === cell.iso;
                const isDayDisabled = isDisabledDay(cell.iso);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={isDayDisabled}
                    onMouseDown={(e) => {
                      // Prevent input blur before selection fires
                      e.preventDefault();
                    }}
                    onClick={() => selectDate(cell.iso!)}
                    aria-label={`${isoToDdmmyyyy(cell.iso)}${isToday ? ' (Today)' : ''}${isSelected ? ' (Selected)' : ''}`}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(
                      'relative flex h-9 w-full items-center justify-center rounded-lg text-xs font-medium tabular-nums transition sm:h-8',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-cyan focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#0B1D36]',
                      isSelected && isToday
                        ? 'bg-rail-blue font-bold text-white shadow-sm ring-2 ring-rail-cyan/70 dark:bg-rail-cyan dark:text-rail-navy'
                        : isSelected
                          ? 'bg-rail-blue font-semibold text-white shadow-sm dark:bg-rail-cyan dark:font-bold dark:text-rail-navy'
                          : isToday
                            ? 'bg-rail-cyan/10 font-semibold text-rail-blue ring-1 ring-inset ring-rail-cyan hover:bg-rail-cyan/20 dark:bg-rail-cyan/15 dark:text-rail-cyan dark:hover:bg-rail-cyan/25'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white',
                      isDayDisabled &&
                        'cursor-not-allowed opacity-35 line-through hover:bg-transparent hover:text-slate-700 dark:hover:bg-transparent dark:hover:text-slate-200'
                    )}
                  >
                    <span>{cell.day}</span>
                    {isToday && (
                      <span
                        className={cn(
                          'absolute bottom-1 h-1 w-1 rounded-full',
                          isSelected
                            ? 'bg-white dark:bg-rail-navy'
                            : 'bg-rail-blue dark:bg-rail-cyan'
                        )}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Footer Shortcuts */}
            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
              <button
                type="button"
                disabled={isDisabledDay(todayIso)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectDate(todayIso)}
                className="rounded px-1 py-0.5 font-semibold text-rail-blue transition hover:bg-slate-100 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-cyan disabled:cursor-not-allowed disabled:opacity-40 dark:text-rail-cyan dark:hover:bg-slate-800"
              >
                Today ({isoToDdmmyyyy(todayIso)})
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  inputRef.current?.focus();
                }}
                className="rounded px-1.5 py-0.5 font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-cyan dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                Close
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="numeric"
          disabled={disabled}
          value={textInput}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          onChange={(e) => {
            const next = e.target.value.replace(/[^\d-]/g, '').slice(0, 10);
            setTextInput(next);
            if (next.length === 10) {
              const iso = ddmmyyyyToIso(next);
              if (iso && !isDisabledDay(iso)) {
                setLocalError(null);
                onChange(iso);
              }
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && open) {
              handleManualBlur();
              setOpen(false);
            }
          }}
          onBlur={handleManualBlur}
          className={cn(
            'rail-input pr-16 font-mono text-xs sm:text-sm',
            displayedError && 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20',
            inputClassName
          )}
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {clearable && textInput && !disabled && (
            <button
              type="button"
              onClick={() => {
                setTextInput('');
                setLocalError(null);
                onChange('');
              }}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-cyan dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Clear date"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpen((prev) => !prev)}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-rail-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-cyan dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-rail-cyan"
            aria-label="Toggle calendar popup"
          >
            <CalendarIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {displayedError && (
        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">{displayedError}</p>
      )}

      {popupNode}
    </div>
  );
};
