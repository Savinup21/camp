// planned_exercises.role (fatigue groups, spec §5a.1): heaviness depends on how a lift was prescribed, so the
// role must survive storage, sync and the migration — and rows saved before it count conservatively.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { generateWeek } from '../../src/engine';
import { heavyGroups } from '../../src/engine/groups';
import type { Db } from '../../src/db/driver';
import { readPlanned, writePlanned, type PlannedExerciseRow, type PlannedSessionRow } from '../../src/db/planRows';
import { MIGRATIONS, migrate, PLANNED_ROLE_VERSION } from '../../src/db/schema';
import { SYNC_TABLES } from '../../src/sync/engine';
import { BOXER, WEEK_START } from '../engine/fixtures';
import { mvpDb } from './mvpFixture';
import { memoryDb } from './sqljs';

type Row = Record<string, unknown>;
const T = '2026-11-16T10:00:00.000Z';
const dump = async (db: Db): Promise<Record<string, Row[]>> => {
  const names = (await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name", [])).map((t) => t.name);
  const out: Record<string, Row[]> = {};
  for (const t of names) out[t] = await db.getAllAsync<Row>(`SELECT * FROM ${t} ORDER BY rowid`, []);
  return out;
};
const readBack = async (db: Db, id: string) => {
  const r = await db.getFirstAsync<PlannedSessionRow>('SELECT * FROM planned_sessions WHERE id = ?', [id]);
  const ex = await db.getAllAsync<PlannedExerciseRow>('SELECT * FROM planned_exercises WHERE planned_session_id = ?', [id]);
  return readPlanned(r as PlannedSessionRow, ex);
};

it('is migration v11 (later migrations may follow)', () => expect(MIGRATIONS.length).toBeGreaterThanOrEqual(PLANNED_ROLE_VERSION));

it('a pre-change database keeps every row; role is NULL on old rows', async () => {
  const db = await mvpDb();
  await migrate(db, PLANNED_ROLE_VERSION - 1);
  const before = await dump(db);
  expect(before.planned_exercises.length).toBeGreaterThan(0);
  await migrate(db);
  const after = await dump(db);
  for (const t of Object.keys(before)) {
    const strip = (rows: Row[]) => rows.map(({ role: _r, layout: _l, ...rest }) => (t === 'logged_sets' ? (({ units: _u, set_type: _st, ...r }) => r)(rest) : t === 'profile' ? (({ intensity: _i, favourites: _f, never: _n, plan_style: _ps, ...r }) => r)(rest) : rest)); // role: v4/v11; layout v12; logged_sets.units v13; profile prefs v14
    expect({ t, rows: strip(after[t]) }).toEqual({ t, rows: strip(before[t]) });
  }
  expect(after.planned_exercises.every((r) => r.role === null)).toBe(true);
});

it('roles round-trip through storage', async () => {
  const db = await memoryDb();
  await migrate(db);
  const [s] = generateWeek({ profile: BOXER, sportSessions: [], logs: [], weekStart: WEEK_START });
  await writePlanned(db, s, 'planned', T);
  expect((await readBack(db, s.id)).exercises.map((e) => e.role)).toEqual(s.exercises.map((e) => e.role));
});

it('a row with no role reads back without one and still counts as heavy-capable', async () => {
  const db = await memoryDb();
  await migrate(db);
  const [s] = generateWeek({ profile: BOXER, sportSessions: [], logs: [], weekStart: WEEK_START });
  await writePlanned(db, s, 'planned', T);
  await db.runAsync('UPDATE planned_exercises SET role = NULL', []);
  const back = await readBack(db, s.id);
  expect(back.exercises.some((e) => 'role' in e)).toBe(false);
  expect(heavyGroups(back)).toEqual(expect.arrayContaining(heavyGroups(s)));
});

it('ships the Supabase column and syncs it', () => {
  const dir = join(__dirname, '../../supabase/migrations');
  const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
  expect(sql).toMatch(/alter table public\.planned_exercises add column if not exists role text/i);
  expect(SYNC_TABLES.find((t) => t.name === 'planned_exercises')?.columns).toContain('role');
});

it('v11 adds the column on a database whose v4 ran before the column existed', async () => {
  const db = await mvpDb();
  await migrate(db, PLANNED_ROLE_VERSION - 1);
  await db.execAsync('ALTER TABLE planned_exercises DROP COLUMN role;');
  const cols = async () => (await db.getAllAsync<{ name: string }>('PRAGMA table_info(planned_exercises)', [])).map((c) => c.name);
  expect(await cols()).not.toContain('role');
  await migrate(db);
  expect(await cols()).toContain('role');
});
