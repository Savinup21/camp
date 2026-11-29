// Every week favourites (Pro): each favourite is placed once per calendar week, before the fatigue and safety passes,
// so heavy-leg rules and blocked groups still see it. Safety wins: when a later pass drops one, the session says why.
import { annotate } from './annotate';
import { heavyCapable } from './groups';
import { reason } from './reasons';
import { hasHeavyLegs, swapIn } from './safety';
import { ageAllows, getExercise, hasEquipment } from './select';
import { estimateMinutes, goalOf, prescribe, TRIM_ORDER } from './sessions';
import type { AdjustmentReason, Exercise, PlannedExercise, PlannedSession, Profile } from './types';

const known = (id: string): Exercise | undefined => { try { return getExercise(id); } catch { return undefined; } };

/** Why the athlete can't do it, or null when they can. */
function unavailable(ex: Exercise, profile: Profile): string | null {
  if (!ageAllows(profile.ageBand, ex.minAgeBand)) return 'not for your age group yet';
  if (!hasEquipment(ex, profile.equipment)) return 'needs equipment you don’t have';
  return null;
}

/** Sessions where safety has cut volume: a favourite may take a slot there (same dose), never add one. */
function reducedWhy(s: PlannedSession): string | null {
  if ((s.adjustedBy ?? []).some((a) => a === 'deload_scheduled' || a === 'deload_early')) return 'deload week';
  if (s.phase === 'taper') return 'taper week';
  if (s.phase === 'fight_week') return 'fight week';
  return null;
}

const sharedRegions = (s: PlannedSession, ex: Exercise) =>
  s.exercises.reduce((n, pe) => n + getExercise(pe.exerciseId).regions.filter((r) => ex.regions.includes(r)).length, 0);

/** Append `fav`, then trim other exercises (accessories first, never the favourite) while over the session's minutes. */
function append(s: PlannedSession, fav: Exercise, profile: Profile): PlannedSession {
  const pe: PlannedExercise = { ...prescribe('accessory', s.phase, s.kind, fav, goalOf(profile)), role: 'accessory' };
  let exercises = [...s.exercises, pe];
  const budget = Math.max(profile.sessionMinutes, estimateMinutes(s.exercises));
  while (estimateMinutes(exercises) > budget) {
    const victim = TRIM_ORDER.map((role) => exercises.map((e, i) => (e.role === role && e !== pe ? i : -1)).filter((i) => i >= 0).pop())
      .find((i) => i !== undefined);
    if (victim === undefined) break;
    exercises = exercises.filter((_, i) => i !== victim);
  }
  return { ...s, exercises };
}

/** Place each favourite not already in the week (built or logged) once. Unplaceable ones get a note on the week's first session. */
export function placeFavourites(sessions: PlannedSession[], profile: Profile, loggedThisWeek: readonly PlannedSession[]): PlannedSession[] {
  const favourites = profile.favourites ?? [];
  if (favourites.length === 0 || sessions.length === 0) return sessions;
  const never = profile.never ?? [];
  let out = [...sessions];
  const notes: ReturnType<typeof reason>[] = [];
  const inWeek = (id: string) => [...loggedThisWeek, ...out].some((s) => s.exercises.some((e) => e.exerciseId === id));
  for (const id of favourites) {
    const fav = known(id);
    if (!fav || never.includes(id) || inWeek(id)) continue;
    const why = unavailable(fav, profile);
    if (why) { notes.push(reason('favourite_unavailable', { what: fav.name, why })); continue; }
    const heavyLegs = heavyCapable(fav).includes('legs');
    const candidates = out
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s.origin === undefined && s.kind !== 'recovery' && (!heavyLegs || hasHeavyLegs(s)));
    if (candidates.length === 0) { notes.push(reason('favourite_skipped', { what: fav.name, why: 'no lifting day fits' })); continue; }
    // A matching slot: the first non-main exercise of the same pattern takes the favourite, keeping its role and dose.
    const slot = candidates.flatMap(({ s, i }) => s.exercises
      .map((pe, j) => ({ i, j, pe }))
      .filter(({ pe }) => pe.role !== 'main' && getExercise(pe.exerciseId).pattern === fav.pattern))[0];
    if (slot) {
      const s = out[slot.i];
      const exercises = s.exercises.map((pe, j) => (j === slot.j ? swapIn(pe, fav, getExercise(pe.exerciseId), true) : pe));
      out[slot.i] = { ...s, exercises };
      continue;
    }
    // Otherwise append to the session sharing the most body regions (ties: earliest date) — never to a reduced one.
    const open = candidates.filter(({ s }) => !reducedWhy(s));
    if (open.length === 0) { notes.push(reason('favourite_skipped', { what: fav.name, why: reducedWhy(candidates[0].s)! })); continue; }
    const best = [...open].sort((a, b) => sharedRegions(b.s, fav) - sharedRegions(a.s, fav) || (a.s.date < b.s.date ? -1 : a.s.date > b.s.date ? 1 : 0))[0];
    out[best.i] = append(best.s, fav, profile);
  }
  out = out.map((s) => ({ ...s }));
  if (notes.length > 0) out[0] = notes.reduce((s, n) => annotate(s, null, n), out[0]);
  return out;
}

const WHY: Partial<Record<AdjustmentReason, string>> = {
  very_low_readiness: 'recovery day', sharp_pain: 'pain today', deload_scheduled: 'deload week', deload_early: 'deload week',
  camp_phase: 'camp phase', post_event: 'recovery after your event', low_readiness: 'easier day',
};

/** Why a later pass dropped a favourite, from its adjustment codes. */
function whyDropped(after: PlannedSession): string {
  const adj = after.adjustedBy ?? [];
  if (adj.includes('pain')) {
    const region = after.reasons.find((r) => r.code === 'pain_region')?.params?.region;
    return region ? `${String(region).toLowerCase()} pain today` : 'pain today';
  }
  for (const a of adj) if (WHY[a]) return WHY[a]!;
  return 'safety adjustment';
}

/** For each favourite in `before` that `after` no longer has, add "{Exercise} skipped: {why}." */
export function noteSkippedFavourites(before: PlannedSession, after: PlannedSession, favourites: readonly string[]): PlannedSession {
  if (favourites.length === 0) return after;
  const has = (s: PlannedSession, id: string) => s.exercises.some((e) => e.exerciseId === id);
  const dropped = favourites.filter((id) => has(before, id) && !has(after, id));
  if (dropped.length === 0) return after;
  const why = whyDropped(after);
  return dropped.reduce((s, id) => annotate(s, null, reason('favourite_skipped', { what: getExercise(id).name, why })), after);
}
