// Off-plan sessions (D14): turn the athlete's own exercise list into a PlannedSession the rest of the app
// understands. Pure + deterministic. The kind is inferred so the planner still respects heavy-leg spacing.
import { LIBRARY } from './library';
import { getExercise, isLoaded } from './select';
import type { AgeBand, Exercise, Phase, PlannedExercise, PlannedSession, Profile, SessionKind } from './types';

const LOWER = new Set(['hinge', 'squat', 'lunge']);
const UPPER = new Set(['push_h', 'push_v', 'pull_h', 'pull_v']);

/** Heavy lower work → lower; upper only → upper; both → full body; nothing loaded → recovery; power only → power. */
export function inferKind(exerciseIds: readonly string[]): SessionKind {
  const ex = exerciseIds.map(getExercise);
  // Heavy legs = loaded lower-body strength work (a bodyweight squat doesn't need spacing from sparring).
  const lower = ex.some((e) => LOWER.has(e.pattern) && e.type === 'strength' && isLoaded(e));
  const upper = ex.some((e) => UPPER.has(e.pattern) && e.type !== 'recovery');
  if (lower && upper) return 'full_body';
  if (lower) return 'lower';
  if (upper) return 'upper';
  if (ex.some((e) => e.type === 'power')) return 'power';
  return 'recovery';
}

/** A sensible starting dose the athlete can change. */
export function defaultDose(e: Exercise): Pick<PlannedExercise, 'sets' | 'reps' | 'targetRir' | 'restSec'> {
  if (e.dose) return { sets: e.pattern === 'mobility' ? 2 : 3, reps: e.dose, targetRir: e.pattern === 'mobility' ? 4 : 2, restSec: 45 };
  if (e.type === 'power') return { sets: 3, reps: '3-5', targetRir: 3, restSec: 120 };
  if (e.type === 'strength') return { sets: 3, reps: '8-12', targetRir: 2, restSec: 120 };
  return { sets: 3, reps: '10-15', targetRir: 2, restSec: 60 };
}

export const customExercise = (id: string): PlannedExercise => ({ exerciseId: id, ...defaultDose(getExercise(id)) });

/** The session record for an off-plan workout. `id` must be unique (random), never the plan's `${date}-${kind}`. */
export function customSession(id: string, date: string, exercises: readonly PlannedExercise[], phase: Phase = 'general'): PlannedSession {
  return {
    id, date, kind: inferKind(exercises.map((e) => e.exerciseId)), phase, origin: 'custom', exercises: [...exercises],
    why: 'Your own session.', notes: [], reasons: [{ code: 'legacy_text', params: { text: 'Your own session.' } }],
    warmup: { minutes: 0, items: [] }, minutes: Math.max(10, exercises.reduce((n, e) => n + e.sets * 2, 0)),
  };
}

const AGE: Record<AgeBand, number> = { '13_15': 0, '16_17': 1, '18_plus': 2 };

/**
 * Exercise search for the picker over the whole library (curated + FormX, D11). The athlete is choosing, so
 * equipment isn't filtered (gyms vary); age bands are. Exercises they have equipment for come first.
 */
export function findExercises(athlete: Pick<Profile, 'ageBand' | 'equipment'>, query: string, exclude: readonly string[] = [], limit = 60): Exercise[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const owns = (e: Exercise) => e.equipment.every((q) => q === 'bodyweight' || athlete.equipment.includes(q));
  return LIBRARY
    .filter((e) => !exclude.includes(e.id) && AGE[athlete.ageBand] >= AGE[e.minAgeBand] && words.every((w) => e.name.toLowerCase().includes(w)))
    .sort((a, b) => Number(owns(b)) - Number(owns(a)))
    .slice(0, limit);
}
