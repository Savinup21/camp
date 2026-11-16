// v4 migration: an MVP-shaped database (built with migrations v1–v3 and MVP rows) must survive intact.
import type { Db } from '../../src/db/driver';
import { readPlanned, type PlannedExerciseRow, type PlannedSessionRow } from '../../src/db/planRows';
import { MIGRATIONS, migrate } from '../../src/db/schema';
import { SYNC_TABLES } from '../../src/sync/engine';
import { mvpDb, T, T2 } from './mvpFixture';
import { memoryDb } from './sqljs';

const all = <R>(db: Db, sql: string) => db.getAllAsync<R>(sql, []);
const n = async (db: Db, sql: string) => (await db.getFirstAsync<{ n: number }>(sql, []))?.n;

describe('v4 migration (MVP → v1.0)', () => {
  let db: Db;
  beforeAll(async () => {
    db = await mvpDb();
    expect(await migrate(db)).toBe(MIGRATIONS.length);
  });

  it('lands on the latest version and is re-runnable', async () => {
    expect((await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []))?.user_version).toBe(MIGRATIONS.length);
    expect(await migrate(db)).toBe(MIGRATIONS.length);
  });

  it('profile survives; goal/split mapped', async () => {
    const [p] = await all<Record<string, unknown>>(db, 'SELECT * FROM profile');
    expect(p).toMatchObject({ id: 'p1', bodyweight_kg: 72.5, lifting_days: 3, plan_start_date: '2026-10-12', goal: 'all_round', split: 'auto', created_at: T, updated_at: T2, user_id: null });
  });

  it('every sport session survives (incl. the soft-deleted one); unknown → varies', async () => {
    const rows = await all<{ id: string; intensity: string; deleted_at: string | null }>(db, 'SELECT id, intensity, deleted_at FROM sport_sessions ORDER BY id');
    expect(rows.map((r) => `${r.id}:${r.intensity}:${r.deleted_at ? 'del' : 'live'}`)).toEqual(['s0:hard:del', 's1:hard:live', 's2:varies:live', 's3:technical:live']);
  });

  it('week overrides: both rows, same ids and timestamps, as replace_week ops with normalized intensities', async () => {
    const rows = await all<{ id: string; op: string; sessions_json: string; deleted_at: string | null; updated_at: string }>(db, 'SELECT * FROM week_overrides ORDER BY id');
    expect(rows.map((r) => [r.id, r.op, !!r.deleted_at, r.updated_at])).toEqual([['o-live', 'replace_week', false, T2], ['o-old', 'replace_week', true, T2]]);
    expect(JSON.parse(rows[0].sessions_json).map((s: { intensity: string }) => s.intensity)).toEqual(['hard', 'varies']);
    expect(await n(db, "SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'sport_overrides'")).toBe(0);
  });

  it('camps survive; the note moved to camp_notes (local only) and the column is gone', async () => {
    expect(await n(db, 'SELECT COUNT(*) AS n FROM camps')).toBe(2);
    const notes = await all<{ camp_id: string; text: string }>(db, 'SELECT camp_id, text FROM camp_notes');
    expect(notes).toEqual([{ camp_id: 'c-old', text: 'Won by decision. Gas tank held.' }]);
    const cols = (await all<{ name: string }>(db, 'PRAGMA table_info(camps)')).map((c) => c.name);
    expect(cols).not.toContain('reflection');
    expect(cols).toContain('ended_at');
    expect(SYNC_TABLES.map((t) => t.name)).not.toContain('camp_notes');
  });

  it('check-ins survive incl. legacy training fields; "do it anyway" moved onto the check-in', async () => {
    const [c] = await all<Record<string, unknown>>(db, 'SELECT * FROM check_ins');
    expect(c).toMatchObject({ id: 'ci1', hard_sport: 1, soreness: 5, energy: 1, pain_region: 'knee', training: 'after', training_intensity: 'hard', override_red: 1 });
  });

  it('every workout became a session run with the same id, status and numbers', async () => {
    const runs = await all<Record<string, unknown>>(db, 'SELECT * FROM session_runs ORDER BY id');
    expect(runs.map((r) => [r.id, r.kind, r.status, r.override_red, r.duration_min, r.sets_logged, !!r.deleted_at])).toEqual([
      ['2026-10-01-strength', 'upper', 'started', 0, null, 0, true],
      ['2026-11-03-strength', 'upper', 'finished', 1, 47, 3, false],
      ['2026-11-05-power', 'power', 'started', 0, null, 1, false],
    ]);
    expect(await n(db, "SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'workout_sessions'")).toBe(0);
  });

  it('plan snapshots are materialised row by row, text preserved verbatim', async () => {
    const [ps] = await all<PlannedSessionRow>(db, "SELECT * FROM planned_sessions WHERE id = '2026-11-03-strength'");
    const pes = await all<PlannedExerciseRow>(db, "SELECT * FROM planned_exercises WHERE planned_session_id = '2026-11-03-strength' AND deleted_at IS NULL");
    const plan = readPlanned(ps, pes);
    expect(ps.status).toBe('done');
    expect(plan).toMatchObject({ kind: 'upper', why: 'Upper-body strength on Tuesday — legs stay fresh for sparring.', notes: ['Lift after skill work, or at least 6 hours apart.'] });
    expect(plan.exercises).toHaveLength(2);
    expect(plan.exercises[0]).toMatchObject({ exerciseId: 'db_bench', sets: 4, suggestedLoad: 27.5 });
    expect(plan.exercises[1].notes).toBe('Swapped in for Chin-up.');
    const deleted = await n(db, "SELECT COUNT(*) AS n FROM planned_sessions WHERE id = '2026-10-01-strength' AND deleted_at IS NOT NULL");
    expect(deleted).toBe(1);
  });

  it('every logged set survives untouched (soft delete kept); still points at its run', async () => {
    const sets = await all<{ id: string; session_id: string; deleted_at: string | null }>(db, 'SELECT id, session_id, deleted_at FROM logged_sets ORDER BY id');
    expect(sets.map((s) => [s.id, s.session_id, !!s.deleted_at])).toEqual([
      ['l1', '2026-11-03-strength', false], ['l2', '2026-11-03-strength', false], ['l3', '2026-11-03-strength', true], ['l4', '2026-11-05-power', false],
    ]);
    expect(await n(db, 'SELECT COUNT(*) AS n FROM logged_sets s LEFT JOIN session_runs r ON r.id = s.session_id WHERE r.id IS NULL')).toBe(0);
  });

  it('sync cursors move to sync_state; renamed tables start fresh; other kv + analytics queue untouched', async () => {
    const st = await all<{ table_name: string; push_cursor: string | null; last_ok_at: string | null }>(db, 'SELECT * FROM sync_state ORDER BY table_name');
    expect(st.map((s) => s.table_name)).toEqual(['*', 'profile']);
    expect(st.find((s) => s.table_name === 'profile')).toMatchObject({ push_cursor: '{"t":"x","id":"p1"}', last_ok_at: T2 });
    expect(await all(db, "SELECT key FROM kv ORDER BY key")).toEqual([{ key: 'anon_id' }]);
    expect(await n(db, 'SELECT COUNT(*) AS n FROM events_queue')).toBe(1);
  });

  it('a broken row aborts the whole migration and leaves v3 data untouched', async () => {
    const bad = await mvpDb();
    await bad.runAsync("UPDATE workout_sessions SET plan_json = 'not json' WHERE id = '2026-11-05-power'", []);
    await expect(migrate(bad)).rejects.toThrow();
    expect((await bad.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []))?.user_version).toBe(3);
    expect(await n(bad, 'SELECT COUNT(*) AS n FROM workout_sessions')).toBe(3);
    expect(await n(bad, "SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'session_runs'")).toBe(0);
  });

  it('a fresh install migrates cleanly too', async () => {
    const fresh = await memoryDb();
    expect(await migrate(fresh)).toBe(MIGRATIONS.length);
    expect(await n(fresh, 'SELECT COUNT(*) AS n FROM session_runs')).toBe(0);
  });
});
