// Saved workouts (My workouts): stored as JSON exercise lists, tolerant on read, soft-deleted, synced.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { writePlanned } from '../../src/db/planRows';
import * as repo from '../../src/db/repos';
import { ALL_TABLES, MIGRATIONS, SAVED_WORKOUTS_VERSION, migrate } from '../../src/db/schema';
import { savedSession } from '../../src/engine/saved';
import type { SavedWorkout } from '../../src/engine/types';
import { BOXER } from '../engine/fixtures';
import { SYNC_TABLES } from '../../src/sync/engine';
import { mvpDb } from './mvpFixture';
import { memoryDb } from './sqljs';

const fresh = async () => { const db = await memoryDb(); await migrate(db); return db; };
const W: SavedWorkout = {
  id: 'w1', name: 'Leg day', planUse: true,
  exercises: [
    { exerciseId: 'back_squat', sets: 4, reps: '4-6', targetRir: 2, restSec: 150, role: 'main' },
    { exerciseId: 'side_plank', sets: 2, reps: '20s/side', targetRir: 3, restSec: 45, role: 'accessory' },
  ],
};

describe('saved workouts storage', () => {
  it('v15 creates saved_workouts; older databases migrate cleanly', async () => {
    expect(SAVED_WORKOUTS_VERSION).toBe(15);
    expect(MIGRATIONS.length).toBeGreaterThanOrEqual(SAVED_WORKOUTS_VERSION);
    const db = await mvpDb();
    await migrate(db, SAVED_WORKOUTS_VERSION - 1);
    const before = await repo.getProfile(db);
    await migrate(db, SAVED_WORKOUTS_VERSION);
    const cols = (await db.getAllAsync<{ name: string }>('PRAGMA table_info(saved_workouts)', [])).map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(['id', 'user_id', 'name', 'exercises', 'plan_use', 'created_at', 'updated_at', 'deleted_at']));
    expect(await repo.getProfile(db)).toEqual(before);
    expect(ALL_TABLES).toContain('saved_workouts');
  });

  it('round-trips a workout', async () => {
    const db = await fresh();
    await repo.saveSavedWorkout(db, W);
    expect(await repo.getSavedWorkouts(db)).toEqual([W]);
    await repo.saveSavedWorkout(db, { ...W, name: 'Legs', planUse: false });
    expect(await repo.getSavedWorkouts(db)).toEqual([{ ...W, name: 'Legs', planUse: false }]);
  });

  it('stores a name the server accepts (1–60 chars) so sync never stalls', async () => {
    const db = await fresh();
    await repo.saveSavedWorkout(db, { ...W, id: 'a', name: '   ' });
    await repo.saveSavedWorkout(db, { ...W, id: 'b', name: 'x'.repeat(80) });
    const names = (await repo.getSavedWorkouts(db)).map((w) => w.name);
    expect(names).toEqual(['Workout', 'x'.repeat(60)]);
  });

  it('soft delete hides it; saving again brings it back', async () => {
    const db = await fresh();
    await repo.saveSavedWorkout(db, W);
    await repo.deleteSavedWorkout(db, 'w1');
    expect(await repo.getSavedWorkouts(db)).toEqual([]);
    const row = await db.getFirstAsync<{ deleted_at: string | null }>('SELECT deleted_at FROM saved_workouts WHERE id = ?', ['w1']);
    expect(row?.deleted_at).not.toBeNull();
    await repo.saveSavedWorkout(db, W);
    expect(await repo.getSavedWorkouts(db)).toEqual([W]);
  });

  it('parseSavedExercises keeps only valid rows of known exercises', () => {
    const valid = { exerciseId: 'back_squat', sets: 3, reps: '5', targetRir: 2, restSec: 120 };
    const raw = JSON.stringify([
      { ...valid, exerciseId: 'gone' }, valid, { ...valid, sets: 0 }, { ...valid, sets: 'x' }, { ...valid, reps: '' },
      { ...valid, targetRir: -1 }, { ...valid, restSec: null }, null, 3, { ...valid, role: 'boss' },
    ]);
    expect(repo.parseSavedExercises(raw)).toEqual([valid, { ...valid }]);
    expect(repo.parseSavedExercises('not json')).toEqual([]);
    expect(repo.parseSavedExercises('{"a":1}')).toEqual([]);
  });

  it('drops a workout whose exercises are all unknown', async () => {
    const db = await fresh();
    await repo.saveSavedWorkout(db, W);
    await db.runAsync("UPDATE saved_workouts SET exercises = '[{\"exerciseId\":\"gone\",\"sets\":3,\"reps\":\"5\",\"targetRir\":2,\"restSec\":60}]'", []);
    expect(await repo.getSavedWorkouts(db)).toEqual([]);
  });

  it('syncs, and the server has the table with RLS and a name limit', () => {
    expect(SYNC_TABLES.find((t) => t.name === 'saved_workouts')!.columns).toEqual(expect.arrayContaining(['id', 'name', 'exercises', 'plan_use', 'updated_at', 'deleted_at']));
    const dir = join(__dirname, '../../supabase/migrations');
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    expect(sql).toMatch(/create table public\.saved_workouts/);
    expect(sql).toMatch(/saved_workouts_lww before insert or update on public\.saved_workouts/);
    expect(sql).toMatch(/alter table public\.saved_workouts enable row level security/);
    expect(sql).toMatch(/char_length\(name\) between 1 and 60/);
  });
});

describe('plan sessions from saved workouts', () => {
  it('are stored as plan sessions (the server accepts only plan | custom)', async () => {
    const db = await fresh();
    const s = savedSession(W, { date: '2026-11-09', kind: 'lower', phase: 'general', profile: BOXER });
    expect(s.origin).toBe('saved');
    await writePlanned(db, s, 'planned', '2026-11-09T00:00:00.000Z');
    const row = await db.getFirstAsync<{ origin: string }>('SELECT origin FROM planned_sessions WHERE id = ?', [s.id]);
    expect(row?.origin).toBe('plan');
  });
});
