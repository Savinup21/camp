// Log tab data (D14): lifting sessions + training logs merged by day, filters, month activity, best lifts.
// Pure → tested.
import { estimate1RM, type AgeBand, type LoggedSet } from '../engine';
import type { CardioEntry, Workout } from '../db/repos';
import type { CardioType } from '../nutrition/goals';

export type Category = 'lifting' | 'fight' | 'cardio';
export type HistoryFilter = 'all' | Category | 'offplan';
export type HistoryItem =
  | { type: 'lift'; date: string; at: string; w: Workout }
  | { type: 'training'; date: string; at: string; c: CardioEntry };

const COMBAT: readonly CardioType[] = ['boxing_bag', 'boxing_sparring', 'kickboxing', 'grappling', 'wrestling', 'mma'];
export const categoryOf = (i: HistoryItem): Category => (i.type === 'lift' ? 'lifting' : COMBAT.includes(i.c.type) ? 'fight' : 'cardio');

function matches(i: HistoryItem, f: HistoryFilter): boolean {
  if (f === 'all') return true;
  if (f === 'offplan') return i.type === 'lift' && (i.w.plan.origin === 'custom' || i.w.extra);
  return categoryOf(i) === f;
}

/** Finished lifting + all training logs, grouped by day, newest first. `month` = 'YYYY-MM' (optional). */
export function buildHistory(workouts: readonly Workout[], training: readonly CardioEntry[], filter: HistoryFilter = 'all', month?: string):
  { date: string; items: HistoryItem[] }[] {
  const items: HistoryItem[] = [
    ...workouts.filter((w) => w.completedAt).map((w): HistoryItem => ({ type: 'lift', date: w.date, at: w.completedAt ?? w.startedAt, w })),
    ...training.map((c): HistoryItem => ({ type: 'training', date: c.date, at: c.loggedAt, c })),
  ].filter((i) => matches(i, filter) && (!month || i.date.startsWith(month)));
  items.sort((a, b) => (a.date === b.date ? (a.at < b.at ? 1 : a.at > b.at ? -1 : 0) : a.date < b.date ? 1 : -1));
  const out: { date: string; items: HistoryItem[] }[] = [];
  for (const i of items) {
    const last = out[out.length - 1];
    if (last && last.date === i.date) last.items.push(i);
    else out.push({ date: i.date, items: [i] });
  }
  return out;
}

/** Which kinds of activity happened on each day of a month (for the dots). */
export function monthActivity(workouts: readonly Workout[], training: readonly CardioEntry[], month: string): Record<string, Category[]> {
  const days: Record<string, Set<Category>> = {};
  for (const g of buildHistory(workouts, training, 'all', month)) {
    for (const i of g.items) (days[g.date] ??= new Set()).add(categoryOf(i));
  }
  const order: Category[] = ['lifting', 'fight', 'cardio'];
  return Object.fromEntries(Object.entries(days).map(([d, s]) => [d, order.filter((c) => s.has(c))]));
}

export const REP_TARGETS = [1, 3, 5, 8, 10] as const;
export interface LiftBests {
  exerciseId: string;
  /** Heaviest load lifted for at least N reps. */
  byReps: Partial<Record<(typeof REP_TARGETS)[number], { load: number; date: string }>>;
  /** Best estimated max (18+ only). */
  e1rm?: { value: number; date: string };
  sessions: number;
}

/** Best lifts per exercise from every logged loaded set. A 5-rep set also counts as a 3- and 1-rep best. */
export function bestsByLift(sets: readonly LoggedSet[], ageBand: AgeBand): LiftBests[] {
  const by = new Map<string, LiftBests & { ids: Set<string> }>();
  for (const s of sets) {
    if (s.load === undefined || s.load <= 0 || s.reps <= 0) continue;
    const b = by.get(s.exerciseId) ?? { exerciseId: s.exerciseId, byReps: {}, sessions: 0, ids: new Set<string>() };
    b.ids.add(s.sessionId);
    const date = s.completedAt.slice(0, 10);
    for (const n of REP_TARGETS) {
      if (s.reps >= n && (!b.byReps[n] || s.load > b.byReps[n]!.load)) b.byReps[n] = { load: s.load, date };
    }
    const e = estimate1RM(s.load, s.reps, ageBand);
    if (e !== undefined && (!b.e1rm || e > b.e1rm.value)) b.e1rm = { value: e, date };
    by.set(s.exerciseId, b);
  }
  return [...by.values()]
    .map(({ ids, ...b }) => ({ ...b, sessions: ids.size }))
    .sort((a, b) => b.sessions - a.sessions || a.exerciseId.localeCompare(b.exerciseId));
}
