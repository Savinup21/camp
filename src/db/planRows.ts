// PlannedSession ⇄ planned_sessions + planned_exercises rows.
import { render } from '../engine/annotate';
import type { Role } from '../engine/templates';
import { say } from '../engine/reasons';
import type {
  AdjustmentReason, Phase, PlannedExercise, PlannedSession, Reason, SessionKind, Variant, Warmup,
} from '../engine/types';
import type { Db, SqlValue } from './driver';

export type PlannedStatus = 'planned' | 'started' | 'done' | 'skipped';

export interface PlannedSessionRow {
  id: string; date: string; kind: string; variant: string | null; phase: string; status: string;
  reasons_json: string; adjusted_by_json: string; warmup_json: string; minutes: number; deload: string | null;
  created_at: string; updated_at: string; deleted_at: string | null;
  origin?: string;
}
export interface PlannedExerciseRow {
  id: string; planned_session_id: string; position: number; exercise_id: string; sets: number; reps: string;
  target_rir: number; suggested_load: number | null; rest_sec: number; note_json: string | null; skipped: number; role?: string | null;
}

const SESSION_COLS = ['id', 'date', 'kind', 'variant', 'phase', 'status', 'reasons_json', 'adjusted_by_json', 'warmup_json', 'minutes', 'deload', 'origin', 'created_at', 'updated_at', 'deleted_at'];
const EXERCISE_COLS = ['id', 'planned_session_id', 'position', 'exercise_id', 'sets', 'reps', 'target_rir', 'suggested_load', 'rest_sec', 'note_json', 'skipped', 'role', 'created_at', 'updated_at', 'deleted_at'];

const upsert = (table: string, cols: string[]) =>
  `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
   ON CONFLICT(id) DO UPDATE SET ${cols.filter((c) => c !== 'id' && c !== 'created_at').map((c) => `${c} = excluded.${c}`).join(', ')}`;

export const exerciseRowId = (sessionId: string, position: number): string => `${sessionId}-${position}`;

/** Write a session and its exercises (soft-deleting exercises beyond the new length). */
export async function writePlanned(db: Db, s: PlannedSession, status: PlannedStatus, at: string, createdAt: string = at): Promise<void> {
  const row: SqlValue[] = [
    s.id, s.date, s.kind, s.variant ?? null, s.phase, status, JSON.stringify(s.reasons), JSON.stringify(s.adjustedBy ?? []),
    JSON.stringify(s.warmup), s.minutes, s.deload ?? null, s.origin === 'custom' ? 'custom' : 'plan', createdAt, at, null,
  ];
  await db.runAsync(upsert('planned_sessions', SESSION_COLS), row);
  for (const [i, pe] of s.exercises.entries()) {
    await db.runAsync(upsert('planned_exercises', EXERCISE_COLS), [
      exerciseRowId(s.id, i), s.id, i, pe.exerciseId, pe.sets, pe.reps, pe.targetRir, pe.suggestedLoad ?? null,
      pe.restSec, pe.note ? JSON.stringify(pe.note) : null, pe.skipped ? 1 : 0, pe.role ?? null, createdAt, at, null,
    ]);
  }
  await db.runAsync(
    'UPDATE planned_exercises SET deleted_at = ?, updated_at = ? WHERE planned_session_id = ? AND position >= ? AND deleted_at IS NULL',
    [at, at, s.id, s.exercises.length],
  );
}

/** Rebuild a PlannedSession from its rows (exercises in position order). */
export function readPlanned(r: PlannedSessionRow, exercises: readonly PlannedExerciseRow[]): PlannedSession {
  const pes: PlannedExercise[] = [...exercises].sort((a, b) => a.position - b.position).map((e) => {
    const note = e.note_json ? (JSON.parse(e.note_json) as Reason) : undefined;
    return {
      exerciseId: e.exercise_id, sets: e.sets, reps: e.reps, targetRir: e.target_rir, restSec: e.rest_sec,
      ...(e.suggested_load !== null ? { suggestedLoad: e.suggested_load } : {}),
      ...(note ? { note, notes: say(note) } : {}),
      ...(e.skipped ? { skipped: true } : {}),
      ...(e.role ? { role: e.role as Role } : {}),
    };
  });
  const adjustedBy = JSON.parse(r.adjusted_by_json) as AdjustmentReason[];
  return render({
    id: r.id, date: r.date, kind: r.kind as SessionKind, ...(r.variant ? { variant: r.variant as Variant } : {}),
    phase: r.phase as Phase, exercises: pes, ...(adjustedBy.length ? { adjustedBy } : {}),
    why: '', notes: [], reasons: JSON.parse(r.reasons_json) as Reason[], warmup: JSON.parse(r.warmup_json) as Warmup,
    minutes: r.minutes, ...(r.deload ? { deload: r.deload as 'scheduled' | 'early' } : {}), ...(r.origin === 'custom' ? { origin: 'custom' as const } : {}),
  });
}
