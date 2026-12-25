// Saved workouts used by the plan (Camp mode: Pro; "I'll build my own": free): a regular session of the same kind is replaced by one of the athlete's
// own workouts, exercises as built. The rest of the pipeline (progression, deload, protection, safety) still runs.
import { render } from './annotate';
import { inferKind } from './custom';
import { hardApplies } from './hard';
import { reason } from './reasons';
import { parseReps } from './reps';
import { recommendSplit, splitMix } from './schedule';
import { estimateMinutes, templateFor } from './sessions';
import { getExercise, isLoaded } from './select';
import { WARMUP_MINUTES, WARMUPS } from './templates';
import type { Pattern, Phase, PlannedExercise, PlannedSession, Profile, SavedWorkout, SessionKind, Split, Variant } from './types';

export interface Slot { kind: SessionKind; variant?: Variant }

const PUSH: readonly Pattern[] = ['push_h', 'push_v'];
const PULL: readonly Pattern[] = ['pull_h', 'pull_v'];
const COMPOUND: readonly Pattern[] = ['squat', 'hinge', 'lunge', ...PUSH, ...PULL];
const NO_SAVED_PHASES: readonly Phase[] = ['taper', 'fight_week', 'recovery'];
const MAX_SETS = 6;
const OWN_SLOTS: readonly SessionKind[] = ['lower', 'upper', 'full_body'];

/** The plan slot a saved workout fits: its inferred kind; upper becomes push / pull when it is only one of them. */
export function savedSlot(w: SavedWorkout): Slot {
  const kind = inferKind(w.exercises.map((e) => e.exerciseId));
  if (kind !== 'upper') return { kind };
  const pats = w.exercises.map((e) => getExercise(e.exerciseId).pattern).filter((p) => PUSH.includes(p) || PULL.includes(p));
  if (pats.every((p) => PUSH.includes(p))) return { kind, variant: 'push' };
  if (pats.every((p) => PULL.includes(p))) return { kind, variant: 'pull' };
  return { kind };
}

/** Saved exercises carry no role: the first loaded compound is main, other loaded compounds secondary, the rest accessory. */
export function inferRoles(exercises: readonly PlannedExercise[]): PlannedExercise[] {
  let main = false;
  return exercises.map((e) => {
    const ex = getExercise(e.exerciseId);
    const compound = COMPOUND.includes(ex.pattern) && isLoaded(ex);
    const role = compound ? (main ? 'secondary' : 'main') : 'accessory';
    if (role === 'main') main = true;
    return { ...e, role };
  });
}

/** May a saved workout of slot `w` replace a plan session of slot `plan`? Regular lower / upper / full body A–B only. */
function fits(plan: Slot, w: Slot): boolean {
  if (plan.kind === 'lower') return w.kind === 'lower';
  if (plan.kind === 'upper') return w.kind === 'upper' && w.variant === plan.variant;
  if (plan.kind === 'full_body') return w.kind === 'full_body' && plan.variant !== 'C';
  return false;
}

/** The saved workout for this plan session, if any. Several matches rotate by week and by occurrence in the week. */
export function matchSaved(slot: Slot, phase: Phase, saved: readonly SavedWorkout[], weekIndex: number, occurrence: number): SavedWorkout | undefined {
  if (NO_SAVED_PHASES.includes(phase) || saved.length === 0) return undefined;
  const matches = saved.filter((w) => w.planUse && w.exercises.length > 0 && fits(slot, savedSlot(w)))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (matches.length === 0) return undefined;
  return matches[(weekIndex + occurrence) % matches.length];
}

/**
 * "I'll build my own" (profile.planStyle 'own'): every regular lifting slot takes one of the athlete's workouts.
 * A workout that fits the slot is preferred; otherwise any of them, rotating, so a single "Full body" still fills
 * every regular day. Taper, fight week and recovery phases, and the protective day kinds, stay Camp's (safety). The fatigue and safety passes still run after.
 */
export function matchOwn(slot: Slot, phase: Phase, saved: readonly SavedWorkout[], weekIndex: number, occurrence: number): SavedWorkout | undefined {
  const fitting = matchSaved(slot, phase, saved, weekIndex, occurrence);
  // Light-legs, power, strength-endurance and recovery days exist to protect sport days: those stay Camp's.
  if (fitting || NO_SAVED_PHASES.includes(phase) || !OWN_SLOTS.includes(slot.kind)) return fitting;
  const any = saved.filter((w) => w.planUse && w.exercises.length > 0).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return any.length ? any[(weekIndex + occurrence) % any.length] : undefined;
}

/** The plan session built from a saved workout: as built, never trimmed. Hard: RIR −1 and, if it fits, +1 main set. */
export function savedSession(
  w: SavedWorkout, args: { date: string; kind: SessionKind; variant?: Variant; phase: Phase; profile: Profile },
): PlannedSession {
  const { profile } = args;
  let exercises = inferRoles(w.exercises);
  if (hardApplies(profile, args.phase, args.kind)) {
    const floor = profile.experience === 'new' ? 1 : 0;
    // Neck work is never pushed harder; RIR means nothing on timed holds.
    exercises = exercises.map((e) => (getExercise(e.exerciseId).pattern === 'neck' || parseReps(e.reps).unit !== 'reps'
      ? e : { ...e, targetRir: Math.min(e.targetRir, Math.max(floor, e.targetRir - 1)) }));
    const budget = Math.max(profile.sessionMinutes, estimateMinutes(exercises));
    const more = exercises.map((e) => (e.role === 'main' ? { ...e, sets: Math.min(MAX_SETS, e.sets + 1) } : e));
    if (estimateMinutes(more) <= budget) exercises = more;
  }
  const warm = WARMUPS[templateFor(args.kind, args.variant)];
  return render({
    id: `${args.date}-${args.kind}`, date: args.date, kind: args.kind, ...(args.variant ? { variant: args.variant } : {}),
    phase: args.phase, origin: 'saved', savedWorkoutId: w.id, exercises,
    why: '', notes: [], reasons: [reason('saved_workout', { name: w.name })],
    warmup: { minutes: warm.length > 0 ? WARMUP_MINUTES : 0, items: [...warm] },
    minutes: estimateMinutes(exercises),
  });
}

/** Every session kind a split can place (any number of days). */
export function splitKinds(split: Split): Slot[] {
  const out: Slot[] = [];
  for (const s of splitMix(split, 6)) {
    if (!out.some((o) => o.kind === s.kind && o.variant === s.variant)) out.push({ kind: s.kind, ...(s.variant ? { variant: s.variant } : {}) });
  }
  return out;
}

/** Does the athlete's split ever have a session this saved workout could replace? (False → "Your split never uses …".) */
export function splitUses(profile: Profile, slot: Slot): boolean {
  const split = profile.split ?? recommendSplit(profile.goal ?? 'all_round', profile.liftingDaysPerWeek).split;
  return splitKinds(split).some((k) => fits(k, slot));
}
