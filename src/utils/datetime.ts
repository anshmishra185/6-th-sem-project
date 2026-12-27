/**
 * Centralized RailAI 2.0 date, time, and timezone utilities.
 * Display standard:
 *   - Date:      DD-MM-YYYY
 *   - Time:      HH:MM (24-hour)
 *   - Date-time: DD-MM-YYYY HH:MM
 *   - Timezone:  Asia/Kolkata (IST, UTC+05:30)
 *
 * Storage/wire standard:
 *   - Dates:      ISO YYYY-MM-DD
 *   - Timestamps: UTC ISO-8601 (with Z / +00:00)
 */

export const IST_TIMEZONE = 'Asia/Kolkata';

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export type WeekdayName = (typeof WEEKDAY_NAMES)[number];
export type SeasonName = 'Winter' | 'Summer' | 'Monsoon' | 'Post-Monsoon';

/** Returns true if the given Gregorian year is a leap year. */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Number of days in a 1-indexed month (1=Jan ... 12=Dec). */
export function daysInMonth(year: number, month1To12: number): number {
  if (month1To12 === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month1To12)) return 30;
  return 31;
}

/** Validates an exact calendar date (prevents Feb 29 non-leap, Feb 30, Apr 31, etc.). */
export function isValidCalendarDate(year: number, month1To12: number, day: number): boolean {
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return false;
  if (!Number.isInteger(month1To12) || month1To12 < 1 || month1To12 > 12) return false;
  if (!Number.isInteger(day) || day < 1 || day > daysInMonth(year, month1To12)) return false;
  return true;
}

/** Strict validation for ISO YYYY-MM-DD strings. */
export function isValidIsoDate(iso: string | null | undefined): boolean {
  if (!iso || typeof iso !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return false;
  return isValidCalendarDate(Number(m[1]), Number(m[2]), Number(m[3]));
}

/** Strict validation for 24-hour HH:MM strings. */
export function isValidTimeHHMM(time: string | null | undefined): boolean {
  if (!time || typeof time !== 'string') return false;
  const m = /^(\d{2}):(\d{2})$/.exec(time.trim());
  if (!m) return false;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

/** Formats integer parts to ISO YYYY-MM-DD. */
export function toIsoDateString(year: number, month1To12: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month1To12).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Converts ISO YYYY-MM-DD -> display DD-MM-YYYY. Returns original string if not a date. */
export function isoToDdmmyyyy(iso: string | null | undefined): string {
  if (!iso) return '—';
  const trimmed = iso.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (!m) return trimmed;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!isValidCalendarDate(y, mo, d)) return trimmed;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** Converts DD-MM-YYYY -> ISO YYYY-MM-DD, or null if invalid. */
export function ddmmyyyyToIso(display: string | null | undefined): string | null {
  if (!display) return null;
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(display.trim());
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (!isValidCalendarDate(y, mo, d)) return null;
  return toIsoDateString(y, mo, d);
}

/**
 * Parses a timestamp safely assuming naive ISO strings coming from SQLite/Python
 * represent UTC (fixes the 5h30m drift when DB strips trailing Z / +00:00).
 * Date-only YYYY-MM-DD strings are interpreted safely without shifting calendar day.
 */
export function parseTimestampUtcAware(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const raw = String(value).trim();
  if (!raw) return null;

  // Date-only YYYY-MM-DD: pin to UTC noon so IST conversion stays on the same calendar day
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, mo, d] = raw.split('-').map(Number);
    if (!isValidCalendarDate(y, mo, d)) return null;
    return new Date(Date.UTC(y, mo - 1, d, 12, 0, 0));
  }

  // Normalize space separator from SQLite ("2026-12-25 15:06:17.711722")
  let normalized = raw.replace(' ', 'T');
  // Detect explicit timezone designator (Z or +/-HH:MM or +/-HHMM)
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
  if (!hasTz && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalized)) {
    normalized += 'Z';
  }

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Extracts numeric parts in Asia/Kolkata timezone. */
export function getIstParts(dateInput: Date | string = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: string;
} {
  const date = typeof dateInput === 'string' ? parseTimestampUtcAware(dateInput) ?? new Date() : dateInput;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  });
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
    second: Number(map.second),
    weekday: map.weekday || '',
  };
}

/** Current calendar date in Asia/Kolkata as ISO YYYY-MM-DD (never drifts between 00:00-05:29 IST). */
export function getTodayIstIso(): string {
  const p = getIstParts(new Date());
  return toIsoDateString(p.year, p.month, p.day);
}

/** Converts any timestamp to its IST calendar date key YYYY-MM-DD for accurate range filtering. */
export function toIstDateKey(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return isValidIsoDate(value.trim()) ? value.trim() : null;
  }
  const dt = parseTimestampUtcAware(value);
  if (!dt) return null;
  const p = getIstParts(dt);
  return toIsoDateString(p.year, p.month, p.day);
}

/** Formats date only as DD-MM-YYYY in Asia/Kolkata. Safely preserves non-date labels like '2018–2024'. */
export function formatDateDDMMYYYY(value: string | Date | null | undefined): string {
  if (!value) return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return isoToDdmmyyyy(value.trim());
  }
  const dt = parseTimestampUtcAware(value);
  if (!dt) return typeof value === 'string' ? value : '—';
  const p = getIstParts(dt);
  return `${String(p.day).padStart(2, '0')}-${String(p.month).padStart(2, '0')}-${String(p.year).padStart(4, '0')}`;
}

/** Formats time only as 24-hour HH:MM in Asia/Kolkata. */
export function formatTimeHHMM(value: string | Date | null | undefined, includeSeconds = false): string {
  const dt = parseTimestampUtcAware(value);
  if (!dt) return '—';
  const p = getIstParts(dt);
  const base = `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
  return includeSeconds ? `${base}:${String(p.second).padStart(2, '0')}` : base;
}

/** Formats date & 24-hour time as DD-MM-YYYY HH:MM in Asia/Kolkata. */
export function formatDateTimeDDMMYYYYHHMM(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const dt = parseTimestampUtcAware(value);
  if (!dt) return typeof value === 'string' ? value : '—';
  const p = getIstParts(dt);
  return `${String(p.day).padStart(2, '0')}-${String(p.month).padStart(2, '0')}-${String(p.year).padStart(4, '0')} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

/** Formats date & 24-hour time with explicit verified IST label. */
export function formatDateTimeIST(value: string | Date | null | undefined): string {
  const formatted = formatDateTimeDDMMYYYYHHMM(value);
  return formatted === '—' ? formatted : `${formatted} IST`;
}

/** Derives accurate weekday, month (1-12), year, and Indian Railways season from an ISO YYYY-MM-DD date. */
export function deriveCalendarInfoFromIso(iso: string): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: WeekdayName;
  season: SeasonName;
} | null {
  if (!isValidIsoDate(iso)) return null;
  const [y, mo, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d, 12, 0, 0));
  const dayOfWeek = WEEKDAY_NAMES[dt.getUTCDay()];
  let season: SeasonName = 'Winter';
  if (mo >= 3 && mo <= 5) season = 'Summer';
  else if (mo >= 6 && mo <= 9) season = 'Monsoon';
  else if (mo >= 10 && mo <= 11) season = 'Post-Monsoon';
  return { year: y, month: mo, day: d, dayOfWeek, season };
}

/**
 * Adds minutes to an IST local date + HH:MM time, accurately handling
 * midnight crossings, month boundaries, year boundaries, and leap years.
 */
export function addMinutesToLocalIst(
  isoDate: string,
  timeHHMM: string,
  addMinutes: number
): { date: string; time: string; dayOffset: number } | null {
  if (!isValidIsoDate(isoDate) || !isValidTimeHHMM(timeHHMM)) return null;
  const [y, mo, d] = isoDate.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  const startDayMs = Date.UTC(y, mo - 1, d, 0, 0, 0);
  const targetMs = Date.UTC(y, mo - 1, d, hh, mm, 0) + Math.round(addMinutes) * 60_000;
  const t = new Date(targetMs);
  const targetDayMs = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 0, 0, 0);
  const dayOffset = Math.round((targetDayMs - startDayMs) / 86_400_000);
  return {
    date: toIsoDateString(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()),
    time: `${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`,
    dayOffset,
  };
}

/** Computes exact minute difference between two IST local date-times (b - a). */
export function diffMinutesLocalIst(
  startIsoDate: string,
  startTimeHHMM: string,
  endIsoDate: string,
  endTimeHHMM: string
): number | null {
  if (
    !isValidIsoDate(startIsoDate) ||
    !isValidTimeHHMM(startTimeHHMM) ||
    !isValidIsoDate(endIsoDate) ||
    !isValidTimeHHMM(endTimeHHMM)
  ) {
    return null;
  }
  const [y1, m1, d1] = startIsoDate.split('-').map(Number);
  const [h1, min1] = startTimeHHMM.split(':').map(Number);
  const [y2, m2, d2] = endIsoDate.split('-').map(Number);
  const [h2, min2] = endTimeHHMM.split(':').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1, h1, min1, 0);
  const t2 = Date.UTC(y2, m2 - 1, d2, h2, min2, 0);
  return Math.round((t2 - t1) / 60_000);
}

/** Builds a human-readable journey timeline summary supporting midnight & multi-day crossings. */
export function computeJourneyTimeline(params: {
  departureDate: string;
  departureTime: string;
  delayMinutes?: number;
  estimatedTravelMinutes?: number;
}): {
  scheduledDeparture: string;
  expectedDeparture: string;
  scheduledArrival: string | null;
  expectedArrival: string | null;
  departureDayOffset: number;
  arrivalDayOffset: number;
  crossesMidnight: boolean;
} | null {
  const { departureDate, departureTime, delayMinutes = 0, estimatedTravelMinutes } = params;
  if (!isValidIsoDate(departureDate) || !isValidTimeHHMM(departureTime)) return null;

  const schedDep = `${isoToDdmmyyyy(departureDate)} ${departureTime}`;
  const expDepParts = addMinutesToLocalIst(departureDate, departureTime, delayMinutes);
  if (!expDepParts) return null;

  const expectedDeparture = `${isoToDdmmyyyy(expDepParts.date)} ${expDepParts.time}`;
  let scheduledArrival: string | null = null;
  let expectedArrival: string | null = null;
  let arrivalDayOffset = expDepParts.dayOffset;

  if (estimatedTravelMinutes !== undefined && estimatedTravelMinutes > 0) {
    const schedArr = addMinutesToLocalIst(departureDate, departureTime, estimatedTravelMinutes);
    const expArr = addMinutesToLocalIst(
      departureDate,
      departureTime,
      estimatedTravelMinutes + delayMinutes
    );
    if (schedArr) {
      scheduledArrival = `${isoToDdmmyyyy(schedArr.date)} ${schedArr.time}`;
      arrivalDayOffset = Math.max(arrivalDayOffset, schedArr.dayOffset);
    }
    if (expArr) {
      expectedArrival = `${isoToDdmmyyyy(expArr.date)} ${expArr.time}`;
      arrivalDayOffset = Math.max(arrivalDayOffset, expArr.dayOffset);
    }
  }

  return {
    scheduledDeparture: schedDep,
    expectedDeparture,
    scheduledArrival,
    expectedArrival,
    departureDayOffset: expDepParts.dayOffset,
    arrivalDayOffset,
    crossesMidnight: arrivalDayOffset > 0 || expDepParts.dayOffset > 0,
  };
}
