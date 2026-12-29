// Camp 2.0 §4: what should I do today? The Today overview — status, the next sport session, this week's strip and
// the progress snapshot. Pure → tested. No streaks, no "make up a missed session": a missed lift just stays missed.
import { addDays, applyOverrides, startOfWeek, weekdayOf } from '../engine';
import type { Intensity, PlannedSession, SessionKind, SportSession, WeekOverride } from '../engine/types';

export type TodayStatus = 'starting_soon' | 'done' | 'pain' | 'recovery' | 'adjusted' | 'on_track' | 'rest';

export const STATUS_LABEL: Record<TodayStatus, string> = {
  starting_soon: 'Starting soon', done: 'Done for today', pain: 'Adjusted for pain', recovery: 'Recovery day',
  adjusted: 'Adjusted today', on_track: 'On track', rest: 'Rest day',
};

export function todayStatus(o: { started: boolean; session: PlannedSession | null; completed: boolean }): TodayStatus {
  if (!o.started) return 'starting_soon';
  if (o.completed) return 'done';
  if (!o.session) return 'rest';
  const by = o.session.adjustedBy ?? [];
  if (by.includes('sharp_pain') || by.includes('pain')) return 'pain';
  if (by.includes('very_low_readiness')) return 'recovery';
  if (by.some((r) => r === 'low_readiness' || r === 'hard_training_soon' || r === 'hard_sport_today' || r === 'lift_before_training')) return 'adjusted';
  return 'on_track';
}

export interface NextSport { date: string; when: string; intensity: Intensity; timeOfDay: 'am' | 'pm' }

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const RANK: Record<Intensity, number> = { hard: 0, varies: 1, moderate: 2, technical: 3 };

/** The next sport session from today on (14 days), one-week changes applied. Several on a day → the hardest. */
export function nextSportSession(recurring: readonly SportSession[], overrides: readonly WeekOverride[], today: string, loggedToday = false): NextSport | null {
  for (let i = loggedToday ? 1 : 0; i < 14; i++) {
    const date = addDays(today, i);
    const wd = weekdayOf(date);
    const day = applyOverrides(recurring, overrides, startOfWeek(date)).filter((s) => s.weekday === wd).sort((a, b) => RANK[a.intensity] - RANK[b.intensity]);
    if (day[0]) return { date, when: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAY[wd], intensity: day[0].intensity, timeOfDay: day[0].timeOfDay };
  }
  return null;
}

export interface StripDay { date: string; letter: string; today: boolean; lift: SessionKind | null; done: boolean; sport: Intensity | null }

/** Mon–Sun: the lift (if any), done or not, and the hardest sport session that day. */
export function weekStrip(o: { weekStart: string; today: string; sessions: readonly PlannedSession[]; sport: readonly SportSession[]; doneDates: readonly string[] }): StripDay[] {
  return [0, 1, 2, 3, 4, 5, 6].map((d) => {
    const date = addDays(o.weekStart, d);
    const sport = o.sport.filter((s) => s.weekday === d).sort((a, b) => RANK[a.intensity] - RANK[b.intensity])[0];
    return {
      date, letter: 'MTWTFSS'[d]!, today: date === o.today,
      lift: o.sessions.find((s) => s.date === date)?.kind ?? null,
      done: o.doneDates.includes(date),
      sport: sport?.intensity ?? null,
    };
  });
}

/** "2 / 3 completed strength sessions": finished planned lifts this week against the lifts planned this week. */
export function weekProgress(sessions: readonly PlannedSession[], finished: readonly { date: string; extra?: boolean }[]): { done: number; planned: number } {
  const dates = new Set(sessions.map((s) => s.date));
  const done = new Set(finished.filter((w) => !w.extra && dates.has(w.date)).map((w) => w.date)).size;
  return { done, planned: sessions.length };
}
