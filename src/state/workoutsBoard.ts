// Workouts tab (2026-12-26): the split board and library, from saved workouts + the profile. Pure → tested.
import { daysOf, recommendSplit, SPLIT_ORDER, splitDay, STARTERS, type SplitDay } from '../engine';
import type { PlannedExercise, Profile, SavedWorkout, Split, SplitDayId } from '../engine/types';

/** The split the plan uses: the athlete's pick, or Camp's recommendation for their days. */
export const activeSplit = (p: Pick<Profile, 'split' | 'goal' | 'liftingDaysPerWeek'>): Split =>
  p.split ?? recommendSplit(p.goal ?? 'all_round', p.liftingDaysPerWeek).split;

export interface BoardDay { day: SplitDay; workouts: SavedWorkout[] }
export interface BoardSplit { split: Split; active: boolean; days: BoardDay[]; assigned: number }

/** Every split with every day and what's assigned to it; the athlete's split first. */
export function board(saved: readonly SavedWorkout[], split: Split): BoardSplit[] {
  const order = [split, ...SPLIT_ORDER.filter((s) => s !== split)];
  return order.map((s) => {
    const days = daysOf(s).map((day) => ({ day, workouts: saved.filter((w) => w.day === day.id) }));
    return { split: s, active: s === split, days, assigned: days.reduce((n, d) => n + d.workouts.length, 0) };
  });
}

/** Move a workout to a day (or off every day). Assigning means the plan uses it. */
export const assign = (w: SavedWorkout, day: SplitDayId | null): SavedWorkout => {
  const { day: _d, ...rest } = w;
  return day ? { ...rest, day, planUse: true } : rest;
};

/** Copy of a workout (FormX duplicate): new id, "… copy", no day so it doesn't double up a slot. */
export function duplicate(w: SavedWorkout, id: string): SavedWorkout {
  const { day: _d, ...rest } = w;
  return { ...rest, id, name: `${w.name} copy`.slice(0, 40), exercises: w.exercises.map((e) => ({ ...e })) };
}

/** A starter template as editable exercises (copies, so edits never touch the template). */
export const starter = (day: SplitDayId): { name: string; exercises: PlannedExercise[] } =>
  ({ name: STARTERS[day].name, exercises: STARTERS[day].exercises.map((e) => ({ ...e })) });

/** Day line for a library row: "Push · Push / Pull / Legs", flagged when that split isn't the athlete's. */
export function dayTag(w: SavedWorkout, split: Split, labels: Record<Split, string>): { text: string; waiting: boolean } | null {
  if (!w.day) return null;
  const d = splitDay(w.day);
  return { text: `${d.label} · ${labels[d.split]}`, waiting: d.split !== split };
}
