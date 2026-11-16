// v4 — MVP schema → v1.0 schema (§5.1). Lossless by construction:
// every step copies first, verifies row counts, and only then drops the old table/column.
// Runs inside one transaction (see migrate()): any mismatch throws and nothing changes.
import {
  normalizeGoal, normalizeIntensity, normalizeKind, normalizeSession, normalizeSplit, type LegacySession,
} from '../../engine/legacy';
import type { Intensity, SessionKind, SportSession } from '../../engine/types';
import type { Db } from '../driver';
import { writePlanned } from '../planRows';

const SYNC = 'created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT';

export const V4_DDL = `
  ALTER TABLE profile ADD COLUMN user_id TEXT;
  ALTER TABLE sport_sessions ADD COLUMN user_id TEXT;
  ALTER TABLE camps ADD COLUMN user_id TEXT;
  ALTER TABLE camps ADD COLUMN ended_at TEXT;
  ALTER TABLE check_ins ADD COLUMN user_id TEXT;
  ALTER TABLE check_ins ADD COLUMN hard_soon INTEGER;
  ALTER TABLE check_ins ADD COLUMN override_red INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE logged_sets ADD COLUMN user_id TEXT;

  -- "How did it go?" — on this phone only. Never synced, never in analytics.
  CREATE TABLE camp_notes (id TEXT PRIMARY KEY NOT NULL, camp_id TEXT NOT NULL, text TEXT NOT NULL, ${SYNC});
  CREATE INDEX camp_notes_camp ON camp_notes(camp_id);

  CREATE TABLE week_overrides (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, week_start TEXT NOT NULL, op TEXT NOT NULL,
    sport_session_id TEXT, weekday INTEGER, intensity TEXT, time_of_day TEXT, sessions_json TEXT, ${SYNC}
  );
  CREATE INDEX week_overrides_week ON week_overrides(week_start);

  CREATE TABLE planned_sessions (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, date TEXT NOT NULL, kind TEXT NOT NULL, variant TEXT, phase TEXT NOT NULL,
    status TEXT NOT NULL, reasons_json TEXT NOT NULL, adjusted_by_json TEXT NOT NULL, warmup_json TEXT NOT NULL,
    minutes INTEGER NOT NULL, deload TEXT, origin TEXT NOT NULL DEFAULT 'plan', ${SYNC}
  );
  CREATE INDEX planned_sessions_date ON planned_sessions(date);

  CREATE TABLE planned_exercises (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, planned_session_id TEXT NOT NULL, position INTEGER NOT NULL,
    exercise_id TEXT NOT NULL, sets INTEGER NOT NULL, reps TEXT NOT NULL, target_rir INTEGER NOT NULL,
    suggested_load REAL, rest_sec INTEGER NOT NULL, note_json TEXT, skipped INTEGER NOT NULL DEFAULT 0, role TEXT, ${SYNC}
  );
  CREATE INDEX planned_exercises_session ON planned_exercises(planned_session_id);

  CREATE TABLE session_runs (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, planned_session_id TEXT NOT NULL, date TEXT NOT NULL,
    kind TEXT NOT NULL, phase TEXT NOT NULL, status TEXT NOT NULL, override_red INTEGER NOT NULL DEFAULT 0,
    started_at TEXT NOT NULL, finished_at TEXT, duration_min INTEGER, sets_logged INTEGER NOT NULL DEFAULT 0, ${SYNC}
  );
  CREATE INDEX session_runs_date ON session_runs(date);

  CREATE TABLE sync_state (
    table_name TEXT PRIMARY KEY NOT NULL, push_cursor TEXT, pull_cursor TEXT, last_ok_at TEXT,
    last_error TEXT, backoff_until TEXT, attempts INTEGER NOT NULL DEFAULT 0
  );
`;

async function count(db: Db, sql: string): Promise<number> {
  return (await db.getFirstAsync<{ n: number }>(sql, []))?.n ?? 0;
}

async function expectCount(db: Db, what: string, from: string, to: string): Promise<void> {
  const [a, b] = [await count(db, from), await count(db, to)];
  if (a !== b) throw new Error(`v4 migration aborted: ${what} ${a} → ${b}`);
}

async function moveCampNotes(db: Db): Promise<void> {
  await db.execAsync(`
    INSERT INTO camp_notes (id, camp_id, text, created_at, updated_at, deleted_at)
    SELECT id || '-note', id, reflection, updated_at, updated_at, NULL FROM camps WHERE reflection IS NOT NULL AND reflection <> '';
  `);
  await expectCount(db, 'camp notes', "SELECT COUNT(*) AS n FROM camps WHERE reflection IS NOT NULL AND reflection <> ''", 'SELECT COUNT(*) AS n FROM camp_notes');
  await db.execAsync('ALTER TABLE camps DROP COLUMN reflection');
}

interface OverrideRow { id: string; week_start: string; sessions_json: string; created_at: string; updated_at: string; deleted_at: string | null }

/** MVP overrides were a whole replacement schedule per week → op 'replace_week' (identical behaviour). */
async function moveOverrides(db: Db): Promise<void> {
  const rows = await db.getAllAsync<OverrideRow>('SELECT * FROM sport_overrides', []);
  for (const r of rows) {
    const sessions = (JSON.parse(r.sessions_json) as Array<Omit<SportSession, 'intensity'> & { intensity: Intensity | 'unknown' }>)
      .map((s) => ({ ...s, intensity: normalizeIntensity(s.intensity) }));
    await db.runAsync(
      `INSERT INTO week_overrides (id, week_start, op, sessions_json, created_at, updated_at, deleted_at) VALUES (?, ?, 'replace_week', ?, ?, ?, ?)`,
      [r.id, r.week_start, JSON.stringify(sessions), r.created_at, r.updated_at, r.deleted_at],
    );
  }
  await expectCount(db, 'week overrides', 'SELECT COUNT(*) AS n FROM sport_overrides', 'SELECT COUNT(*) AS n FROM week_overrides');
  await db.execAsync('DROP TABLE sport_overrides');
}

interface WorkoutRow {
  id: string; date: string; kind: string; phase: string; plan_json: string; started_at: string; completed_at: string | null;
  duration_min: number | null; sets_logged: number; created_at: string; updated_at: string; deleted_at: string | null;
}

/** workout_sessions → session_runs (same ids, so logged_sets.session_id stays valid) + materialised planned rows. */
async function moveWorkouts(db: Db, forced: ReadonlySet<string>): Promise<void> {
  const rows = await db.getAllAsync<WorkoutRow>('SELECT * FROM workout_sessions', []);
  for (const r of rows) {
    const plan = normalizeSession(JSON.parse(r.plan_json) as LegacySession);
    // The snapshot knows more than the bare kind column (e.g. upper-biased strength) — trust it, fall back to the column.
    const kind: SessionKind = plan.kind ?? normalizeKind(r.kind as SessionKind | 'strength').kind;
    const finished = r.completed_at !== null;
    await writePlanned(db, { ...plan, id: r.id }, finished ? 'done' : 'started', r.updated_at, r.created_at);
    await db.runAsync(
      `INSERT INTO session_runs (id, planned_session_id, date, kind, phase, status, override_red, started_at, finished_at,
         duration_min, sets_logged, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [r.id, r.id, r.date, kind, r.phase, finished ? 'finished' : 'started', forced.has(r.date) ? 1 : 0, r.started_at,
        r.completed_at, r.duration_min, r.sets_logged, r.created_at, r.updated_at, r.deleted_at],
    );
    if (r.deleted_at) {
      await db.runAsync('UPDATE planned_sessions SET deleted_at = ? WHERE id = ?', [r.deleted_at, r.id]);
      await db.runAsync('UPDATE planned_exercises SET deleted_at = ? WHERE planned_session_id = ?', [r.deleted_at, r.id]);
    }
  }
  await expectCount(db, 'session runs', 'SELECT COUNT(*) AS n FROM workout_sessions', 'SELECT COUNT(*) AS n FROM session_runs');
  await expectCount(db, 'planned sessions', 'SELECT COUNT(*) AS n FROM workout_sessions', 'SELECT COUNT(*) AS n FROM planned_sessions');
  await db.execAsync('DROP TABLE workout_sessions');
}

/** Stored enums → v1 values. */
async function normalizeValues(db: Db, forced: ReadonlySet<string>): Promise<void> {
  const profiles = await db.getAllAsync<{ id: string; goal: string | null; split: string | null }>('SELECT id, goal, split FROM profile', []);
  for (const p of profiles) {
    const goal = normalizeGoal(p.goal as Parameters<typeof normalizeGoal>[0]) ?? 'all_round';
    const split = normalizeSplit(p.split as Parameters<typeof normalizeSplit>[0]) ?? 'auto';
    await db.runAsync('UPDATE profile SET goal = ?, split = ? WHERE id = ?', [goal, split, p.id]);
  }
  await db.execAsync("UPDATE sport_sessions SET intensity = 'varies' WHERE intensity = 'unknown'");
  for (const date of forced) await db.runAsync('UPDATE check_ins SET override_red = 1 WHERE date = ?', [date]);
}

/** kv sync cursors → sync_state. Renamed tables (overrides, workouts) start fresh so everything re-pushes. */
async function moveSyncState(db: Db): Promise<void> {
  const kv = await db.getAllAsync<{ key: string; value: string }>("SELECT key, value FROM kv WHERE key LIKE 'sync_%'", []);
  const lastOk = kv.find((k) => k.key === 'sync_last_ok')?.value ?? null;
  const tables = new Set(kv.map((k) => k.key.split(':')[1]).filter((t): t is string => !!t && t !== 'sport_overrides' && t !== 'workout_sessions'));
  for (const t of tables) {
    const push = kv.find((k) => k.key === `sync_push:${t}`)?.value ?? null;
    const pull = kv.find((k) => k.key === `sync_pull:${t}`)?.value ?? null;
    await db.runAsync('INSERT INTO sync_state (table_name, push_cursor, pull_cursor, last_ok_at) VALUES (?, ?, ?, ?)', [t, push, pull, lastOk]);
  }
  if (lastOk) await db.runAsync("INSERT OR IGNORE INTO sync_state (table_name, last_ok_at) VALUES ('*', ?)", [lastOk]);
  await db.execAsync("DELETE FROM kv WHERE key LIKE 'sync_%' OR key = 'force_original_dates'");
}

export async function migrateV4(db: Db): Promise<void> {
  const forcedRaw = (await db.getFirstAsync<{ value: string }>("SELECT value FROM kv WHERE key = 'force_original_dates'", []))?.value;
  const forced = new Set<string>(forcedRaw ? (JSON.parse(forcedRaw) as string[]) : []);
  await db.execAsync(V4_DDL);
  await moveCampNotes(db);
  await moveOverrides(db);
  await moveWorkouts(db, forced);
  await normalizeValues(db, forced);
  await moveSyncState(db);
}
