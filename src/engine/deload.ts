// Deloads (§4.8): every 4th week of a block outside camp, or early after 3+ rough check-ins in 7 days.
// Camp phases replace scheduled deloads (the taper is the deload). Season: off- and pre-season deload as usual;
// in- and post-season already run lower volume.
import { annotate } from './annotate';
import { addDays } from './dates';
import { reason } from './reasons';
import { readinessLevel, readinessScore } from './readiness';
import { DELOAD } from './templates';
import type { CheckIn, Phase, PlannedSession } from './types';

const DELOAD_PHASES: readonly Phase[] = ['general', 'off_season', 'pre_season'];

/** 0-based week index within the plan → is this the 4th week of its block? */
export function isDeloadWeek(weekIndex: number): boolean {
  return weekIndex % DELOAD.everyNthWeek === DELOAD.everyNthWeek - 1;
}

/** Amber/red check-ins in the 7 days ending on `date`. */
export function roughCheckIns(checkIns: readonly CheckIn[], date: string): number {
  const from = addDays(date, -(DELOAD.earlyWindowDays - 1));
  return checkIns.filter((c) => c.date >= from && c.date <= date && readinessLevel(readinessScore(c)) !== 'green').length;
}

/** Which deload applies to a session on `date`, if any. Only outside camp, never for recovery. */
export function deloadFor(
  s: Pick<PlannedSession, 'kind' | 'date'>, phase: Phase, weekIndex: number, checkIns: readonly CheckIn[],
): 'scheduled' | 'early' | null {
  if (!DELOAD_PHASES.includes(phase) || s.kind === 'recovery') return null;
  if (roughCheckIns(checkIns, addDays(s.date, -1)) >= DELOAD.earlyRoughCheckIns) return 'early';
  if (weekIndex > 0 && isDeloadWeek(weekIndex)) return 'scheduled';
  return null;
}

/** Volume −40% (min 1 set), RIR +2. Idempotent via the `deload` flag. */
export function applyDeload(s: PlannedSession, kind: 'scheduled' | 'early'): PlannedSession {
  if (s.deload) return s;
  const exercises = s.exercises.map((pe) => ({
    ...pe,
    sets: Math.max(1, Math.round(pe.sets * DELOAD.factor)),
    targetRir: pe.targetRir + DELOAD.rirPlus,
  }));
  const adj = kind === 'scheduled' ? 'deload_scheduled' : 'deload_early';
  return { ...annotate({ ...s, exercises }, adj, reason(adj)), deload: kind };
}
