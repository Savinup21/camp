// Week screen shadow overlay (shadow brief §6): the shadow cast by Camp's LIVE plan for one dated week —
// after check-in adjustments and one-week changes, logged sessions included (read, never changed).
// Free tier: the overlay is how the product explains itself, so it is never behind the paywall.
import { addDays } from '../engine/dates';
import { reason } from '../engine/reasons';
import { SPORT_NEEDS } from '../engine/groups';
import { groupsWithoutCleanDay } from '../engine/schedule';
import { computeShadows, liftingFromPlan, SHADOW_HOURS } from '../engine/shadow';
import type { PlannedSession, Reason, Sport, SportSession } from '../engine/types';
import type { ShadowSide } from '../ui/shadowLayout';
import { sessionWord } from '../ui/sportCopy';

export interface WeekShadowInput {
  /** This week's sessions (planned + logged). */
  sessions: readonly PlannedSession[];
  /** Last week's sessions: only its final 2 days can reach this week. */
  prevSessions: readonly PlannedSession[];
  /** This week's sport schedule, one-week changes applied. */
  sportSessions: readonly SportSession[];
  sport: Sport;
  /** Monday. */
  weekStart: string;
  /** This week's schedule was changed (one-week change) — picks the "this week" wording. */
  overridden: boolean;
}

export interface WeekShadow { side: ShadowSide; line: Reason | null }

export function weekShadow(i: WeekShadowInput): WeekShadow {
  const reach = addDays(i.weekStart, -SHADOW_HOURS / 24);
  const lifts = liftingFromPlan([...i.prevSessions.filter((s) => s.date >= reach && s.date < i.weekStart), ...i.sessions]);
  const analysis = computeShadows({ liftingSessions: lifts, sportSessions: i.sportSessions, sport: i.sport, fromDate: i.weekStart, days: 7 });
  const session = sessionWord(i.sport);
  let line: Reason | null = null;
  if (analysis.hardSessionsTotal > 0) {
    if (groupsWithoutCleanDay(i.sportSessions, SPORT_NEEDS[i.sport]).length > 0) line = reason(i.overridden ? 'shadow_none_possible_week' : 'shadow_none_possible', { session });
    // A shadow the planner didn't choose (logged extra session, the athlete's own call) — the per-session lines speak.
    else if (analysis.hardSessionsShadowed === 0) line = reason('shadow_clear', { session });
  }
  return { side: { lifts, analysis }, line };
}
