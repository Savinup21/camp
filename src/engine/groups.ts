// Fatigue groups (spec 2026-11-16): which lifts tire which body parts, which planned exercises actually do,
// and how to make a session lighter for given groups. Pure and deterministic.
import { GROUP_NOUN, SPORT_NEEDS } from './copy';
import { getExercise, isLoaded } from './select';
import { goalOf, prescribe } from './sessions';
import type { Exercise, FatigueGroup, PlannedExercise, PlannedSession, Profile } from './types';

export { GROUP_NOUN, SPORT_NEEDS };

/** The movements every athlete keeps heavy at least once a week (spec §3.5). */
export const MAIN_GROUPS: readonly FatigueGroup[] = ['legs', 'press', 'pull'];

/**
 * Groups this exercise CAN load heavily (§3.1, §5a.2). Strength work only: accessories, power, mobility and
 * recovery never cast. Legs keep today's rule exactly (`lowerBodyHeavy`); press needs external load; pulls count
 * bodyweight (a pull-up is heavy for most); grip comes from heavy hinges and pulls, never from carries/grip
 * accessories; neck never (neck work is isometric-only under safety).
 */
export function heavyCapable(ex: Exercise): FatigueGroup[] {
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
    return { ...light, role: 'endurance' as const };
  });
  return changed ? { ...s, exercises } : s;
}

/** "heavy pressing and heavy pulling". */
export function groupPhrase(gs: readonly FatigueGroup[]): string {
  return gs.map((g) => GROUP_NOUN[g]).join(' and ');
}
