import type { Weekday } from '../types';

export const WEEKDAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAY_NAMES_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const MONTH_NAMES = [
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
] as const;

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateKey(dt);
}

/**
 * Returns the whole-day difference (toDateKey - fromDateKey) immune to DST transitions.
 */
export function diffDays(fromDateKey: string, toDateKeyStr: string): number {
  const [y1, m1, d1] = fromDateKey.split('-').map(Number);
  const [y2, m2, d2] = toDateKeyStr.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / 86_400_000);
}

export function getWeekday(dateKey: string): Weekday {
  return parseDateKey(dateKey).getDay() as Weekday;
}

export function getWeekStartKey(dateKey: string, weekStartsOn: 0 | 1): string {
  const dt = parseDateKey(dateKey);
  const dow = dt.getDay();
  const diff = (dow - weekStartsOn + 7) % 7;
  dt.setDate(dt.getDate() - diff);
  return toDateKey(dt);
}

export function getWeekDates(weekStartKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStartKey, i));
}

export function getMonthDates(year: number, month: number): string[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, i) => {
    const m = String(month + 1).padStart(2, '0');
    const d = String(i + 1).padStart(2, '0');
    return `${year}-${m}-${d}`;
  });
}

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function formatShortDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return `${MONTH_NAMES[dt.getMonth()].slice(0, 3)} ${dt.getDate()}`;
}

export function formatLongDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return `${WEEKDAY_NAMES_FULL[dt.getDay()]}, ${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function formatWeekRange(weekStartKey: string): string {
  const endKey = addDays(weekStartKey, 6);
  const start = parseDateKey(weekStartKey);
  const end = parseDateKey(endKey);
  const startMonth = MONTH_NAMES[start.getMonth()].slice(0, 3);
  const endMonth = MONTH_NAMES[end.getMonth()].slice(0, 3);

  if (start.getFullYear() !== end.getFullYear()) {
    return `${startMonth} ${start.getDate()}, ${start.getFullYear()} – ${endMonth} ${end.getDate()}, ${end.getFullYear()}`;
  }
  if (start.getMonth() === end.getMonth()) {
    return `${startMonth} ${start.getDate()} – ${end.getDate()}, ${end.getFullYear()}`;
  }
  return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}, ${end.getFullYear()}`;
}

export function formatMonthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month]} ${year}`;
}

export function formatCurrency(amount: number, symbol: string = '$', showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `-${symbol}${formatted}`;
  if (showSign && amount > 0) return `+${symbol}${formatted}`;
  return `${symbol}${formatted}`;
}

export function formatCompactCurrency(amount: number, symbol: string = '$', showSign = false): string {
  const abs = Math.abs(amount);
  let formatted: string;
  if (abs >= 10000) {
    formatted = `${(abs / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  } else {
    formatted = Math.round(abs).toLocaleString('en-US');
  }
  if (amount < 0) return `-${symbol}${formatted}`;
  if (showSign && amount > 0) return `+${symbol}${formatted}`;
  return `${symbol}${formatted}`;
}
