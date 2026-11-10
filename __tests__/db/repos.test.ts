import { generateWeek } from '../../src/engine';
import type { Db } from '../../src/db/driver';
import * as repo from '../../src/db/repos';
import { migrate, MIGRATIONS } from '../../src/db/schema';
import { SYNC_TABLES } from '../../src/sync/engine';
import { BOXER, BOXER_SPORT, camp, WEEK_START } from '../engine/fixtures';
import { memoryDb } from './sqljs';

let db: Db;
beforeEach(async () => {
  db = await memoryDb();
  await migrate(db);
});

describe('migrations', () => {
  it('runs once and is re-runnable', async () => {
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    expect(v?.user_version).toBe(MIGRATIONS.length);
  });

  it('every synced table has sync columns', async () => {
    for (const t of SYNC_TABLES.map((x) => x.name)) {
      const cols = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`, [])).map((c) => c.name);
      expect(cols).toEqual(expect.arrayContaining(['id', 'user_id', 'created_at', 'updated_at', 'deleted_at']));
    }
  });
});

describe('repositories', () => {
  it('profile round-trips', async () => {
    expect(await repo.getProfile(db)).toBeNull();
    const p = { ...BOXER, liftingDaysPerWeek: 5 as const, goal: 'size' as const, split: 'ppl' as const, planStartDate: WEEK_START };
    await repo.saveProfile(db, p);
    expect(await repo.getProfile(db)).toEqual(p);
    await repo.saveProfile(db, { ...BOXER, units: 'lb', planStartDate: WEEK_START });
    expect((await repo.getProfile(db))?.units).toBe('lb');
  });

  it('sport schedule replace soft-deletes removed sessions', async () => {
    await repo.replaceSportSessions(db, BOXER_SPORT);
    expect(await repo.getSportSessions(db)).toEqual(BOXER_SPORT);
    await repo.replaceSportSessions(db, BOXER_SPORT.slice(0, 2));
    expect(await repo.getSportSessions(db)).toHaveLength(2);
    const dead = await db.getAllAsync<{ id: string }>('SELECT id FROM sport_sessions WHERE deleted_at IS NOT NULL', []);
    expect(dead).toHaveLength(3);
  });

  it('week overrides: ops in order, per week, cleared by soft delete', async () => {
    await repo.addWeekOverride(db, { id: 'o1', weekStart: WEEK_START, op: 'move', sportSessionId: 's0', weekday: 4 }, '2026-11-09T10:00:00.000Z');
    await repo.addWeekOverride(db, { id: 'o2', weekStart: WEEK_START, op: 'add', weekday: 6, intensity: 'hard', timeOfDay: 'am' }, '2026-11-09T11:00:00.000Z');
    await repo.addWeekOverride(db, { id: 'o3', weekStart: '2026-11-16', op: 'drop', sportSessionId: 's1' }, '2026-11-09T09:00:00.000Z');
    expect((await repo.getWeekOverrides(db)).map((o) => o.id)).toEqual(['o1', 'o2', 'o3']);
    expect((await repo.getWeekOverrides(db))[1]).toEqual({ id: 'o2', weekStart: WEEK_START, op: 'add', weekday: 6, intensity: 'hard', timeOfDay: 'am' });
    await repo.clearWeekOverrides(db, WEEK_START);
    expect((await repo.getWeekOverrides(db)).map((o) => o.id)).toEqual(['o3']);
    expect(await db.getAllAsync('SELECT id FROM week_overrides WHERE deleted_at IS NOT NULL', [])).toHaveLength(2);
  });

  it('camp + check-in + kv round-trip', async () => {
    await repo.saveCamp(db, camp('2027-01-10'));
    expect((await repo.getActiveCamp(db))?.eventDate).toBe('2027-01-10');
    await repo.saveCamp(db, { ...camp('2027-01-10'), active: false });
    expect(await repo.getActiveCamp(db)).toBeNull();

    const c = { id: 'ci', date: WEEK_START, hardSportLast24h: true, soreness: 4, energy: 2, pain: { region: 'knee', severity: 'mild' } } as const;
    await repo.saveCheckIn(db, c);
    expect(await repo.getCheckIn(db, WEEK_START)).toEqual({ ...c, overrideRed: false });

    await repo.saveCheckIn(db, { ...c, id: 'ci2', soreness: 1 });
    await repo.saveCheckIn(db, { ...c, id: 'ci3', date: '2026-11-10', pain: null, training: 'after', trainingIntensity: 'hard' });
    expect(await repo.getCheckIn(db, '2026-11-10')).toMatchObject({ training: 'after', trainingIntensity: 'hard' });
    const all = await repo.getCheckIns(db);
    expect(all.map((x) => x.date)).toEqual(['2026-11-10', WEEK_START]);

    await repo.saveCamp(db, camp('2027-02-01'));
    expect(await repo.getCampNote(db, 'c1')).toBeNull();
    await repo.saveCampNote(db, 'c1', 'Won on points');
    await repo.saveCampNote(db, 'c1', 'Won on points. Gas tank held.');
    expect(await repo.getCampNote(db, 'c1')).toBe('Won on points. Gas tank held.');
    await repo.saveCamp(db, { ...camp('2027-02-01'), endedAt: '2027-01-20' });
    expect((await repo.getActiveCamp(db))?.endedAt).toBe('2027-01-20');
    expect((await repo.getCamps(db)).map((x) => x.id)).toEqual(['c1']);

    await repo.kvSet(db, 'a', '1');
    await repo.kvSet(db, 'a', '2');
    expect(await repo.kvGet(db, 'a')).toBe('2');
    expect(await repo.kvGet(db, 'missing')).toBeNull();
  });

  it('workout lifecycle: start → log sets → finish', async () => {
    const [plan] = generateWeek({ profile: BOXER, sportSessions: BOXER_SPORT, logs: [], weekStart: WEEK_START });
    const w = await repo.startWorkout(db, plan, '2026-11-13T18:00:00.000Z');
    expect((await repo.startWorkout(db, plan)).startedAt).toBe(w.startedAt); // idempotent
    const ex = plan.exercises[0].exerciseId;
    for (let i = 0; i < 3; i++) {
      await repo.logSet(db, { id: `s${i}`, sessionId: plan.id, exerciseId: ex, setIndex: i, reps: 5, load: 60, rir: 2, completedAt: `2026-11-13T18:1${i}:00.000Z` });
    }
    await repo.deleteSet(db, 's2');
    const done = await repo.finishWorkout(db, plan.id, '2026-11-13T18:47:00.000Z');
    expect(done).toMatchObject({ durationMin: 47, setsLogged: 2 });
    expect(await repo.getLoggedSets(db)).toHaveLength(2);
    const [stored] = await repo.getWorkouts(db);
    expect(stored.plan).toEqual(plan);
    expect(stored.completedAt).toBe('2026-11-13T18:47:00.000Z');
    expect(await repo.finishWorkout(db, 'nope')).toBeNull();
  });
});
