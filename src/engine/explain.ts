// Camp 2.0 §5: one structured explanation per recommendation, built from the engine's own reason codes (reasons.ts
// owns the copy). Pure and deterministic. It adds no rule: it only reports what the planner and check-in already did.
import { addDays, weekdayOf } from './dates';
import { say } from './reasons';
import type { AdjustmentReason, Intensity, PlannedSession, ReasonCode, SportSession } from './types';

/** What happened to the session: unchanged, changed in place (lighter / swapped), or a different session on this day. */
export type ChangeKind = 'none' | 'modified' | 'rescheduled';

export interface SessionExplanation {
  sessionId: string;
  /** The primary reason code (reasons[0]) and its sentence. */
  code: ReasonCode | null;
  reason: string;
  /** The sport session this lift is planned around: same day or the next day, hardest first. */
  relatedSport: { date: string; intensity: Intensity; sameDay: boolean } | null;
  /** True when a hard sport session sits the same day or the next day (the conflict the plan works around). */
  conflict: boolean;
  change: ChangeKind;
  /** The adjustments behind `change`, in the order they were applied. */
  adjustments: AdjustmentReason[];
}

/** Codes where the planner put a different session on the day than the split asked for. */
const RESCHEDULE: ReadonlySet<AdjustmentReason> = new Set<AdjustmentReason>(['schedule_conflict', 'very_low_readiness', 'sharp_pain', 'post_event']);
const RANK: Record<Intensity, number> = { hard: 0, varies: 1, moderate: 2, technical: 3 };

export function changeKind(adjustedBy: readonly AdjustmentReason[] = []): ChangeKind {
  if (adjustedBy.length === 0) return 'none';
  return adjustedBy.some((a) => RESCHEDULE.has(a)) ? 'rescheduled' : 'modified';
}

/** `sport` = the week's sport sessions with one-week changes already applied. */
export function explainSession(s: PlannedSession, sport: readonly SportSession[]): SessionExplanation {
  const wd = weekdayOf(s.date);
  const next = (wd + 1) % 7;
  const pick = (d: number) => sport.filter((x) => x.weekday === d).sort((a, b) => RANK[a.intensity] - RANK[b.intensity])[0];
  const today = pick(wd);
  const tomorrow = pick(next);
  // The harder of the two days wins; same day on a tie.
  const rel = today && (!tomorrow || RANK[today.intensity] <= RANK[tomorrow.intensity])
    ? { date: s.date, intensity: today.intensity, sameDay: true }
    : tomorrow ? { date: addDays(s.date, 1), intensity: tomorrow.intensity, sameDay: false } : null;
  const adjustments = [...(s.adjustedBy ?? [])];
  return {
    sessionId: s.id,
    code: s.reasons[0]?.code ?? null,
    reason: s.reasons[0] ? say(s.reasons[0]) : s.why,
    relatedSport: rel,
    conflict: !!rel && rel.intensity === 'hard',
    change: changeKind(adjustments),
    adjustments,
  };
}
