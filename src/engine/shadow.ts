// Shadow timeline: heavy leg work casts a fatigue "shadow" forward in time over fight training.
// A SCHEDULING HEURISTIC, not a measurement of the athlete's body — copy must never imply otherwise.
// Pure and deterministic: same inputs → identical ShadowAnalysis. Works for Camp's plan and the athlete's
// prior (pre-Camp) lifting alike; neither is ever fed back into generatePlan.
import { SESSION_HOUR, UNKNOWN_HOUR } from './clock';
import { SESSION_WORD } from './copy';
import { addDays, daysBetween, weekdayOf } from './dates';
import { reason } from './reasons';
import { groupPhrase, heavyGroups, SPORT_NEEDS } from './groups';
import type { FatigueGroup, Intensity, PlannedSession, PriorLiftingDay, Reason, ReasonCode, Sport, SportSession } from './types';

/** Clock assumptions live in clock.ts (also used by placement copy). */
export { SESSION_HOUR, UNKNOWN_HOUR };

// ---------- Shadow shape ----------

/** Full shadow for this many hours after the lift starts… */
export const SHADOW_FULL_HOURS = 24;
/** …then a linear fade to nothing at this many hours (matches the engine's heavy-leg spacing rule). */
export const SHADOW_HOURS = 48;

/** How much of the shadow each kind of session feels. 'varies' is unknown in advance → treated like moderate. */
export const INTENSITY_WEIGHT: Record<Intensity, number> = { hard: 1, moderate: 0.5, varies: 0.5, technical: 0 };

export const SEVERE_AT = 0.6;
export const MODERATE_AT = 0.2;

export type ShadowSeverity = 'severe' | 'moderate' | 'none';

/** Shadow intensity `hours` after the lift started: 1 for [0, 24], linear to 0 across (24, 48), 0 from 48 on. */
export function shadowAt(hours: number): number {
  if (hours < 0 || hours >= SHADOW_HOURS) return 0;
  if (hours <= SHADOW_FULL_HOURS) return 1;
  return 1 - (hours - SHADOW_FULL_HOURS) / (SHADOW_HOURS - SHADOW_FULL_HOURS);
}

export function severityOf(impact: number): ShadowSeverity {
  if (impact >= SEVERE_AT) return 'severe';
  if (impact >= MODERATE_AT) return 'moderate';
  return 'none';
}

// ---------- API ----------

/** Anything that lifts on a date, with the groups it loads heavily (as prescribed, or as the athlete told us). */
export interface ShadowSource {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  heavy: FatigueGroup[];
  timeOfDay?: 'am' | 'pm';
}

export interface ShadowSpan {
  sourceSessionId: string;
  /** Local wall-clock time, no zone: "YYYY-MM-DDTHH:00". Hours are wall-clock, so DST never moves a shadow. */
  startsAt: string;
  /** startsAt + 48h. */
  endsAt: string;
}

export interface ShadowConflict {
  /** The recurring sport session's id. Recurring ids repeat each week — `date` makes the occurrence unique. */
  sportSessionId: string;
  date: string;
  intensity: Intensity;
  sourceSessionId: string;
  /** Hours from the lift's start to the sport session's start. */
  hoursAfter: number;
  /** 0..1 */
  impact: number;
  severity: 'moderate' | 'severe';
  /**
   * The only shadow comes from an untimed lift on the same day as evening training: they may lift after it (fine)
   * or before it. Shown as a warning, never counted in hardSessionsShadowed — the headline must not overstate.
   */
  orderUnknown: boolean;
  /** The groups through which this session is shadowed: the source's heavy groups that the sport needs. */
  groups: FatigueGroup[];
  reason: Reason;
}

export interface ShadowAnalysis {
  spans: ShadowSpan[];
  /** One per shadowed sport session (the strongest shadow on it), in time order. Includes moderate/varies warnings. */
  conflicts: ShadowConflict[];
  /** Sport sessions with intensity 'hard' in range. 'varies' never counts — the headline claim stays exact. */
  hardSessionsTotal: number;
  /** Of those, how many sit under a shadow of severity ≥ moderate. */
  hardSessionsShadowed: number;
}

export interface ShadowInput {
  /** Every lift that could cast into the range — include the 2 days before `fromDate`. */
  liftingSessions: readonly ShadowSource[];
  /** The weekly sport schedule (with any one-week changes already applied by the caller). */
  sportSessions: readonly SportSession[];
  /** For the athlete's own session word in reason copy. */
  sport: Sport;
  fromDate: string;
  /**
   * Number of days in range: fromDate … fromDate + days - 1 (7 = one week).
   * Note: generatePlan's `horizonDays` is NOT a count (6 = seven days); this one is.
   */
  days: number;
}

const hourOf = (t: 'am' | 'pm' | undefined): number => (t ? SESSION_HOUR[t] : UNKNOWN_HOUR);
const stamp = (date: string, hour: number): string => `${date}T${String(hour).padStart(2, '0')}:00`;

export function computeShadows(input: ShadowInput): ShadowAnalysis {
  const session = SESSION_WORD[input.sport];
  const needs = SPORT_NEEDS[input.sport];
  // A lift casts on a session only through groups that sport needs fresh (spec 2026-11-16 §3.6).
  const heavy = input.liftingSessions
    .map((l) => ({ ...l, hour: hourOf(l.timeOfDay), hits: l.heavy.filter((g) => needs.includes(g)).sort() }))
    .filter((l) => l.hits.length > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour || a.id.localeCompare(b.id));

  const spans: ShadowSpan[] = heavy.map((l) => ({
    sourceSessionId: l.id,
    startsAt: stamp(l.date, l.hour),
    endsAt: stamp(addDays(l.date, SHADOW_HOURS / 24), l.hour),
  }));

  const conflicts: ShadowConflict[] = [];
  let hardSessionsTotal = 0;
  let hardSessionsShadowed = 0;
  for (let i = 0; i < input.days; i++) {
    const date = addDays(input.fromDate, i);
    const day = input.sportSessions
      .filter((s) => s.weekday === weekdayOf(date))
      .sort((a, b) => SESSION_HOUR[a.timeOfDay] - SESSION_HOUR[b.timeOfDay] || a.id.localeCompare(b.id));
    for (const s of day) {
      if (s.intensity === 'hard') hardSessionsTotal++;
      const weight = INTENSITY_WEIGHT[s.intensity];
      if (weight === 0) continue;
      const sportHour = SESSION_HOUR[s.timeOfDay];
      // Strongest shadow wins; on a tie a known-order lift beats an unknown-order one, then the earliest lift.
      let best: { id: string; hours: number; impact: number; unknown: boolean; groups: FatigueGroup[] } | undefined;
      for (const l of heavy) {
        const hours = daysBetween(l.date, date) * 24 + sportHour - l.hour;
        // Medium sessions are protected the same day and the day before only (§3.3): no warning past 24h.
        if (s.intensity !== 'hard' && hours > SHADOW_FULL_HOURS) continue;
        const impact = shadowAt(hours) * weight;
        const unknown = l.timeOfDay === undefined && l.date === date;
        if (impact > 0 && (!best || impact > best.impact || (impact === best.impact && best.unknown && !unknown))) {
          best = { id: l.id, hours, impact, unknown, groups: l.hits };
        }
      }
      if (!best) continue;
      const severity = severityOf(best.impact);
      if (severity === 'none') continue;
      if (s.intensity === 'hard' && !best.unknown) hardSessionsShadowed++;
      conflicts.push({
        sportSessionId: s.id, date, intensity: s.intensity, sourceSessionId: best.id, hoursAfter: best.hours,
        impact: best.impact, severity, orderUnknown: best.unknown, groups: best.groups,
        reason: best.unknown ? reason('shadow_same_day', { session, what: groupPhrase(best.groups) })
          : severity === 'severe' ? reason('shadow_severe', { hours: best.hours, session, what: groupPhrase(best.groups) })
            : reason('shadow_moderate', { session, what: groupPhrase(best.groups) }),
      });
    }
  }
  return { spans, conflicts, hardSessionsTotal, hardSessionsShadowed };
}

// ---------- Adapters ----------

/** Camp's own plan → shadow sources. Heavy legs comes from the exercises actually prescribed. */
export function liftingFromPlan(sessions: readonly PlannedSession[]): ShadowSource[] {
  return sessions.map((s) => ({ id: s.id, date: s.date, heavy: heavyGroups(s) }));
}

/**
 * The athlete's prior weekly lifting → dated sources covering the range plus the 2 days before it,
 * so a recurring Sunday leg day shadows the Monday of the range.
 */
export function liftingFromPrior(prior: readonly PriorLiftingDay[], fromDate: string, days: number): ShadowSource[] {
  const out: ShadowSource[] = [];
  const lookBack = SHADOW_HOURS / 24;
  for (let i = -lookBack; i < days; i++) {
    const date = addDays(fromDate, i);
    const p = prior.find((x) => x.day === weekdayOf(date));
    if (p) out.push({ id: `prior-${date}`, date, heavy: p.heavyLegs ? ['legs'] : [] }); // replaced by day types (Task 8)
  }
  return out;
}

/** Every reason code the shadow feature uses — rendered for every sport in tests. */
export const SHADOW_REASON_CODES: readonly ReasonCode[] = [
  'shadow_severe', 'shadow_moderate', 'shadow_same_day', 'shadow_clear', 'shadow_moved', 'shadow_removed',
  'shadow_none_possible', 'shadow_none_possible_week',
];
