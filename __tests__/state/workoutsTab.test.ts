// Workouts tab (2026-12-26): every split day assignable, assigned workouts take that day (free), board + library helpers.
import { readFileSync } from 'fs';
import { join } from 'path';
import * as repo from '../../src/db/repos';
import { migrate, MIGRATIONS, SPLIT_DAY_VERSION } from '../../src/db/schema';
import { addDays, daysOf, getExercise, isSplitDay, matchAssigned, SPLIT_DAYS, STARTERS, unassigned } from '../../src/engine';
import { parseReps } from '../../src/engine/reps';
import type { SavedWorkout, SplitDayId } from '../../src/engine/types';
import { SYNC_TABLES } from '../../src/sync/engine';
import { futurePlan, planSaved, planWeek, type PlanData } from '../../src/state/planCore';
import { activeSplit, assign, board, dayTag, duplicate, starter } from '../../src/state/workoutsBoard';
import { BOXER, BOXER_SPORT, WEEK_START } from '../engine/fixtures';
import { memoryDb } from '../db/sqljs';

const w = (id: string, day?: SplitDayId, exercises = STARTERS.ppl_push.exercises): SavedWorkout => ({ id, name: id, planUse: true, exercises, ...(day ? { day } : {}) });
const LABELS = { full_body: 'Full body', upper_lower: 'Upper / Lower', ppl: 'Push / Pull / Legs' } as const;

describe('split days', () => {
  it('eight days across the three splits; ids validate', () => {
    expect(SPLIT_DAYS.map((d) => d.id)).toEqual(['fb_a', 'fb_b', 'fb_c', 'ul_upper', 'ul_lower', 'ppl_push', 'ppl_pull', 'ppl_legs']);
    expect(daysOf('ppl').map((d) => d.label)).toEqual(['Push', 'Pull', 'Legs']);
    expect(isSplitDay('ppl_push')).toBe(true);
    expect(isSplitDay('arms')).toBe(false);
    expect(isSplitDay(null)).toBe(false);
  });
  it('every starter template uses library exercises with valid doses', () => {
    for (const t of Object.values(STARTERS)) {
      expect(t.exercises.length).toBeGreaterThanOrEqual(4);
      for (const e of t.exercises) {
        expect(getExercise(e.exerciseId).id).toBe(e.exerciseId);
        expect(() => parseReps(e.reps)).not.toThrow();
      }
    }
    const s = starter('ppl_push');
    s.exercises[0]!.sets = 99;
    expect(STARTERS.ppl_push.exercises[0]!.sets).toBe(4); // a copy
  });
});

describe('matchAssigned', () => {
  const push = w('a', 'ppl_push'); const push2 = w('b', 'ppl_push'); const upper = w('c', 'ul_upper');
  it('off-phase: only the current split’s matching day; rotates', () => {
    const slot = { kind: 'upper' as const, variant: 'push' as const };
    expect(matchAssigned(slot, 'general', 'ppl', [push, upper], 0, 0)).toBe(push);
    expect(matchAssigned(slot, 'general', 'upper_lower', [push, upper], 0, 0)).toBeUndefined();
    expect(matchAssigned({ kind: 'upper' }, 'general', 'upper_lower', [push, upper], 0, 0)).toBe(upper);
    expect(matchAssigned(slot, 'general', 'ppl', [push, push2], 1, 0)).toBe(push2);
  });
  it('camp phases: any day of exactly that kind; taper / event week / recovery stay Camp’s', () => {
    expect(matchAssigned({ kind: 'upper' }, 'base', 'ppl', [push, upper], 0, 0)).toBe(upper);
    expect(matchAssigned({ kind: 'upper' }, 'taper', 'upper_lower', [upper], 0, 0)).toBeUndefined();
    expect(matchAssigned({ kind: 'upper' }, 'fight_week', 'upper_lower', [upper], 0, 0)).toBeUndefined();
  });
  it('unassigned = the ones without a day', () => {
    expect(unassigned([push, w('x')]).map((x) => x.id)).toEqual(['x']);
  });
});

describe('the plan uses assigned workouts — free', () => {
  const later = addDays(WEEK_START, 14);
  const ppl = { ...BOXER, planStartDate: addDays(WEEK_START, -14), split: 'ppl' as const, liftingDaysPerWeek: 3 as const };
  const base: PlanData = { profile: ppl, sport: BOXER_SPORT, camp: null, overrides: [], logs: [], checkIns: [], forceOriginal: [] };
  const mine = { ...w('mine', 'ppl_push'), name: 'My Push' };

  it('without Pro, an assigned workout takes its day; an unassigned one doesn’t (Camp mode)', () => {
    const on = futurePlan({ ...base, pro: false, savedWorkouts: [mine] }, later).filter((s) => s.origin === 'saved');
    expect(on.length).toBeGreaterThan(0);
    expect(on.every((s) => s.savedWorkoutId === 'mine' && s.variant === 'push')).toBe(true);
    const { day: _d, ...loose } = mine;
    expect(futurePlan({ ...base, pro: false, savedWorkouts: [loose] }, later).some((s) => s.origin === 'saved')).toBe(false);
    expect(planWeek({ ...base, pro: false, savedWorkouts: [mine] }, later)!.sessions.some((s) => s.savedWorkoutId === 'mine')).toBe(true);
  });
  it('a day from another split waits: nothing placed until the athlete switches', () => {
    const other = { ...w('ul', 'ul_upper'), name: 'Upper' };
    expect(futurePlan({ ...base, pro: true, savedWorkouts: [other] }, later).some((s) => s.savedWorkoutId === 'ul')).toBe(false);
    const switched = { ...base, profile: { ...ppl, split: 'upper_lower' as const }, pro: true, savedWorkouts: [other] };
    expect(futurePlan(switched, later).some((s) => s.savedWorkoutId === 'ul')).toBe(true);
  });
  it('an assigned workout isn’t also slotted by kind into another day', () => {
    const pullish = w('p', 'ppl_pull', STARTERS.ppl_push.exercises); // push exercises, assigned to Pull
    const plan = futurePlan({ ...base, pro: true, savedWorkouts: [pullish] }, later).filter((s) => s.savedWorkoutId === 'p');
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.every((s) => s.variant === 'pull')).toBe(true);
  });
  it('planSaved: assigned always; everything with Pro or own mode', () => {
    const loose = w('l');
    expect(planSaved({ savedWorkouts: [mine, loose] }, ppl, false).map((x) => x.id)).toEqual(['mine']);
    expect(planSaved({ savedWorkouts: [mine, loose] }, ppl, true)).toHaveLength(2);
    expect(planSaved({ savedWorkouts: [mine, loose] }, { ...ppl, planStyle: 'own' }, false)).toHaveLength(2);
  });
});

describe('board + library helpers', () => {
  const saved = [w('a', 'ppl_push'), w('b', 'ul_lower'), w('c')];
  it('every split, the athlete’s first, with what’s on each day', () => {
    const b = board(saved, 'upper_lower');
    expect(b.map((s) => s.split)).toEqual(['upper_lower', 'full_body', 'ppl']);
    expect(b[0]).toMatchObject({ active: true, assigned: 1 });
    expect(b[0]!.days.find((d) => d.day.id === 'ul_lower')!.workouts.map((x) => x.id)).toEqual(['b']);
    expect(b[2]!.days.find((d) => d.day.id === 'ppl_push')!.workouts.map((x) => x.id)).toEqual(['a']);
  });
  it('assign moves a workout (and turns plan use on); null takes it off', () => {
    const moved = assign({ ...w('a', 'ppl_push'), planUse: false }, 'fb_a');
    expect(moved).toMatchObject({ day: 'fb_a', planUse: true });
    expect(assign(moved, null)).not.toHaveProperty('day');
  });
  it('duplicate: new id, “copy”, no day, independent exercises', () => {
    const src = w('a', 'ppl_push');
    const d = duplicate(src, 'z');
    expect(d).toMatchObject({ id: 'z', name: 'a copy' });
    expect(d).not.toHaveProperty('day');
    d.exercises[0]!.sets = 9;
    expect(src.exercises[0]!.sets).not.toBe(9);
  });
  it('day tags flag days off the current split', () => {
    expect(dayTag(w('a', 'ppl_push'), 'ppl', LABELS)).toEqual({ text: 'Push · Push / Pull / Legs', waiting: false });
    expect(dayTag(w('a', 'ppl_push'), 'full_body', LABELS)!.waiting).toBe(true);
    expect(dayTag(w('c'), 'ppl', LABELS)).toBeNull();
  });
  it('active split: the pick, else Camp’s recommendation', () => {
    expect(activeSplit({ split: 'ppl', goal: 'all_round', liftingDaysPerWeek: 2 })).toBe('ppl');
    expect(activeSplit({ goal: 'all_round', liftingDaysPerWeek: 2 })).toBe('full_body');
  });
});

describe('storage', () => {
  it('v19 adds split_day; round-trips; an unknown day reads as none; syncs', async () => {
    expect(SPLIT_DAY_VERSION).toBe(19);
    expect(MIGRATIONS.length).toBe(SPLIT_DAY_VERSION);
    const db = await memoryDb(); await migrate(db);
    const a = w('a', 'ppl_legs', STARTERS.ppl_legs.exercises);
    await repo.saveSavedWorkout(db, a);
    expect((await repo.getSavedWorkouts(db))[0]).toMatchObject({ id: 'a', day: 'ppl_legs' });
    await db.runAsync("UPDATE saved_workouts SET split_day = 'arms' WHERE id = 'a'", []);
    expect((await repo.getSavedWorkouts(db))[0]).not.toHaveProperty('day');
    await repo.saveSavedWorkout(db, assign(a, null));
    expect((await repo.getSavedWorkouts(db))[0]).not.toHaveProperty('day');
    expect(SYNC_TABLES.find((t) => t.name === 'saved_workouts')!.columns).toContain('split_day');
    const sql = readFileSync(join(__dirname, '../../supabase/migrations/20261226000000_saved_workout_split_day.sql'), 'utf8');
    for (const d of SPLIT_DAYS) expect(sql).toContain(`'${d.id}'`);
  });
});
