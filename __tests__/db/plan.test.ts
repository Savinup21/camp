// Stored plans: future regeneration never touches history; runs freeze their plan; ties resolve deterministically.
import { addDays, generatePlan, type PlannedSession } from '../../src/engine';
import type { Db } from '../../src/db/driver';
import * as repo from '../../src/db/repos';
import { migrate } from '../../src/db/schema';
import { profile, WEEK_START } from '../engine/fixtures';
import { memoryDb } from './sqljs';

let db: Db;
beforeEach(async () => {
  db = await memoryDb();
  await migrate(db);
});

const plan = (fromDate = WEEK_START, days: 2 | 3 = 3) => generatePlan({
  profile: profile({ liftingDaysPerWeek: days }), recurringSchedule: [], weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate, horizonDays: 13, planStartDate: WEEK_START,
});

describe('saved workouts in the stored plan', () => {
  it('a stored saved-workout session still shows the workout name', async () => {
    const { savedSession } = jest.requireActual('../../src/engine/saved') as typeof import('../../src/engine/saved');
    const { sessionTitle } = jest.requireActual('../../src/ui/labels') as typeof import('../../src/ui/labels');
    const s = savedSession({ id: 'w1', name: 'My Push Day', planUse: true, exercises: [{ exerciseId: 'db_bench', sets: 4, reps: '6', targetRir: 2, restSec: 120 }] },
      { date: WEEK_START, kind: 'upper', variant: 'push', phase: 'general', profile: profile() });
    expect(sessionTitle(s)).toBe('My Push Day');
    await repo.replaceFuturePlan(db, WEEK_START, [s]);
    const [back] = await repo.getFuturePlan(db, WEEK_START);
    expect(sessionTitle(back)).toBe('My Push Day');
  });
});

describe('future plan', () => {
  it('stores and reloads the plan exactly', async () => {
    const p = plan();
    await repo.replaceFuturePlan(db, WEEK_START, p);
    expect(await repo.getFuturePlan(db, WEEK_START)).toEqual(p);
  });

  it('regeneration replaces future unstarted sessions only', async () => {
    const first = plan();
    await repo.replaceFuturePlan(db, WEEK_START, first);
    const started = first[0];
    await repo.startWorkout(db, started, `${started.date}T18:00:00.000Z`);
    // Regenerate from mid-week with a different plan shape (2 days) — history must not move.
    const today = addDays(WEEK_START, 3);
    const next = plan(today, 2);
    await repo.replaceFuturePlan(db, today, next);
    const future = await repo.getFuturePlan(db, today);
    expect(future.map((s) => s.id)).toEqual(next.map((s) => s.id));
    // Planned rows before `today` that were never started are left as they were.
    const before = first.filter((s) => s.date < today && s.id !== started.id);
    expect((await repo.getFuturePlan(db, WEEK_START)).filter((s) => s.date < today).map((s) => s.id)).toEqual(before.map((s) => s.id));
    // The started session is history: unchanged and not in the future plan.
    const [w] = await repo.getWorkouts(db);
    expect(w.plan).toEqual(started);
    expect(future.some((s) => s.id === started.id)).toBe(false);
  });

  it('a regenerated session that collides with a started one never overwrites it', async () => {
    const p = plan();
    await repo.startWorkout(db, p[0], `${p[0].date}T18:00:00.000Z`);
    const altered: PlannedSession = { ...p[0], exercises: [], why: 'changed' };
    await repo.replaceFuturePlan(db, WEEK_START, [altered, ...p.slice(1)]);
    expect((await repo.getWorkouts(db))[0].plan).toEqual(p[0]);
  });

  it('removed future sessions are soft-deleted with their exercises (so the deletion syncs)', async () => {
    const p = plan();
    await repo.replaceFuturePlan(db, WEEK_START, p);
    await repo.replaceFuturePlan(db, WEEK_START, p.slice(1));
    const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM planned_exercises WHERE planned_session_id = ? AND deleted_at IS NOT NULL', [p[0].id]);
    expect(n?.n).toBe(p[0].exercises.length);
  });
});

describe('session runs', () => {
  it('start → swap → finish keeps the frozen plan, counts sets, marks done', async () => {
    const [s] = plan();
    await repo.replaceFuturePlan(db, WEEK_START, [s]);
    await repo.startWorkout(db, s, '2026-11-09T18:00:00.000Z', true);
    const swapped: PlannedSession = { ...s, exercises: [{ ...s.exercises[0], exerciseId: 'goblet_squat' }, ...s.exercises.slice(1, 2)] };
    await repo.updateWorkoutPlan(db, s.id, swapped);
    await repo.logSet(db, { id: 'x1', sessionId: s.id, exerciseId: 'goblet_squat', setIndex: 0, reps: 8, load: 24, rir: 2, completedAt: '2026-11-09T18:10:00.000Z' });
    const done = await repo.finishWorkout(db, s.id, '2026-11-09T18:52:00.000Z');
    expect(done).toMatchObject({ status: 'finished', overrideRed: true, durationMin: 52, setsLogged: 1 });
    expect(done?.plan.exercises.map((e) => e.exerciseId)).toEqual(['goblet_squat', s.exercises[1].exerciseId]);
    expect(await repo.getFuturePlan(db, WEEK_START)).toEqual([]); // no longer 'planned'
    const status = await db.getFirstAsync<{ status: string }>('SELECT status FROM planned_sessions WHERE id = ?', [s.id]);
    expect(status?.status).toBe('done');
    expect(await repo.finishWorkout(db, 'nope')).toBeNull();
  });
});

describe('ties and per-date rules', () => {
  it('check-ins: newest edit wins; exact tie → higher id wins', async () => {
    const base = { date: WEEK_START, hardSportLast24h: false, soreness: 2 as const, energy: 3 as const, pain: null };
    await db.runAsync(
      `INSERT INTO check_ins (id, date, hard_sport, soreness, energy, created_at, updated_at) VALUES ('a', ?, 0, 1, 3, 't', '2020-01-01T10:00:00.000Z'), ('b', ?, 0, 5, 3, 't', '2020-01-01T10:00:00.000Z')`,
      [WEEK_START, WEEK_START],
    );
    expect((await repo.getCheckIn(db, WEEK_START))?.id).toBe('b');
    await repo.saveCheckIn(db, { ...base, id: 'a' }); // edited later → wins
    expect((await repo.getCheckIn(db, WEEK_START))?.id).toBe('a');
  });

  it('red-day override lives on the check-in', async () => {
    await repo.saveCheckIn(db, { id: 'c', date: WEEK_START, hardSportLast24h: true, hardSoon: true, soreness: 5, energy: 1, pain: null });
    await repo.setOverrideRed(db, WEEK_START, true);
    expect(await repo.getCheckIn(db, WEEK_START)).toMatchObject({ overrideRed: true, hardSoon: true });
    await repo.setOverrideRed(db, WEEK_START, false);
    expect((await repo.getCheckIn(db, WEEK_START))?.overrideRed).toBe(false);
  });
});

describe('skipped exercises (v5)', () => {
  it('round-trip through storage and sync columns', async () => {
    const [s] = plan();
    await repo.startWorkout(db, s, '2026-11-09T18:00:00.000Z');
    const early = { ...s, exercises: s.exercises.map((e, i) => (i > 0 ? { ...e, skipped: true } : e)) };
    await repo.updateWorkoutPlan(db, s.id, early);
    expect((await repo.getWorkouts(db))[0].plan).toEqual(early);
  });

  it('v5 patches a database from an earlier v4 build that lacks the column', async () => {
    const old = await memoryDb();
    await migrate(old, 4);
    await old.execAsync('ALTER TABLE planned_exercises DROP COLUMN skipped');
    await migrate(old);
    const cols = await old.getAllAsync<{ name: string }>('PRAGMA table_info(planned_exercises)', []);
    expect(cols.map((c) => c.name)).toContain('skipped');
  });
});
