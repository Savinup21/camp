// Log overhaul (D14): v8 storage, extra vs replace in the plan, recomputeRun, inferKind, history + bests.
import { addDays, customExercise, customSession, inferKind, type LoggedSet } from '../../src/engine';
import * as repo from '../../src/db/repos';
import { migrate } from '../../src/db/schema';
import { bestsByLift, buildHistory, monthActivity } from '../../src/state/history';
import { planWeek, type PlanData } from '../../src/state/planCore';
import { BOXER, BOXER_SPORT, WEEK_START } from '../engine/fixtures';
import { memoryDb } from '../db/sqljs';

describe('inferKind', () => {
  it('maps exercise lists to a session kind the planner understands', () => {
    expect(inferKind(['back_squat', 'barbell_rdl'])).toBe('lower');
    expect(inferKind(['db_bench', 'pull_up'])).toBe('upper');
    expect(inferKind(['back_squat', 'db_bench'])).toBe('full_body');
    expect(inferKind(['box_jump', 'mb_slam'])).toBe('power');
    expect(inferKind(['cat_cow', 'thoracic_rotation'])).toBe('recovery');
    expect(inferKind(['bw_squat', 'thoracic_rotation'])).toBe('recovery'); // bodyweight squat isn't heavy legs
  });
  it('custom sessions are marked and get editable default doses', () => {
    const s = customSession('x', WEEK_START, [customExercise('back_squat'), customExercise('cat_cow')]);
    expect(s).toMatchObject({ origin: 'custom', kind: 'lower', date: WEEK_START });
    expect(s.exercises[0]).toMatchObject({ sets: 3, reps: '8-12' });
  });
});

describe('extra vs replace (ask each time)', () => {
  const base: PlanData = { profile: { ...BOXER, planStartDate: WEEK_START }, sport: BOXER_SPORT, camp: null, overrides: [], logs: [], checkIns: [], forceOriginal: [] };
  const plain = planWeek(base, WEEK_START)!;
  const day = plain.sessions[0];
  const custom = customSession('c1', day.date, [customExercise('db_bench')]);

  it('"this was the planned lift" replaces it; the run is that day', () => {
    const w = planWeek({ ...base, runs: [{ id: 'c1', date: day.date, status: 'finished', plan: custom }] }, WEEK_START, 'full', day.date)!;
    expect(w.sessions.filter((s) => s.date === day.date).map((s) => s.id)).toEqual(['c1']);
    expect(w.status.c1).toBe('done');
  });
  it('"extra session" leaves the planned lift due and shows both', () => {
    const w = planWeek({ ...base, runs: [{ id: 'c1', date: day.date, status: 'finished', plan: custom, extra: true }] }, WEEK_START, 'full', day.date)!;
    const ids = w.sessions.filter((s) => s.date === day.date).map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['c1', day.id]));
    expect(w.status[day.id]).toBe('planned');
  });
});

describe('v8 storage', () => {
  it('extra + note + origin round-trip; recomputeRun recounts and edits', async () => {
    const db = await memoryDb();
    await migrate(db);
    const plan = customSession('r1', '2026-11-08', [customExercise('db_bench')]);
    await repo.startWorkout(db, plan, '2026-11-08T12:00:00.000Z', false, true);
    await repo.finishWorkout(db, 'r1', '2026-11-08T13:00:00.000Z');
    const set: LoggedSet = { id: 's1', sessionId: 'r1', exerciseId: 'db_bench', setIndex: 0, reps: 8, load: 30, completedAt: '2026-11-08T12:10:00.000Z' };
    await repo.logSet(db, set);
    await repo.logSet(db, { ...set, id: 's2', setIndex: 1 });
    await repo.recomputeRun(db, 'r1', { note: '  felt strong ', durationMin: 75 });
    let [w] = await repo.getWorkouts(db);
    expect(w).toMatchObject({ extra: true, note: 'felt strong', durationMin: 75, setsLogged: 2 });
    expect(w.plan.origin).toBe('custom');
    await repo.deleteSet(db, 's2');
    await repo.recomputeRun(db, 'r1', { note: '' });
    [w] = await repo.getWorkouts(db);
    expect(w.setsLogged).toBe(1);
    expect(w.note).toBeUndefined();
    await repo.restoreSet(db, 's2');
    expect((await repo.getLoggedSets(db)).map((s) => s.id).sort()).toEqual(['s1', 's2']);
    // Editing a finished session's exercises keeps it done (not back to "started").
    await repo.updateWorkoutPlan(db, 'r1', { ...plan, exercises: [...plan.exercises, customExercise('pull_up')] });
    const st = await db.getFirstAsync<{ status: string }>('SELECT status FROM planned_sessions WHERE id = ?', ['r1']);
    expect(st?.status).toBe('done');
  });
  it('training logs keep rounds, notes, link and burn flag', async () => {
    const db = await memoryDb();
    await migrate(db);
    const c = { id: 't1', date: '2026-11-08', type: 'boxing_sparring' as const, durationMin: 18, intensity: 'vigorous' as const, kcal: 200, manual: false,
      loggedAt: '2026-11-08T19:00:00.000Z', rounds: 6, roundMin: 3, notes: 'sharp jab', sportSessionId: 'sp1', burn: false };
    await repo.saveCardio(db, c);
    expect(await repo.getCardio(db, '2026-11-08')).toEqual([c]);
  });
});

describe('history + bests', () => {
  const w = (id: string, date: string, extra = false, custom = false) => ({
    id, date, kind: 'upper', phase: 'general', status: 'finished', overrideRed: false, startedAt: `${date}T10:00:00.000Z`,
    completedAt: `${date}T11:00:00.000Z`, setsLogged: 3, extra, plan: { exercises: [], ...(custom ? { origin: 'custom' } : {}) },
  }) as unknown as repo.Workout;
  const t = (id: string, date: string, type: 'boxing_sparring' | 'run', at = '18') => ({
    id, date, type, durationMin: 30, intensity: 'moderate', kcal: 200, manual: false, burn: true, loggedAt: `${date}T${at}:00:00.000Z`,
  }) as repo.CardioEntry;

  it('merges by day, newest first; filters', () => {
    const ws = [w('a', '2026-11-08'), w('b', '2026-11-06', false, true), w('c', '2026-11-08', true)];
    const ts = [t('x', '2026-11-08', 'boxing_sparring'), t('y', '2026-10-30', 'run')];
    const all = buildHistory(ws, ts);
    expect(all.map((g) => g.date)).toEqual(['2026-11-08', '2026-11-06', '2026-10-30']);
    expect(all[0].items.map((i) => (i.type === 'lift' ? i.w.id : i.c.id))).toEqual(['x', 'a', 'c']);
    expect(buildHistory(ws, ts, 'fight').flatMap((g) => g.items).length).toBe(1);
    expect(buildHistory(ws, ts, 'cardio').map((g) => g.date)).toEqual(['2026-10-30']);
    expect(buildHistory(ws, ts, 'offplan').flatMap((g) => g.items).map((i) => (i.type === 'lift' ? i.w.id : ''))).toEqual(['c', 'b']);
    expect(buildHistory(ws, ts, 'all', '2026-10').map((g) => g.date)).toEqual(['2026-10-30']);
    expect(monthActivity(ws, ts, '2026-11')).toEqual({ '2026-11-08': ['lifting', 'fight'], '2026-11-06': ['lifting'] });
  });

  it('best load at ≥ N reps; e1RM only for 18+', () => {
    const s = (id: string, reps: number, load: number, day: number, ex = 'back_squat', session = `s${day}`): LoggedSet =>
      ({ id, sessionId: session, exerciseId: ex, setIndex: 0, reps, load, completedAt: `${addDays('2026-11-01', day)}T10:00:00.000Z` });
    const sets = [s('1', 5, 100, 0), s('2', 3, 110, 1), s('3', 1, 125, 2), s('4', 10, 80, 3), s('5', 8, 30, 3, 'db_bench')];
    const [squat, bench] = bestsByLift(sets, '18_plus');
    expect(squat.exerciseId).toBe('back_squat');
    expect(squat.byReps).toEqual({
      1: { load: 125, date: '2026-11-03' }, 3: { load: 110, date: '2026-11-02' }, 5: { load: 100, date: '2026-11-01' },
      8: { load: 80, date: '2026-11-04' }, 10: { load: 80, date: '2026-11-04' },
    });
    expect(squat.e1rm?.value).toBeGreaterThan(0);
    expect(squat.sessions).toBe(4);
    expect(bench.byReps[10]).toBeUndefined();
    expect(bestsByLift(sets, '16_17')[0].e1rm).toBeUndefined();
    expect(bestsByLift([s('6', 5, 0, 0)], '18_plus')).toEqual([]);
  });
});
