// Training preferences: exclusive lists (Review Focus 5) and Pro gating in the planner (Review Focus 4).
import { addDays } from '../../src/engine';
import { futurePlan, planProfile, planWeek, type PlanData } from '../../src/state/planCore';
import { setPref } from '../../src/state/prefs';
import { available } from '../../src/engine/select';
import { BOXER, BOXER_SPORT, WEEK_START } from '../engine/fixtures';

const SP = { ...BOXER, planStartDate: WEEK_START };
const PREFS = { intensity: 'hard' as const, favourites: ['back_squat'], never: ['goblet_squat'] };
const base: PlanData = { profile: SP, sport: BOXER_SPORT, camp: null, overrides: [], logs: [], checkIns: [], forceOriginal: [] };

describe('setPref', () => {
  it('keeps the lists exclusive', () => {
    const p = setPref(setPref(BOXER, 'x', 'favourite'), 'x', 'never');
    expect(p.favourites ?? []).not.toContain('x');
    expect(p.never).toContain('x');
    const q = setPref(p, 'x', 'favourite');
    expect(q.never ?? []).not.toContain('x');
    expect(q.favourites).toContain('x');
  });

  it('null removes the id from both, and empty lists disappear', () => {
    const p = setPref(setPref(BOXER, 'x', 'favourite'), 'x', null);
    expect(p.favourites).toBeUndefined();
    expect(p.never).toBeUndefined();
  });

  it('adding twice keeps one copy', () => {
    expect(setPref(setPref(BOXER, 'x', 'never'), 'x', 'never').never).toEqual(['x']);
  });
});

describe('planProfile', () => {
  it('strips prefs when not enabled', () => {
    expect(planProfile({ ...SP, ...PREFS }, false)).toEqual(SP);
  });
  it('keeps them when enabled', () => {
    expect(planProfile({ ...SP, ...PREFS }, true)).toEqual({ ...SP, ...PREFS });
  });
});

describe('Pro gating', () => {
  const later = addDays(WEEK_START, 14);
  const old = { ...SP, planStartDate: addDays(WEEK_START, -14) };
  const withPrefs: PlanData = { ...base, profile: { ...old, ...PREFS } };
  const plain: PlanData = { ...base, profile: old };

  it('futurePlan without Pro ignores prefs; settings untouched', () => {
    const planned = new Set(futurePlan(plain, later).flatMap((x) => x.exercises.map((e) => e.exerciseId)));
    const fav = available(BOXER).find((e) => !planned.has(e.id) && e.pattern !== 'mobility')!.id;
    const data: PlanData = { ...base, profile: { ...old, ...PREFS, favourites: [fav] }, pro: false };
    expect(futurePlan(data, later)).toEqual(futurePlan(plain, later));
    expect(data.profile).toMatchObject({ ...PREFS, favourites: [fav] });
  });

  it('futurePlan with Pro uses them', () => {
    const planned = new Set(futurePlan(plain, later).flatMap((x) => x.exercises.map((e) => e.exerciseId)));
    const fav = available(BOXER).find((e) => !planned.has(e.id) && e.pattern !== 'mobility')!.id;
    const data: PlanData = { ...base, profile: { ...old, favourites: [fav] }, pro: true };
    expect(futurePlan(data, later).flatMap((x) => x.exercises.map((e) => e.exerciseId))).toContain(fav);
  });

  it('planWeek without Pro ignores prefs after the free week', () => {
    expect(planWeek({ ...withPrefs, pro: false }, WEEK_START)!.sessions).toEqual(planWeek(plain, WEEK_START)!.sessions);
  });

  it('saved workouts are used by the plan only with Pro', () => {
    const ppl = { ...old, split: 'ppl' as const, liftingDaysPerWeek: 3 as const };
    const push = { id: 'w1', name: 'My Push Day', planUse: true, exercises: [{ exerciseId: 'db_bench', sets: 4, reps: '6', targetRir: 2, restSec: 120 }] };
    const data: PlanData = { ...base, profile: ppl, savedWorkouts: [push] };
    const saved = (d: PlanData) => futurePlan(d, later).filter((s) => s.origin === 'saved');
    expect(saved({ ...data, pro: false })).toEqual([]);
    expect(saved({ ...data, pro: true }).length).toBeGreaterThan(0);
    expect(planWeek({ ...data, pro: false }, later)!.sessions.some((s) => s.origin === 'saved')).toBe(false);
    expect(planWeek({ ...data, pro: true }, later)!.sessions.some((s) => s.origin === 'saved')).toBe(true);
  });

  it('"I build my own" uses saved workouts without Pro (own mode is free)', () => {
    const own = { ...old, split: 'ppl' as const, liftingDaysPerWeek: 3 as const, planStyle: 'own' as const };
    const push = { id: 'w1', name: 'My Push Day', planUse: true, exercises: [{ exerciseId: 'db_bench', sets: 4, reps: '6', targetRir: 2, restSec: 120 }] };
    const data: PlanData = { ...base, profile: own, savedWorkouts: [push], pro: false };
    expect(futurePlan(data, later).some((s) => s.origin === 'saved')).toBe(true);
    expect(planWeek(data, later)!.sessions.some((s) => s.origin === 'saved')).toBe(true);
    // Other Pro fine-tuning still drops without Pro.
    expect(planProfile({ ...own, intensity: 'hard' }, false)).not.toHaveProperty('intensity');
  });

  it('planWeek in the free week gets the full experience', () => {
    const fresh: PlanData = { ...base, profile: { ...SP, ...PREFS }, pro: false };
    expect(planWeek(fresh, WEEK_START)!.sessions).not.toEqual(planWeek(base, WEEK_START)!.sessions);
  });
});
