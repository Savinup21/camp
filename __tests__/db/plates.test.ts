// Plates storage (Fuel, FormX port): v17 adds plate_id / plate_name; a plate saves (and an edit replaces) in one go; syncs.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import * as repo from '../../src/db/repos';
import { migrate, PLATES_VERSION } from '../../src/db/schema';
import type { FoodEntry } from '../../src/nutrition/types';
import { SYNC_TABLES } from '../../src/sync/engine';
import { mvpDb } from './mvpFixture';
import { memoryDb } from './sqljs';

const fresh = async () => { const db = await memoryDb(); await migrate(db); return db; };
const e = (over: Partial<FoodEntry> & { id: string }): FoodEntry => ({
  date: '2026-12-23', meal: 'lunch', name: 'Rice', source: 'photo', grams: 200, kcal: 260, proteinG: 5, carbsG: 56, fatG: 1, loggedAt: '2026-12-23T12:00:00Z', ...over,
});

describe('plates storage', () => {
  it('v17 adds the columns; an older database keeps its foods (no plate)', async () => {
    expect(PLATES_VERSION).toBe(17);
    const db = await mvpDb();
    await migrate(db, PLATES_VERSION - 1);
    await repo.saveFoodEntry(db, e({ id: 'old' })).catch(() => undefined);
    const before = await db.getAllAsync<Record<string, unknown>>('SELECT id, name FROM food_entries ORDER BY id', []);
    await migrate(db, PLATES_VERSION);
    const cols = (await db.getAllAsync<{ name: string }>('PRAGMA table_info(food_entries)', [])).map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(['plate_id', 'plate_name']));
    expect(await db.getAllAsync('SELECT id, name FROM food_entries ORDER BY id', [])).toEqual(before);
    // Running it twice is harmless.
    await migrate(db, PLATES_VERSION);
  });

  it('round-trips plate id and name; single foods have neither', async () => {
    const db = await fresh();
    await repo.saveFoodEntries(db, [e({ id: '1', plateId: 'P', plateName: 'Bowl' }), e({ id: '2', plateId: 'P', plateName: 'Bowl', name: 'Beans' })]);
    await repo.saveFoodEntry(db, e({ id: '3', source: 'custom' }));
    const got = await repo.getFoodEntries(db, '2026-12-23');
    expect(got.map((x) => [x.id, x.plateId, x.plateName])).toEqual([['1', 'P', 'Bowl'], ['2', 'P', 'Bowl'], ['3', undefined, undefined]]);
    expect(got[2]).not.toHaveProperty('plateId');
  });

  it('editing a plate replaces its foods in one transaction; undo brings them back', async () => {
    const db = await fresh();
    await repo.saveFoodEntries(db, [e({ id: '1', plateId: 'P' }), e({ id: '2', plateId: 'P' })]);
    await repo.saveFoodEntries(db, [e({ id: '9', plateId: 'Q', grams: 100, kcal: 130 })], ['1', '2']);
    expect((await repo.getFoodEntries(db, '2026-12-23')).map((x) => x.id)).toEqual(['9']);
    // Replaced foods are soft-deleted (they sync as deleted), never hard-deleted.
    expect((await db.getAllAsync<{ n: number }>('SELECT COUNT(*) AS n FROM food_entries WHERE deleted_at IS NOT NULL', []))[0]!.n).toBe(2);
    for (const id of ['1', '2']) await repo.restoreFoodEntry(db, id);
    expect((await repo.getFoodEntries(db, '2026-12-23')).length).toBe(3);
  });

  it('a failed plate save writes nothing', async () => {
    const db = await fresh();
    const bad = { ...e({ id: '2' }), kcal: undefined as unknown as number };
    await expect(repo.saveFoodEntries(db, [e({ id: '1', plateId: 'P' }), bad])).rejects.toBeTruthy();
    expect(await repo.getFoodEntries(db, '2026-12-23')).toEqual([]);
  });

  it('plate names are capped at 80 (the server check)', async () => {
    const db = await fresh();
    await repo.saveFoodEntry(db, e({ id: '1', plateId: 'P', plateName: 'x'.repeat(200) }));
    expect((await repo.getFoodEntries(db, '2026-12-23'))[0]!.plateName).toHaveLength(80);
  });

  it('syncs both columns, and the server has them', () => {
    const spec = SYNC_TABLES.find((t) => t.name === 'food_entries')!;
    expect(spec.columns).toEqual(expect.arrayContaining(['plate_id', 'plate_name']));
    const dir = join(__dirname, '../../supabase/migrations');
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    expect(sql).toMatch(/alter table public\.food_entries add column if not exists plate_id text/);
    expect(sql).toMatch(/alter table public\.food_entries add column if not exists plate_name text/);
  });
});
