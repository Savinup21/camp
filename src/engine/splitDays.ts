// Split days (Workouts tab): every day of every split, so a workout can be assigned to any of them — not just the
// athlete's current split. An assigned workout takes that day's regular session while its split is the athlete's
// (and, in camp / season phases, wherever that exact session kind comes up). Safety, protection and deload passes
// still run after; taper, event week and recovery stay Camp's. Pure + deterministic.
import type { Slot } from './saved';
import type { Phase, PlannedExercise, SavedWorkout, Split, SplitDayId } from './types';

export interface SplitDay {
  id: SplitDayId;
  split: Split;
  /** "Push", "Full body A". */
  label: string;
  /** What the day trains, for the board. */
  focus: string;
  slot: Slot;
}

export const SPLIT_DAYS: readonly SplitDay[] = [
  { id: 'fb_a', split: 'full_body', label: 'Full body A', focus: 'Squat, press, row, hinge', slot: { kind: 'full_body', variant: 'A' } },
  { id: 'fb_b', split: 'full_body', label: 'Full body B', focus: 'Deadlift, overhead press, pull-up, single leg', slot: { kind: 'full_body', variant: 'B' } },
  { id: 'fb_c', split: 'full_body', label: 'Full body C', focus: 'Jumps, throws, lighter strength', slot: { kind: 'full_body', variant: 'C' } },
  { id: 'ul_upper', split: 'upper_lower', label: 'Upper', focus: 'Chest, back, shoulders, arms', slot: { kind: 'upper' } },
  { id: 'ul_lower', split: 'upper_lower', label: 'Lower', focus: 'Quads, hamstrings, glutes, core', slot: { kind: 'lower' } },
  { id: 'ppl_push', split: 'ppl', label: 'Push', focus: 'Chest, shoulders, triceps', slot: { kind: 'upper', variant: 'push' } },
  { id: 'ppl_pull', split: 'ppl', label: 'Pull', focus: 'Back, biceps, grip', slot: { kind: 'upper', variant: 'pull' } },
  { id: 'ppl_legs', split: 'ppl', label: 'Legs', focus: 'Quads, hamstrings, glutes, core', slot: { kind: 'lower' } },
];

export const SPLIT_ORDER: readonly Split[] = ['full_body', 'upper_lower', 'ppl'];
export const SPLIT_LABEL: Record<Split, string> = { full_body: 'Full body', upper_lower: 'Upper / Lower', ppl: 'Push / Pull / Legs' };
export const SPLIT_BLURB: Record<Split, string> = {
  full_body: 'Every session trains the whole body. Best on 2–3 lifting days, and around a heavy sport week.',
  upper_lower: 'Upper and lower days alternate, so each half recovers while the other trains. Best on 3–4 days.',
  ppl: 'Push, pull and legs each get their own day. Best on 3 or 6 days.',
};

const BY_ID = new Map(SPLIT_DAYS.map((d) => [d.id, d]));
export const isSplitDay = (v: unknown): v is SplitDayId => typeof v === 'string' && BY_ID.has(v as SplitDayId);
export const splitDay = (id: SplitDayId): SplitDay => BY_ID.get(id)!;
export const daysOf = (split: Split): SplitDay[] => SPLIT_DAYS.filter((d) => d.split === split);

/** Camp's own phases (camp / season blocks) swap the split for a phase mix; 'general' / 'off_season' use the split. */
const SPLIT_PHASES: readonly Phase[] = ['general', 'off_season'];
const NO_SAVED: readonly Phase[] = ['taper', 'fight_week', 'recovery'];
const same = (a: Slot, b: Slot) => a.kind === b.kind && (a.variant ?? null) === (b.variant ?? null);

/**
 * The assigned workout for this plan slot, if any. Off-phase: workouts assigned to the current split's matching day.
 * In a camp / season phase the split is replaced by the phase mix, so any assigned day of exactly that session kind
 * fits. Several on one day rotate by week and by occurrence in the week.
 */
export function matchAssigned(slot: Slot, phase: Phase, split: Split, saved: readonly SavedWorkout[], weekIndex: number, occurrence: number): SavedWorkout | undefined {
  if (NO_SAVED.includes(phase)) return undefined;
  const onSplit = SPLIT_PHASES.includes(phase);
  const matches = saved.filter((w) => {
    if (!w.day || w.exercises.length === 0) return false;
    const d = splitDay(w.day);
    return (!onSplit || d.split === split) && same(d.slot, slot);
  }).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return matches.length ? matches[(weekIndex + occurrence) % matches.length] : undefined;
}

/** Workouts without a day: the ones Camp may still slot in by kind (Pro), or own mode rotates. */
export const unassigned = (saved: readonly SavedWorkout[]): SavedWorkout[] => saved.filter((w) => !w.day);

const x = (exerciseId: string, sets: number, reps: string, targetRir: number, restSec: number): PlannedExercise => ({ exerciseId, sets, reps, targetRir, restSec });

/** Starter templates (FormX-style): one per split day, to copy and edit. Every exercise is in the library. */
export const STARTERS: Record<SplitDayId, { name: string; exercises: PlannedExercise[] }> = {
  fb_a: { name: 'Full body A', exercises: [x('back_squat', 4, '5', 2, 150), x('db_bench', 3, '8', 2, 120), x('single_arm_db_row', 3, '10', 2, 90), x('barbell_rdl', 3, '8', 2, 120), x('pallof_press', 2, '10/side', 2, 60)] },
  fb_b: { name: 'Full body B', exercises: [x('trap_bar_deadlift', 4, '5', 2, 150), x('half_kneeling_db_press', 3, '8', 2, 90), x('pull_up', 3, '6-8', 2, 120), x('bulgarian_split_squat', 3, '8', 2, 90), x('dead_bug', 2, '8/side', 2, 60)] },
  fb_c: { name: 'Full body C', exercises: [x('box_jump', 3, '3', 3, 90), x('mb_chest_pass', 3, '5', 3, 60), x('front_squat', 3, '4', 3, 150), x('chin_up', 3, '6', 2, 120), x('farmer_carry', 3, '30s', 2, 60)] },
  ul_upper: { name: 'Upper', exercises: [x('db_bench', 4, '6-8', 2, 120), x('chest_supported_row', 4, '8', 2, 90), x('half_kneeling_db_press', 3, '8', 2, 90), x('pull_up', 3, '6-8', 2, 120), x('face_pull', 2, '12', 2, 60)] },
  ul_lower: { name: 'Lower', exercises: [x('back_squat', 4, '5', 2, 150), x('barbell_rdl', 3, '8', 2, 120), x('bulgarian_split_squat', 3, '8', 2, 90), x('hip_thrust', 3, '10', 2, 90), x('side_plank', 2, '20s/side', 2, 60)] },
  ppl_push: { name: 'Push', exercises: [x('db_bench', 4, '6-8', 2, 120), x('landmine_press', 3, '8', 2, 90), x('half_kneeling_db_press', 3, '10', 2, 90), x('deficit_push_up', 3, '10', 2, 60), x('pike_push_up', 2, '8', 2, 60)] },
  ppl_pull: { name: 'Pull', exercises: [x('pull_up', 4, '6', 2, 120), x('chest_supported_row', 3, '8', 2, 90), x('single_arm_db_row', 3, '10', 2, 90), x('face_pull', 3, '12', 2, 60), x('farmer_carry', 3, '30s', 2, 60)] },
  ppl_legs: { name: 'Legs', exercises: [x('back_squat', 4, '5', 2, 150), x('barbell_rdl', 3, '8', 2, 120), x('step_up', 3, '8', 2, 90), x('hip_thrust', 3, '10', 2, 90), x('copenhagen_plank', 2, '15s/side', 2, 60)] },
};
