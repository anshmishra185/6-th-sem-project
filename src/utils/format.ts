import { formatDateDDMMYYYY, formatDateTimeDDMMYYYYHHMM } from './datetime';

export function formatMinutesToHours(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr`;
  return `${hrs} hr ${mins} min`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value);
}

/** Displays timestamps strictly as DD-MM-YYYY HH:MM (24-hour, Asia/Kolkata). */
export function formatDateTime(iso: string): string {
  return formatDateTimeDDMMYYYYHHMM(iso);
}

/** Displays dates strictly as DD-MM-YYYY (Asia/Kolkata). Safely preserves range labels like '2018–2024'. */
export function formatShortDate(iso: string): string {
  return formatDateDDMMYYYY(iso);
}

export function exportToCsv<T extends Record<string, unknown>>(
  filename: string,
  rows: T[],
  columns?: { key: keyof T; label: string }[]
): void {
  if (!rows.length) return;
  const cols = columns ?? Object.keys(rows[0]).map((key) => ({ key: key as keyof T, label: String(key) }));
  const escape = (val: unknown) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const header = cols.map((c) => escape(c.label)).join(',');
  const body = rows.map((row) => cols.map((c) => escape(row[c.key])).join(',')).join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}
