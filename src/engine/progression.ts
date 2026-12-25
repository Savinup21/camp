// Load suggestions from logged history. Double progression, no 1RM testing.
import { hardApplies } from './hard';
import { parseReps, topReps } from './reps';
import { getExercise, isLoaded } from './select';
import type { AgeBand, Exercise, LoggedSet, PlannedExercise, PlannedSession, Profile, Units } from './types';

const LOWER: readonly Exercise['pattern'][] = ['hinge', 'squat', 'lunge'];
/** Smallest load step per unit (plates / common dumbbell jumps). */
export const ROUND_STEP: Record<Units, number> = { kg: 2.5, lb: 5 };
const INCREMENT: Record<Units, { lower: number; upper: number }> = {
  kg: { lower: 5, upper: 2.5 },
  lb: { lower: 10, upper: 5 },
};
const DELOAD_FACTOR = 0.925; // −7.5%, inside the 5–10% band

export function increment(ex: Exercise, units: Units): number {
  return LOWER.includes(ex.pattern) ? INCREMENT[units].lower : INCREMENT[units].upper;
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** Common fixed dumbbell pairs (per hand). Dumbbells step to the next pair, not by plates (§4.8). */
export const DUMBBELL_PAIRS: Record<Units, readonly number[]> = {
  kg: [2, 4, 6, 8, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 37.5, 40, 42.5, 45, 50],
  lb: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100],
};

const isDumbbell = (ex: Exercise): boolean => ex.equipment.includes('dumbbells') && !ex.equipment.some((q) => q === 'barbell' || q === 'trap_bar');

export function nextPair(load: number, units: Units): number {
  return DUMBBELL_PAIRS[units].find((w) => w > load) ?? load + ROUND_STEP[units];
}

export function prevPair(load: number, units: Units): number | undefined {
  return [...DUMBBELL_PAIRS[units]].reverse().find((w) => w < load);
}

/** Logged working sets for one exercise, grouped per session, oldest first. Warm-ups never drive progression. */
export function historyFor(exerciseId: string, logs: readonly LoggedSet[]): LoggedSet[][] {
  const bySession = new Map<string, LoggedSet[]>();
  for (const s of logs) {
    if (s.exerciseId !== exerciseId || s.kind === 'warmup') continue;
    bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
  }
  const first = (g: LoggedSet[]) => g.reduce((m, s) => (s.completedAt < m ? s.completedAt : m), g[0].completedAt);
  return [...bySession.values()]
    .map((g) => [...g].sort((a, b) => a.setIndex - b.setIndex))
    .sort((a, b) => (first(a) < first(b) ? -1 : first(a) > first(b) ? 1 : 0));
}

export function topLoad(sets: readonly LoggedSet[]): number {
  return sets.reduce((m, s) => Math.max(m, s.load ?? 0), 0);
}

/** Every set hit the top of the range with at least the target RIR left. */
export function hitTop(sets: readonly LoggedSet[], planned: PlannedExercise): boolean {
  const top = topReps(planned.reps);
  if (top === undefined) return false;
  return sets.every((s) => s.reps >= top && s.rir !== undefined && s.rir >= planned.targetRir);
}

/** Logged RIR 2+ below target in each of the last two sessions. */
export function tooHard(lastTwo: readonly LoggedSet[][], targetRir: number): boolean {
  if (lastTwo.length < 2) return false;
  return lastTwo.every((sets) => sets.some((s) => s.rir !== undefined && s.rir <= targetRir - 2));
}

export function suggestLoad(
  ex: Exercise, planned: PlannedExercise, logs: readonly LoggedSet[], units: Units, fast = false,
): number | undefined {
  const history = historyFor(ex.id, logs).filter((g) => topLoad(g) > 0);
  if (history.length === 0) return undefined;
  const last = history[history.length - 1];
  const top = topLoad(last);
  const step = ROUND_STEP[units];
  const db = isDumbbell(ex);
  if (tooHard(history.slice(-2), planned.targetRir)) {
    if (db) return prevPair(roundTo(top * DELOAD_FACTOR, 0.5) + 0.001, units);
    const reduced = Math.min(roundTo(top * DELOAD_FACTOR, step), top - step);
    return reduced > 0 ? reduced : undefined;
  }
  // Hard mode steps twice when the top of the range is hit.
  if (hitTop(last, planned)) return db ? (fast ? nextPair(nextPair(top, units), units) : nextPair(top, units)) : top + (fast ? 2 : 1) * increment(ex, units);
  return top;
}

function progressable(ex: Exercise, pe: PlannedExercise): boolean {
  return isLoaded(ex) && ex.type === 'strength' && parseReps(pe.reps).unit === 'reps';
}

export function applyProgression(session: PlannedSession, logs: readonly LoggedSet[], profile: Profile): PlannedSession {
  const exercises = session.exercises.map((pe) => {
    const ex = getExercise(pe.exerciseId);
    if (!progressable(ex, pe)) return pe;
    const load = suggestLoad(ex, pe, logs, profile.units, hardApplies(profile, session.phase, session.kind));
    return load === undefined ? pe : { ...pe, suggestedLoad: load };
  });
  return { ...session, exercises };
}

/** UI hint when there's no suggested load yet. */
export function loadHint(pe: PlannedExercise): string | undefined {
  const ex = getExercise(pe.exerciseId);
  if (pe.suggestedLoad !== undefined || !progressable(ex, pe)) return undefined;
  return `Pick a weight you could do for ${pe.targetRir} more rep${pe.targetRir === 1 ? '' : 's'}.`;
}

/** Epley estimate — history display only, adults only. Never a test. */
export function estimate1RM(load: number, reps: number, ageBand: AgeBand): number | undefined {
  if (ageBand !== '18_plus' || reps <= 0 || load <= 0) return undefined;
  return Math.round(load * (1 + reps / 30) * 10) / 10;
}

/** Top-set load per session for the history chart. */
export function topSetHistory(exerciseId: string, logs: readonly LoggedSet[]): { date: string; load: number }[] {
  return historyFor(exerciseId, logs)
    .map((g) => ({ date: g[0].completedAt.slice(0, 10), load: topLoad(g) }))
    .filter((p) => p.load > 0);
}
