// Session screen (FormX layout, 2026-12-25): every exercise on one list, set rows in a table. Pure → tested.
// Camp's rules stay: planned sets / reps / RIR and suggested loads prefill the rows; warm-ups never count.
import { parseReps } from '../engine/reps';
import type { LoggedSet, PlannedExercise, PlannedSession, SetKind, Units } from '../engine/types';
import type { Workout } from '../db/repos';
import { loadsIn } from './loadUnits';

/** One row the athlete can still log. Values are strings: they're text fields. */
export interface DraftRow { load: string; reps: string; rir: number; kind?: SetKind }

/** The previous session's sets for this exercise (any session but this one), in set order — the PREV column. */
export function prevSets(exerciseId: string, logs: readonly LoggedSet[], sessionId: string, units: Units): LoggedSet[] {
  const mine = loadsIn(logs.filter((s) => s.exerciseId === exerciseId && s.sessionId !== sessionId), units);
  if (mine.length === 0) return [];
  const last = mine.reduce((m, s) => (s.completedAt > m.completedAt ? s : m), mine[0]);
  return mine.filter((s) => s.sessionId === last.sessionId).sort((a, b) => a.setIndex - b.setIndex);
}

/** "60×5", "×12" (no load), "—". */
export function prevLabel(s: LoggedSet | undefined): string {
  if (!s) return '—';
  return s.load !== undefined && s.load > 0 ? `${s.load}×${s.reps}` : `×${s.reps}`;
}

const snap = (load: number, step: number) => Math.round(load / step) * step;
const num = (n: number) => String(Math.round(n * 100) / 100);

/**
 * Prefill for the row at `position` (0-based, counting logged sets): this session's last set → the same set last
 * time → the plan's suggested load → the plan's top reps. Loads snap to the unit's plate step.
 */
export function draftFor(pe: PlannedExercise, done: readonly LoggedSet[], prev: readonly LoggedSet[], position: number, step: number): DraftRow {
  const spec = parseReps(pe.reps);
  const last = done.filter((s) => s.kind !== 'warmup').at(-1);
  const before = prev[position] ?? prev.at(-1);
  const load = last?.load ?? pe.suggestedLoad ?? before?.load;
  return {
    load: load !== undefined ? num(snap(load, step)) : '',
    reps: String(last?.reps ?? spec.max),
    rir: last?.rir ?? Math.min(4, pe.targetRir),
  };
}

export interface Bounds { repsMin: number; repsMax: number; loadMax: number }

/** Same limits as the old steppers: reps 1–50 (or 5–300 s), loads 0–500. */
export function boundsFor(pe: PlannedExercise): Bounds {
  const sec = parseReps(pe.reps).unit === 'sec';
  return { repsMin: sec ? 5 : 1, repsMax: sec ? 300 : 50, loadMax: 500 };
}

/** Text fields → a set's numbers, or why not. Comma decimals accepted ("62,5"). */
export function parseRow(row: Pick<DraftRow, 'load' | 'reps'>, b: Bounds, loaded: boolean): { reps: number; load?: number } | { error: string } {
  const reps = Number(row.reps.trim());
  if (!Number.isInteger(reps) || reps < b.repsMin || reps > b.repsMax) return { error: `Reps: ${b.repsMin}–${b.repsMax}` };
  if (!loaded) return { reps };
  const raw = row.load.trim().replace(',', '.');
  const load = raw === '' ? 0 : Number(raw);
  if (!Number.isFinite(load) || load < 0 || load > b.loadMax) return { error: `Weight: 0–${b.loadMax}` };
  return { reps, load: Math.round(load * 100) / 100 };
}

/** Rows still to log: what's left of the plan plus any the athlete added; at least one while nothing's logged. */
export function openRows(planned: number, logged: number, added: number): number {
  return Math.max(0, planned - logged) + added;
}

/** Total working load × reps (warm-ups out), in the athlete's units. */
export function sessionVolume(sets: readonly LoggedSet[], units: Units): number {
  return Math.round(loadsIn(sets, units).reduce((n, s) => (s.kind === 'warmup' ? n : n + (s.load ?? 0) * s.reps), 0));
}

/** Tap the set number: working → W → D → F → working. */
export function nextKind(k: SetKind | undefined): SetKind | undefined {
  return k === undefined ? 'warmup' : k === 'warmup' ? 'drop' : k === 'drop' ? 'fail' : undefined;
}
export const KIND_SHORT: Record<SetKind, string> = { warmup: 'W', drop: 'D', fail: 'F' };
export const KIND_NAME: Record<SetKind, string> = { warmup: 'Warm-up', drop: 'Drop set', fail: 'To failure' };

/** RIR cell cycles 0 → 1 → 2 → 3 → 4+ → 0. */
export const nextRir = (r: number): number => (r >= 4 ? 0 : r + 1);

/** Move one exercise; logged sets follow by exercise id, so nothing is lost. */
export function moveExercise(plan: PlannedSession, from: number, to: number): PlannedSession {
  const n = plan.exercises.length;
  const t = Math.max(0, Math.min(n - 1, to));
  if (from === t || from < 0 || from >= n) return plan;
  const ex = [...plan.exercises];
  const [it] = ex.splice(from, 1);
  ex.splice(t, 0, it);
  return { ...plan, exercises: ex };
}

/** 00:42, 12:05, 1:02:09. */
export function fmtElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (v: number) => String(v).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

/** Sessions left open longer than this aren't "live" any more (forgotten, not in progress). */
export const LIVE_HOURS = 6;

/** The session in progress, for the bar above the tabs: started, not finished, within LIVE_HOURS. */
export function liveWorkout(workouts: readonly Workout[], now: number): Workout | null {
  const open = workouts.filter((w) => w.status === 'started' && !w.completedAt && now - Date.parse(w.startedAt) < LIVE_HOURS * 3600_000 && now >= Date.parse(w.startedAt) - 60_000);
  return open.reduce<Workout | null>((m, w) => (!m || w.startedAt > m.startedAt ? w : m), null);
}
