// Fatigue groups (spec 2026-11-16): which lifts tire which body parts, which planned exercises actually do,
// and how to make a session lighter for given groups. Pure and deterministic.
import { GROUP_NOUN, SPORT_NEEDS } from './copy';
import { getExercise, isLoaded } from './select';
import { goalOf, prescribe } from './sessions';
import type { Exercise, FatigueGroup, PlannedExercise, PlannedSession, PriorDayType, Profile } from './types';

export { GROUP_NOUN, SPORT_NEEDS };

/** A prior-lifting day type → the groups it loads when heavy (spec §3.7). "Legs" isn't assumed to add grip. */
export const PRIOR_GROUPS: Record<PriorDayType, FatigueGroup[]> = {
  legs: ['legs'],
  push: ['press'],
  pull: ['grip', 'pull'],
  full: ['legs', 'press', 'pull'],
};

/** The movements every athlete keeps heavy at least once a week (spec §3.5). */
export const MAIN_GROUPS: readonly FatigueGroup[] = ['legs', 'press', 'pull'];

/**
 * Groups this exercise CAN load heavily (§3.1, §5a.2). Strength work only: accessories, power, mobility and
 * recovery never cast. Legs keep today's rule exactly (`lowerBodyHeavy`); press needs external load; pulls count
 * bodyweight (a pull-up is heavy for most); grip comes from heavy hinges and pulls, never from carries/grip
 * accessories; neck never (neck work is isometric-only under safety).
 */
const CAPABLE = new Map<string, FatigueGroup[]>();
export function heavyCapable(ex: Exercise): FatigueGroup[] {
  const hit = CAPABLE.get(ex.id);
  if (hit) return hit;
  const groups = computeCapable(ex);
  CAPABLE.set(ex.id, groups);
  return groups;
}

function computeCapable(ex: Exercise): FatigueGroup[] {
  if (ex.type !== 'strength') return [];
  const out = new Set<FatigueGroup>();
  if (ex.lowerBodyHeavy) out.add('legs');
  if ((ex.pattern === 'push_h' || ex.pattern === 'push_v') && isLoaded(ex)) out.add('press');
  const pulls = ex.pattern === 'pull_h' || ex.pattern === 'pull_v';
  if (pulls) out.add('pull');
  if (pulls || (ex.pattern === 'hinge' && ex.lowerBodyHeavy)) out.add('grip');
  return [...out].sort();
}

/** Prescribed as strength work (§5a.1). Rows saved before roles existed count — the conservative read. */
export function castsHeavy(pe: PlannedExercise): boolean {
  return pe.role === undefined || pe.role === 'main' || pe.role === 'secondary';
}

const castsOn = (pe: PlannedExercise): FatigueGroup[] => (pe.skipped || !castsHeavy(pe) ? [] : heavyCapable(getExercise(pe.exerciseId)));

/** Groups this planned session loads heavily: sorted, no duplicates. */
export function heavyGroups(s: PlannedSession): FatigueGroup[] {
  return [...new Set(s.exercises.flatMap(castsOn))].sort();
}

/**
 * Keep the movement, make it light: every exercise that casts heavy on one of `groups` is re-prescribed as
 * endurance work (same exercise, lighter rx, role 'endurance'). Nothing is removed. Unchanged → the same object.
 */
export function lightenGroups(s: PlannedSession, groups: readonly FatigueGroup[], profile: Profile): PlannedSession {
  if (groups.length === 0) return s;
  let changed = false;
  const exercises = s.exercises.map((pe) => {
    if (!castsOn(pe).some((g) => groups.includes(g))) return pe;
    changed = true;
    const light = prescribe('endurance', s.phase, s.kind, getExercise(pe.exerciseId), goalOf(profile));
    // Light means lighter: never more sets or fewer reps in reserve than the (deloaded / tapered / amber) original.
    return { ...light, sets: Math.min(pe.sets, light.sets), targetRir: Math.max(pe.targetRir, light.targetRir), role: 'endurance' as const };
  });
  return changed ? { ...s, exercises } : s;
}

const PHRASE_ORDER: readonly FatigueGroup[] = ['legs', 'press', 'pull', 'grip', 'neck'];
/** What follows "heavy " for each group; neck work is never "heavy". */
const AFTER_HEAVY: Partial<Record<FatigueGroup, string>> = { legs: 'legs', press: 'pressing', pull: 'pulling', grip: 'grip work' };

/** "heavy pressing, pulling and grip work" — fixed order, "heavy" said once; neck work joins as itself. */
export function groupPhrase(gs: readonly FatigueGroup[]): string {
  const ordered = PHRASE_ORDER.filter((g) => gs.includes(g));
  const heavy = ordered.flatMap((g) => (AFTER_HEAVY[g] ? [AFTER_HEAVY[g] as string] : []));
  const parts = [...(heavy.length ? [`heavy ${heavy[0]}`, ...heavy.slice(1)] : []), ...(ordered.includes('neck') ? [GROUP_NOUN.neck] : [])];
  return parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
