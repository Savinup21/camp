// prior_lifting_days (shadow brief §4.3): the lifting an athlete did before Camp. Diagnostic only.
// Migration must keep every TestFlight row intact; storage is tolerant; sync carries it.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import type { Db } from '../../src/db/driver';
import * as repo from '../../src/db/repos';
import { MIGRATIONS, migrate, PRIOR_LIFTING_VERSION } from '../../src/db/schema';
import { SYNC_TABLES } from '../../src/sync/engine';
import { BOXER, BOXER_SPORT, WEEK_START } from '../engine/fixtures';
import { mvpDb } from './mvpFixture';
import { memoryDb } from './sqljs';

type Row = Record<string, unknown>;
const tables = async (db: Db) =>
  (await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name", [])).map((t) => t.name);
const dump = async (db: Db): Promise<Record<string, Row[]>> => {
  const out: Record<string, Row[]> = {};
  for (const t of await tables(db)) out[t] = await db.getAllAsync<Row>(`SELECT * FROM ${t} ORDER BY rowid`, []);
  return out;
};

describe('migration: prior_lifting_days', () => {
  it('is migration v10 (later migrations may follow)', () => {
    expect(PRIOR_LIFTING_VERSION).toBe(10);
    expect(MIGRATIONS.length).toBeGreaterThanOrEqual(PRIOR_LIFTING_VERSION);
  });

  it('a pre-change database keeps every row in every table, byte for byte; the new column is NULL', async () => {
    const db = await mvpDb();
    expect(await migrate(db, PRIOR_LIFTING_VERSION - 1)).toBe(PRIOR_LIFTING_VERSION - 1);
    const before = await dump(db);
    expect(before.profile).toHaveLength(1);
    expect(before.logged_sets.length).toBeGreaterThan(0);

    expect(await migrate(db)).toBe(MIGRATIONS.length);
    const after = await dump(db);
    expect(Object.keys(after).filter((k) => k !== 'saved_workouts' && k !== 'seasons')).toEqual(Object.keys(before)); // saved_workouts (v15) and seasons (v16): new tables
    expect(after.saved_workouts).toEqual([]);
    for (const t of Object.keys(before)) {
      const strip = (rows: Row[]) => rows.map(({ prior_lifting_days: _drop, layout: _later, ...rest }) => (t === 'logged_sets' ? (({ units: _u, set_type: _st, ...r }) => r)(rest) : t === 'profile' ? (({ intensity: _i, favourites: _f, never: _n, plan_style: _ps, ...r }) => r)(rest) : rest)); // layout v12; logged_sets.units v13, set_type v18; profile prefs v14
      expect({ t, rows: strip(after[t]) }).toEqual({ t, rows: before[t] });
    }
    expect(after.profile.map((p) => p.prior_lifting_days)).toEqual([null]);
  });

  it('is re-runnable and works on a fresh install', async () => {
    const db = await memoryDb();
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    const cols = (await db.getAllAsync<{ name: string }>('PRAGMA table_info(profile)', [])).map((c) => c.name);
    expect(cols).toContain('prior_lifting_days');
  });

  it('ships a matching Supabase migration and syncs the column', () => {
    const dir = join(__dirname, '../../supabase/migrations');
    const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    expect(sql).toMatch(/alter table public\.profile add column if not exists prior_lifting_days text/i);
    expect(SYNC_TABLES.find((t) => t.name === 'profile')?.columns).toContain('prior_lifting_days');
  });
});

describe('storage', () => {
  let db: Db;
  beforeEach(async () => {
    db = await memoryDb();
    await migrate(db);
    await repo.saveProfile(db, { ...BOXER, planStartDate: WEEK_START });
  });

  it('round-trips, sorted by day', async () => {
    expect(await repo.getPriorLifting(db)).toBeNull();
    await repo.savePriorLifting(db, BOXER.id, [{ day: 3, type: 'full', heavy: false }, { day: 0, type: 'legs', heavy: true }]);
    expect(await repo.getPriorLifting(db)).toEqual([{ day: 0, type: 'legs', heavy: true }, { day: 3, type: 'full', heavy: false }]);
  });

  it('empty or null clears it to NULL', async () => {
    await repo.savePriorLifting(db, BOXER.id, [{ day: 1, type: 'legs', heavy: true }]);
    await repo.savePriorLifting(db, BOXER.id, []);
    expect(await repo.getPriorLifting(db)).toBeNull();
    const raw = await db.getFirstAsync<{ v: string | null }>('SELECT prior_lifting_days AS v FROM profile', []);
    expect(raw?.v).toBeNull();
  });

  it('marks the profile changed so it syncs', async () => {
    const before = (await db.getFirstAsync<{ u: string }>('SELECT updated_at AS u FROM profile', []))?.u ?? '';
    await new Promise((r) => setTimeout(r, 5));
    await repo.savePriorLifting(db, BOXER.id, [{ day: 1, type: 'legs', heavy: true }]);
    const after = (await db.getFirstAsync<{ u: string }>('SELECT updated_at AS u FROM profile', []))?.u ?? '';
    expect(after > before).toBe(true);
  });

  it('saving the profile again never clobbers it', async () => {
    await repo.savePriorLifting(db, BOXER.id, [{ day: 1, type: 'legs', heavy: true }]);
    await repo.saveProfile(db, { ...BOXER, sessionMinutes: 30, planStartDate: WEEK_START });
    expect(await repo.getPriorLifting(db)).toEqual([{ day: 1, type: 'legs', heavy: true }]);
  });

  it('completeOnboarding saves it with the profile', async () => {
    const fresh = await memoryDb();
    await migrate(fresh);
    await repo.completeOnboarding(fresh, { profile: { ...BOXER, planStartDate: WEEK_START }, sport: BOXER_SPORT, priorLifting: [{ day: 2, type: 'legs', heavy: true }] });
    expect(await repo.getPriorLifting(fresh)).toEqual([{ day: 2, type: 'legs', heavy: true }]);
  });
});

describe('parsePriorLifting (tolerant)', () => {
  it.each([
    [null, null],
    ['', null],
    ['not json', null],
    ['{"day":1}', null],
    ['[]', null],
    ['[{"day":9,"heavyLegs":true},{"day":"x"}]', null],
  ])('%j → %j', (raw, out) => {
    expect(repo.parsePriorLifting(raw)).toEqual(out);
  });

  it('legacy rows {day, heavyLegs}: heavy → a heavy legs day, light → a light full-body day; bad ones dropped', () => {
    expect(repo.parsePriorLifting('[{"day":4,"heavyLegs":false},{"day":7,"heavyLegs":true},{"day":4,"heavyLegs":true},{"day":1,"heavyLegs":"yes"},{"day":0}]'))
      .toEqual([{ day: 0, type: 'full', heavy: false }, { day: 4, type: 'legs', heavy: true }]);
  });

  it('new rows {day, type, heavy} round-trip; an unknown type is dropped; one entry per day (heavy wins)', () => {
    expect(repo.parsePriorLifting('[{"day":2,"type":"push","heavy":true},{"day":5,"type":"bogus","heavy":true},{"day":1,"type":"pull","heavy":false},{"day":1,"type":"legs","heavy":true}]'))
      .toEqual([{ day: 1, type: 'legs', heavy: true }, { day: 2, type: 'push', heavy: true }]);
  });
});
