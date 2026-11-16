// Weekly recap (B3): last week's sessions, what the plan changed and why, and this week at a glance.
// Built ONLY from stored sessions and their reason codes — the UI never invents an explanation. Pure → tested.
// Coach voice, no shaming: 0 done → "New week. Here's the plan."
import { say } from '../engine/reasons';
import type { PlannedSession, ReasonCode, SportSession, Weekday } from '../engine/types';
import { weekdayOf } from '../engine/dates';

/** Reason codes that mean "the plan changed something for you" (placement + adjustments), not routine notes. */
const CHANGE_CODES = new Set<ReasonCode>([
  'heavy_before_hard', 'light_before_hard', 'upper_day', 'schedule_conflict', 'schedule_conflict_light', 'many_hard_days',
  'low_readiness', 'very_low_readiness', 'sharp_pain', 'pain_region', 'hard_training_soon', 'lift_before_training',
  'hard_sport_today', 'deload_scheduled', 'deload_early', 'safety_heavy_legs', 'safety_weekly_cap', 'chosen_today',
] as ReasonCode[]);

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface RecapInput {
  /** Last week's sessions as they ran (logged runs, else as planned). */
  lastWeek: readonly PlannedSession[];
  /** Finished, non-extra lifts last week. */
  doneLastWeek: number;
  /** This week's planned lifting sessions. */
  thisWeek: readonly PlannedSession[];
  /** This week's fight training (after one-week changes). */
  sport: readonly SportSession[];
  /** "sparring", "rolling"… */
  sessionWord: string;
}

export interface Recap {
  headline: string;
  changes: string[];
  liftDays: string;
  hardDays: string | null;
}

const dayList = (days: Weekday[]) => [...new Set(days)].sort((a, b) => a - b).map((d) => DAY[d]).join(', ');

export function buildRecap(i: RecapInput): Recap {
  const planned = i.lastWeek.filter((s) => s.origin !== 'custom').length;
  const headline = i.doneLastWeek === 0
    ? 'New week. Here’s the plan.'
    : `${i.doneLastWeek} of ${Math.max(planned, i.doneLastWeek)} sessions done last week.`;

  const seen = new Set<string>();
  const changes: string[] = [];
  for (const s of [...i.lastWeek].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const r of s.reasons) {
      if (!CHANGE_CODES.has(r.code) || seen.has(r.code)) continue;
      seen.add(r.code);
      changes.push(say(r));
      if (changes.length === 3) break;
    }
    if (changes.length === 3) break;
  }

  const lift = dayList(i.thisWeek.map((s) => weekdayOf(s.date)));
  const hard = dayList(i.sport.filter((s) => s.intensity === 'hard').map((s) => s.weekday));
  return {
    headline,
    changes,
    liftDays: lift ? `Lifting: ${lift}` : 'No lifting planned this week',
    hardDays: hard ? `Hard ${i.sessionWord}: ${hard}` : null,
  };
}
