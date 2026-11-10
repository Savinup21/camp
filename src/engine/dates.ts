import type { Weekday } from './types';

const DAY_MS = 86_400_000;

export const WEEKDAY_NAMES = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
] as const;

/** Parse YYYY-MM-DD (time part ignored) to a UTC midnight timestamp. */
export function toUtc(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  return fromUtc(toUtc(iso) + n * DAY_MS);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayOf(iso: string): Weekday {
  return ((new Date(toUtc(iso)).getUTCDay() + 6) % 7) as Weekday;
}

export function startOfWeek(iso: string): string {
  return addDays(iso, -weekdayOf(iso));
}

/** 0-based number of whole weeks from the week containing `start` to the week containing `date`. */
export function weekIndexFor(start: string, date: string): number {
  return Math.max(0, Math.floor(daysBetween(startOfWeek(start), startOfWeek(date)) / 7));
}
