// Logged loads keep the unit they were logged in; the app shows them in the athlete's current unit.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import * as repo from '../../src/db/repos';
import { LOAD_UNITS_VERSION, MIGRATIONS, migrate } from '../../src/db/schema';
import { convertLoad, loadsIn } from '../../src/state/loadUnits';
import { SYNC_TABLES } from '../../src/sync/engine';
import { fromKg, toKg } from '../../src/nutrition/day';
import { BOXER, BOXER_SPORT, WEEK_START } from '../engine/fixtures';
import { mvpDb } from './mvpFixture';
import { memoryDb } from './sqljs';

const set = (over: object = {}) => ({ id: 's1', sessionId: 'w1', exerciseId: 'back_squat', setIndex: 0, reps: 5, load: 100, completedAt: '2026-11-10T10:00:00.000Z', ...over });

describe('load units', () => {
  it('converts to the nearest 0.5 in the new unit', () => {
    expect(convertLoad(100, 'kg', 'lb')).toBe(220.5);
    expect(convertLoad(225, 'lb', 'kg')).toBe(102);
    expect(convertLoad(60, 'kg', 'kg')).toBe(60);
  });

  it('shows every set in the current unit; untagged sets are left alone', () => {
    const out = loadsIn([set({ units: 'kg' }), set({ id: 's2', units: 'lb', load: 135 }), set({ id: 's3' }), set({ id: 's4', units: 'kg', load: undefined })], 'lb');
    expect(out.map((s) => [s.load, s.units])).toEqual([[220.5, 'lb'], [135, 'lb'], [100, undefined], [undefined, 'kg']]);
  });

  it('migration tags existing sets with the profile unit; new sets store their unit', async () => {
    expect(MIGRATIONS.length).toBeGreaterThanOrEqual(LOAD_UNITS_VERSION);
    const db = await mvpDb();
    await migrate(db, LOAD_UNITS_VERSION - 1);
    const units = (await repo.getProfile(db))!.units;
    await migrate(db);
    const sets = await repo.getLoggedSets(db);
    expect(sets.length).toBeGreaterThan(0);
    expect(sets.every((s) => s.units === units)).toBe(true);

    const fresh = await memoryDb();
    await migrate(fresh);
    await repo.completeOnboarding(fresh, { profile: { ...BOXER, units: 'lb', planStartDate: WEEK_START }, sport: BOXER_SPORT });
    await repo.logSet(fresh, set({ units: 'lb', load: 185 }));
    expect((await repo.getLoggedSets(fresh))[0]).toMatchObject({ load: 185, units: 'lb' });
  });

  it('syncs; the server has the column', () => {
    expect(SYNC_TABLES.find((t) => t.name === 'logged_sets')!.columns).toContain('units');
    const dir = join(__dirname, '../../supabase/migrations');
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    expect(sql).toMatch(/alter table public\.logged_sets add column if not exists units text/);
  });

  it('body weight typed in lb reads back exactly (no 160 → 160.1 drift)', () => {
    for (let lb = 80; lb <= 400; lb += 0.5) expect(fromKg(toKg(lb, 'lb'), 'lb')).toBe(lb);
    for (let kg = 35; kg <= 180; kg += 0.1) expect(fromKg(toKg(Math.round(kg * 10) / 10, 'kg'), 'kg')).toBe(Math.round(kg * 10) / 10);
  });
});
