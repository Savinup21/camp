// profile.layout (fixed weekly layout): stored as JSON on the profile row, tolerant on read, synced.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import * as repo from '../../src/db/repos';
import { LAYOUT_VERSION, MIGRATIONS, migrate } from '../../src/db/schema';
import { SYNC_TABLES } from '../../src/sync/engine';
import { BOXER, WEEK_START } from '../engine/fixtures';
import { mvpDb } from './mvpFixture';
import { memoryDb } from './sqljs';

const fresh = async () => { const db = await memoryDb(); await migrate(db); return db; };

describe('profile.layout storage', () => {
  it('is a local migration; older databases keep their profile and read no layout', async () => {
    expect(MIGRATIONS.length).toBeGreaterThanOrEqual(LAYOUT_VERSION);
    const db = await mvpDb();
    await migrate(db, LAYOUT_VERSION - 1);
    const before = await repo.getProfile(db);
    await migrate(db);
    expect(await repo.getProfile(db)).toEqual(before);
  });

  it('round-trips pinned sessions, variants and rest days', async () => {
    const db = await fresh();
    const layout = { 0: { kind: 'lower' as const }, 2: { kind: 'upper' as const, variant: 'pull' as const }, 6: 'rest' as const };
    await repo.saveProfile(db, { ...BOXER, planStartDate: WEEK_START, layout });
    expect((await repo.getProfile(db))!.layout).toEqual(layout);
    await repo.saveProfile(db, { ...BOXER, planStartDate: WEEK_START });
    expect((await repo.getProfile(db))!.layout).toBeUndefined();
  });

  it('drops bad entries instead of failing', () => {
    expect(repo.parseLayout('{"0":{"kind":"lower"},"1":{"kind":"nope"},"9":"rest","3":"rest","4":{"kind":"upper","variant":"x"}}'))
      .toEqual({ 0: { kind: 'lower' }, 3: 'rest', 4: { kind: 'upper' } });
    expect(repo.parseLayout('not json')).toBeUndefined();
    expect(repo.parseLayout(null)).toBeUndefined();
    expect(repo.parseLayout('{}')).toBeUndefined();
  });

  it('syncs, and the server has the column', () => {
    expect(SYNC_TABLES.find((t) => t.name === 'profile')!.columns).toContain('layout');
    const dir = join(__dirname, '../../supabase/migrations');
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    expect(sql).toMatch(/alter table public\.profile add column if not exists layout text/);
  });
});
