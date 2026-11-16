// Plan hooks: the engine does the thinking; these just feed it app data.
import { useMemo } from 'react';
import {
  addDays, restDayReason, say, startOfWeek, weekdayOf,
  type CheckIn, type PlannedSession, type SportSession,
} from '../engine';
import { localToday } from '../lib/ids';
import { longDate } from '../ui/labels';
import { useApp, type AppData } from './AppData';
import { usePro } from '../purchases/ProProvider';
import { checkInFor, planWeek, type AdjustMode, type WeekPlan } from './planCore';

export { isFreeWeek, planWeek, type WeekPlan } from './planCore';

/** Pro gets every check-in adjustment; free keeps the safety ones (pain, red days) — except in the free week,
 *  where planWeek upgrades to 'full' (effectiveMode). */
export function useAdjustMode(): AdjustMode {
  return usePro().pro ? 'full' : 'safety';
}

export function useWeek(weekStart: string): WeekPlan | null {
  const { data } = useApp();
  const mode = useAdjustMode();
  const today = localToday();
  return useMemo(() => planWeek(data, weekStart, mode, today), [data, weekStart, mode, today]);
}

export interface TodayPlan {
  date: string;
  week: WeekPlan;
  /** Adjusted by today's check-in, if any. */
  session: PlannedSession | null;
  /** Unadjusted session when the check-in changed it. */
  original: PlannedSession | null;
  checkIn: CheckIn | null;
  restReason: string;
  sportToday: SportSession[];
}

export function useToday(date: string = localToday()): TodayPlan | null {
  const week = useWeek(startOfWeek(date));
  const { data } = useApp();
  return useMemo(() => {
    if (!week || !data.profile) return null;
    const wd = weekdayOf(date);
    const start = data.profile.planStartDate;
    const session = week.sessions.find((s) => s.date === date) ?? null;
    return {
      date,
      week,
      session,
      original: session ? week.originals[session.id] ?? null : null,
      checkIn: checkInFor(data, date) ?? null,
      restReason: date < start
        ? `Your plan starts ${longDate(start, weekdayOf(start))}. Train as normal until then.`
        : say(restDayReason(wd, week.sport, data.profile)),
      sportToday: week.sport.filter((s) => s.weekday === wd),
    };
  }, [week, data, date]);
}

/** Find a planned (and check-in adjusted) session by id (`${date}-${kind}`) across its week. */
export function findPlanned(data: AppData, id: string, mode: AdjustMode): PlannedSession | null {
  const date = id.slice(0, 10);
  const week = planWeek(data, startOfWeek(date), mode, localToday());
  return week?.sessions.find((s) => s.id === id) ?? null;
}

export const nextWeek = (weekStart: string, n = 1) => addDays(weekStart, 7 * n);

/** The next planned lift after `after` (this week or next), with today's check-ins applied. */
export function nextSession(data: AppData, after: string, today: string = localToday()): PlannedSession | null {
  return [0, 1]
    .flatMap((n) => planWeek(data, addDays(startOfWeek(after), 7 * n), 'full', today)?.sessions ?? [])
    .find((s) => s.date > after) ?? null;
}
