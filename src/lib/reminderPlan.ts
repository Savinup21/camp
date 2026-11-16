// Lifting-day reminders (D21) — the pure part: which days get one and what it says. Tested.
// Local notifications only; nothing leaves the phone.
import { addDays, weekdayOf } from '../engine/dates';
import type { PlannedSession, SportSession } from '../engine/types';
import { sessionTitle } from '../ui/labels';

export interface ReminderSpec { id: string; date: string; hour: number; minute: number; title: string; body: string }

export const DEFAULT_REMINDER_TIME = '17:00';
export const REMINDER_TIMES = ['07:00', '12:00', '17:00', '19:00'] as const;

export function parseTime(t: string | null | undefined): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t ?? '');
  if (!m) return null;
  const hour = Number(m[1]); const minute = Number(m[2]);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

/** "5pm", "7:30am". */
export function timeLabel(t: string): string {
  const p = parseTime(t);
  if (!p) return t;
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${h12}${p.minute ? `:${String(p.minute).padStart(2, '0')}` : ''}${p.hour < 12 ? 'am' : 'pm'}`;
}

/**
 * One reminder per lifting day in [today, today + days), at `time`, skipping any time already past.
 * `nowHm` is the current local time ("HH:MM") so today's reminder isn't scheduled in the past.
 */
export function reminderPlan(
  sessions: readonly PlannedSession[], sport: readonly SportSession[], time: string, today: string, nowHm: string, days = 7,
): ReminderSpec[] {
  const at = parseTime(time);
  if (!at) return [];
  const end = addDays(today, days - 1);
  const hardOn = (date: string) => sport.some((s) => s.intensity === 'hard' && s.weekday === weekdayOf(date));
  const seen = new Set<string>();
  const out: ReminderSpec[] = [];
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    if (s.date < today || s.date > end || seen.has(s.date)) continue;
    if (s.date === today && time <= nowHm) continue;
    seen.add(s.date);
    const tomorrowHard = hardOn(addDays(s.date, 1));
    out.push({
      id: `lift-${s.date}`, date: s.date, ...at,
      title: `${sessionTitle(s)} · ${s.minutes} min today`,
      body: tomorrowHard ? 'Hard training tomorrow, so legs stay light. Open Camp to start.' : 'Your session is ready. Open Camp to start.',
    });
  }
  return out;
}
