// Training preferences on the profile: intensity, Every week (favourites), Never. Stored on the profile row, tolerant on read, synced.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import * as repo from '../../src/db/repos';
import { EXERCISE_PREFS_VERSION, MIGRATIONS, migrate } from '../../src/db/schema';
import { SYNC_TABLES } from '../../src/sync/engine';
import { BOXER, WEEK_START } from '../engine/fixtures';
import { mvpDb } from './mvpFixture';
import { memoryDb } from './sqljs';

const fresh = async () => { const db = await memoryDb(); await migrate(db); return db; };

describe('profile training preferences storage', () => {
  it('v14 adds profile.intensity, favourites and never; older databases keep their profile', async () => {
    expect(EXERCISE_PREFS_VERSION).toBe(14);
    expect(MIGRATIONS.length).toBeGreaterThanOrEqual(EXERCISE_PREFS_VERSION);
    const db = await mvpDb();
    await migrate(db, EXERCISE_PREFS_VERSION - 1);
    const before = await repo.getProfile(db);
    await migrate(db, EXERCISE_PREFS_VERSION);
    const cols = (await db.getAllAsync<{ name: string }>('PRAGMA table_info(profile)', [])).map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(['intensity', 'favourites', 'never']));
    expect(await repo.getProfile(db)).toEqual(before);
  });

  it('round-trips intensity, favourites and never', async () => {
    const db = await fresh();
    await repo.saveProfile(db, { ...BOXER, planStartDate: WEEK_START, intensity: 'hard', favourites: ['back_squat'], never: ['goblet_squat'] });
    expect(await repo.getProfile(db)).toMatchObject({ intensity: 'hard', favourites: ['back_squat'], never: ['goblet_squat'] });
  });

  it('absent and empty read back as absent', async () => {
    const db = await fresh();
    await repo.saveProfile(db, { ...BOXER, planStartDate: WEEK_START, intensity: 'hard', favourites: ['back_squat'], never: ['goblet_squat'] });
    await repo.saveProfile(db, { ...BOXER, planStartDate: WEEK_START, favourites: [], never: [] });
    const p = (await repo.getProfile(db))!;
    expect(p.intensity).toBeUndefined();
    expect(p.favourites).toBeUndefined();
    expect(p.never).toBeUndefined();
  });

  it('drops unknown exercise ids and junk from stored lists', () => {
    expect(repo.parseIdList('["back_squat","gone_lift",3]')).toEqual(['back_squat']);
    expect(repo.parseIdList('["back_squat","back_squat"]')).toEqual(['back_squat']);
    expect(repo.parseIdList('not json')).toBeUndefined();
    expect(repo.parseIdList('{"a":1}')).toBeUndefined();
    expect(repo.parseIdList('["gone_lift"]')).toBeUndefined();
    expect(repo.parseIdList(null)).toBeUndefined();
  });

  it('ignores an unknown stored intensity', async () => {
    const db = await fresh();
    await repo.saveProfile(db, { ...BOXER, planStartDate: WEEK_START });
    await db.runAsync("UPDATE profile SET intensity = 'insane'", []);
    expect((await repo.getProfile(db))!.intensity).toBeUndefined();
  });

  it('syncs, and the server has the columns', () => {
    expect(SYNC_TABLES.find((t) => t.name === 'profile')!.columns).toEqual(expect.arrayContaining(['intensity', 'favourites', 'never']));
    const dir = join(__dirname, '../../supabase/migrations');
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    for (const c of ['intensity', 'favourites', 'never']) expect(sql).toMatch(new RegExp(`alter table public\\.profile add column if not exists ${c} text`));
    expect(sql).toMatch(/intensity in \('normal', ?'hard'\)/);
  });
});
