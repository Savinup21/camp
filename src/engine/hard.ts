// Hard intensity (Pro): closer to failure, +1 set on main lifts, up to 2 extra accessories, shorter accessory rest,
// faster load steps. Never on recovery sessions, deload weeks, taper or fight week, and never for 13–15.
import { parseReps } from './reps';
import { getExercise } from './select';
import type { Role } from './templates';
import type { Phase, PlannedExercise, Profile, SessionKind } from './types';

export const HARD = {
  mainExtraSets: 1,
  restCut: 0.7,
  extraAccessorySlots: 2,
  rir: { main: 1, secondary: 1, accessory: 0, newLifter: 1 } as Partial<Record<Role | 'newLifter', number>>,
} as const;

const MAX_SETS = 6;
const MIN_REST = 30;
const NO_HARD_PHASES: readonly Phase[] = ['taper', 'fight_week', 'recovery', 'in_season', 'post_season'];

export function hardApplies(profile: Pick<Profile, 'intensity' | 'ageBand'>, phase: Phase, kind: SessionKind): boolean {
  return profile.intensity === 'hard' && profile.ageBand !== '13_15' && !NO_HARD_PHASES.includes(phase) && kind !== 'recovery';
}

export function applyHard(pe: PlannedExercise & { role?: Role }, profile: Pick<Profile, 'experience'>): PlannedExercise {
  // Neck work is never pushed harder; RIR means nothing on timed holds.
  if (getExercise(pe.exerciseId).pattern === 'neck') return pe;
  const role = pe.role;
  const want = profile.experience === 'new' ? HARD.rir.newLifter : role ? HARD.rir[role] : undefined;
  const reps = parseReps(pe.reps).unit === 'reps';
  const targetRir = want === undefined || !reps ? pe.targetRir : Math.min(pe.targetRir, want);
  const sets = role === 'main' ? Math.min(MAX_SETS, pe.sets + HARD.mainExtraSets) : pe.sets;
  const restSec = role === 'accessory' ? Math.max(MIN_REST, Math.round((pe.restSec * HARD.restCut) / 5) * 5) : pe.restSec;
  return { ...pe, sets, targetRir, restSec };
}
