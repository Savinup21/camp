// Seasons storage (all-sports Part 4): v16 migration keeps every row, round-trips, syncs, and the server accepts it.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import * as repo from '../../src/db/repos';
import { ALL_TABLES, migrate, SEASONS_VERSION } from '../../src/db/schema';
import type { Season } from '../../src/engine/types';
import { CARDIO_LABEL } from '../../src/nutrition/goals';
import { SYNC_TABLES } from '../../src/sync/engine';
import { draftToResult, seasonEndFor } from '../../src/state/draftToProfile';
import { INITIAL_DRAFT } from '../../src/state/onboardingDraft';
import { mvpDb } from './mvpFixture';
import { memoryDb } from './sqljs';

const fresh = async () => { const db = await memoryDb(); await migrate(db); return db; };
const S: Season = { id: 's1', startDate: '2027-01-09', endDate: '2027-03-27', createdAt: '2026-12-21', active: true };
const migrations = join(__dirname, '../../supabase/migrations');
const sql = readdirSync(migrations).sort().map((f) => readFileSync(join(migrations, f), 'utf8')).join('\n');

describe('seasons storage', () => {
  it('v16 creates seasons; an older database keeps its profile', async () => {
    expect(SEASONS_VERSION).toBe(16);
    const db = await mvpDb();
    await migrate(db, SEASONS_VERSION - 1);
    const before = await repo.getProfile(db);
    await migrate(db, SEASONS_VERSION);
    const cols = (await db.getAllAsync<{ name: string }>('PRAGMA table_info(seasons)', [])).map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(['id', 'user_id', 'start_date', 'end_date', 'active', 'ended_at', 'created_at', 'updated_at', 'deleted_at']));
    expect(await repo.getProfile(db)).toEqual(before);
    expect(ALL_TABLES).toContain('seasons');
  });

  it('round-trips, ends early, and closes', async () => {
    const db = await fresh();
    expect(await repo.getActiveSeason(db)).toBeNull();
    await repo.saveSeason(db, S);
    expect(await repo.getActiveSeason(db)).toEqual(S);
    await repo.saveSeason(db, { ...S, endedAt: '2027-02-01' });
    expect(await repo.getActiveSeason(db)).toEqual({ ...S, endedAt: '2027-02-01' });
    await repo.saveSeason(db, { ...S, active: false });
    expect(await repo.getActiveSeason(db)).toBeNull();
    expect(await repo.getSeasons(db)).toHaveLength(1);
  });

  it('never stores an end before the start (the server would reject the row and stall sync)', async () => {
    const db = await fresh();
    await repo.saveSeason(db, { ...S, endDate: '2026-12-01' });
    expect((await repo.getActiveSeason(db))!.endDate).toBe(S.startDate);
  });

  it('syncs every column the server table has', () => {
    const spec = SYNC_TABLES.find((t) => t.name === 'seasons')!;
    expect(spec.columns).toEqual(expect.arrayContaining(['id', 'start_date', 'end_date', 'active', 'ended_at', 'created_at', 'updated_at', 'deleted_at']));
    expect(sql).toContain('create table public.seasons');
    for (const c of spec.columns) expect(sql.slice(sql.indexOf('create table public.seasons'))).toContain(c);
  });

  it('the server accepts every cardio type the app logs', () => {
    const latest = readdirSync(migrations).sort().reverse().map((f) => readFileSync(join(migrations, f), 'utf8'))
      .find((t) => t.includes('cardio_entries_type_check check'))!;
    const check = latest.slice(latest.indexOf('cardio_entries_type_check check'));
    for (const t of Object.keys(CARDIO_LABEL)) expect(check).toContain(`'${t}'`);
  });
});

describe('onboarding → season', () => {
  const base = { ...INITIAL_DRAFT, experience: 'intermediate' as const, ageBand: '18_plus' as const };
  it('a season sport saves its dates as a season, not a camp', () => {
    const r = draftToResult({ ...base, sport: 'basketball', eventDate: '2027-01-09', seasonEnd: '2027-03-27' }, '2026-12-21');
    expect(r.camp).toBeNull();
    expect(r.season).toMatchObject({ startDate: '2027-01-09', endDate: '2027-03-27', active: true });
  });
  it('a date-driven sport saves a camp, never a season', () => {
    const r = draftToResult({ ...base, sport: 'boxing', eventDate: '2027-01-09', eventType: 'fight' }, '2026-12-21');
    expect(r.season).toBeNull();
    expect(r.camp).toMatchObject({ eventDate: '2027-01-09' });
  });
  it('no last game yet → a 12-week season; never ends before it starts', () => {
    expect(seasonEndFor('2027-01-09', null)).toBe('2027-04-02');
    expect(seasonEndFor('2027-01-09', '2026-12-01')).toBe('2027-04-02');
    expect(seasonEndFor('2027-01-09', '2027-02-01')).toBe('2027-02-01');
  });
});
