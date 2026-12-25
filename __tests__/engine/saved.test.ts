// Saved workouts used by the plan (Pro): a matching regular session is replaced by the athlete's own workout.
import { addDays, adjustToday, generatePlan, safetyContext, type PlanInput } from '../../src/engine';
import { inferRoles, matchOwn, matchSaved, savedSession, savedSlot, splitKinds, splitUses } from '../../src/engine/saved';
import { estimateMinutes } from '../../src/engine/sessions';
import { getExercise } from '../../src/engine/select';
import type { CheckIn, PlannedExercise, PlannedSession, Profile, SavedWorkout } from '../../src/engine/types';
import { BOXER_SPORT, camp, profile, WEEK_START } from './fixtures';

const pe = (exerciseId: string, over: Partial<PlannedExercise> = {}): PlannedExercise => ({ exerciseId, sets: 3, reps: '8', targetRir: 2, restSec: 90, ...over });
const saved = (id: string, exercises: PlannedExercise[], planUse = true): SavedWorkout => ({ id, name: `W ${id}`, exercises, planUse });
const PUSH = saved('push', [pe('db_bench', { sets: 5, reps: '6' }), pe('landmine_press'), pe('push_up', { reps: '12' })]);
const PULL = saved('pull', [pe('chest_supported_row'), pe('pull_up', { reps: '5' })]);
const LEGS = saved('legs', [pe('back_squat', { sets: 4, reps: '5' }), pe('barbell_rdl'), pe('side_plank', { reps: '20s/side' })]);
const FULL = saved('full', [pe('goblet_squat'), pe('db_bench')]);
const PPL: Profile = profile({ split: 'ppl', liftingDaysPerWeek: 3 });

const input = (p: Profile, savedWorkouts: SavedWorkout[] = [], over: Partial<PlanInput> = {}): PlanInput => ({
  profile: p, recurringSchedule: BOXER_SPORT, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 13, planStartDate: WEEK_START, savedWorkouts, ...over,
});
const savedOnes = (plan: readonly PlannedSession[]) => plan.filter((s) => s.origin === 'saved');

describe('savedSlot / inferRoles / splitUses', () => {
  it('push-only and pull-only workouts get a variant; mixed upper gets none', () => {
    expect(savedSlot(PUSH)).toEqual({ kind: 'upper', variant: 'push' });
    expect(savedSlot(PULL)).toEqual({ kind: 'upper', variant: 'pull' });
    expect(savedSlot(saved('u', [pe('db_bench'), pe('chest_supported_row')]))).toEqual({ kind: 'upper' });
    expect(savedSlot(LEGS)).toEqual({ kind: 'lower' });
    expect(savedSlot(FULL)).toEqual({ kind: 'full_body' });
  });

  it('heavy-leg rules see inferred roles: only the first loaded compound is main', () => {
    const roles = inferRoles(LEGS.exercises).map((e) => e.role);
    expect(roles).toEqual(['main', 'secondary', 'accessory']);
    expect(inferRoles([pe('push_up'), pe('db_bench')]).map((e) => e.role)).toEqual(['accessory', 'main']);
  });

  it('splitUses: full body workout on a ppl split is false', () => {
    expect(splitKinds('ppl')).toEqual([{ kind: 'lower' }, { kind: 'upper', variant: 'push' }, { kind: 'upper', variant: 'pull' }]);
    expect(splitUses(PPL, savedSlot(FULL))).toBe(false);
    expect(splitUses(PPL, savedSlot(PUSH))).toBe(true);
    expect(splitUses(profile({ split: 'full_body', liftingDaysPerWeek: 3 }), savedSlot(FULL))).toBe(true);
    expect(splitUses(profile({ split: 'upper_lower', liftingDaysPerWeek: 4 }), savedSlot(PUSH))).toBe(false);
  });
});

describe('matchSaved', () => {
  it('never replaces lower_light, strength_endurance, power, recovery or full body C', () => {
    const all = [PUSH, PULL, LEGS, FULL, saved('x', [pe('kb_swing')])];
    for (const kind of ['lower_light', 'strength_endurance', 'power', 'recovery'] as const) expect(matchSaved({ kind }, 'general', all, 0, 0)).toBeUndefined();
    expect(matchSaved({ kind: 'full_body', variant: 'C' }, 'general', all, 0, 0)).toBeUndefined();
    expect(matchSaved({ kind: 'full_body', variant: 'A' }, 'general', all, 0, 0)?.id).toBe('full');
    expect(matchSaved({ kind: 'upper' }, 'general', all, 0, 0)).toBeUndefined();
    expect(matchSaved({ kind: 'upper', variant: 'push' }, 'general', all, 0, 0)?.id).toBe('push');
  });

  it('taper, fight week and recovery phases never match', () => {
    for (const phase of ['taper', 'fight_week', 'recovery'] as const) expect(matchSaved({ kind: 'lower' }, phase, [LEGS], 0, 0)).toBeUndefined();
    expect(matchSaved({ kind: 'lower' }, 'max_strength', [LEGS], 0, 0)?.id).toBe('legs');
  });

  it('planUse false is never used', () => {
    expect(matchSaved({ kind: 'lower' }, 'general', [{ ...LEGS, planUse: false }], 0, 0)).toBeUndefined();
    expect(savedOnes(generatePlan(input(PPL, [{ ...LEGS, planUse: false }])))).toEqual([]);
  });
});

describe('plans with saved workouts', () => {
  it('no saved workouts → plan identical to before', () => {
    const { savedWorkouts: _drop, ...plain } = input(PPL);
    expect(generatePlan(input(PPL, []))).toEqual(generatePlan(plain));
  });

  it('a push-only saved workout replaces the plan push day', () => {
    const base = generatePlan(input(PPL));
    const plan = generatePlan(input(PPL, [PUSH]));
    const pushDays = base.filter((s) => s.kind === 'upper' && s.variant === 'push');
    expect(pushDays.length).toBeGreaterThan(0);
    for (const b of pushDays) {
      const s = plan.find((x) => x.date === b.date)!;
      expect(s.origin).toBe('saved');
      expect(s.savedWorkoutId).toBe('push');
      expect(s.id).toBe(`${s.date}-upper`);
      expect(s.reasons.map((r) => r.code)).toContain('saved_workout');
    }
    expect(plan.map((x) => x.id)).toEqual(base.map((x) => x.id));
  });

  it('rotates two matching workouts week to week', () => {
    const LEGS2 = saved('legs2', [pe('front_squat'), pe('db_rdl')]);
    const plan = generatePlan(input(PPL, [LEGS, LEGS2]));
    const ids = savedOnes(plan).filter((s) => s.kind === 'lower').map((s) => s.savedWorkoutId);
    expect(new Set(ids)).toEqual(new Set(['legs', 'legs2']));
  });

  it('taper and fight week use Camp sessions', () => {
    for (const daysOut of [10, 4]) {
      const plan = generatePlan(input(PPL, [PUSH, PULL, LEGS], { horizonDays: 6, camp: camp(addDays(WEEK_START, daysOut)) }));
      expect(savedOnes(plan)).toEqual([]);
    }
  });

  it('keeps sets/reps as built and is not trimmed even when longer than sessionMinutes', () => {
    const long = saved('long', Array.from({ length: 8 }, (_, i) => pe(['back_squat', 'barbell_rdl', 'bulgarian_split_squat', 'step_up', 'goblet_squat', 'db_rdl', 'kb_deadlift', 'front_squat'][i], { sets: 5 })));
    const p = { ...PPL, sessionMinutes: 30 };
    const s = savedOnes(generatePlan(input(p, [long], { recurringSchedule: [] })))[0]; // no sport: nothing to protect
    expect(s.exercises.map((e) => [e.exerciseId, e.sets, e.reps])).toEqual(long.exercises.map((e) => [e.exerciseId, e.sets, e.reps]));
    expect(estimateMinutes(s.exercises)).toBeGreaterThan(30);
    expect(s.minutes).toBe(estimateMinutes(s.exercises));
  });

  it('hard lowers RIR but never adds or changes exercises', () => {
    const hard = { ...PPL, intensity: 'hard' as const, sessionMinutes: 90 };
    const s = savedOnes(generatePlan(input(hard, [LEGS], { recurringSchedule: [] })))[0];
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(LEGS.exercises.map((e) => e.exerciseId));
    expect(s.exercises[0]).toMatchObject({ sets: 5, targetRir: 1 });
    expect(s.exercises[1]).toMatchObject({ sets: 3, targetRir: 1 });
    expect(s.exercises[2].targetRir).toBe(2); // timed hold: RIR untouched
    // No room: the extra main set is dropped, RIR still lowered.
    const tight = savedSession(LEGS, { date: WEEK_START, kind: 'lower', phase: 'general', profile: { ...hard, sessionMinutes: 20 } });
    expect(tight.exercises[0]).toMatchObject({ sets: 4, targetRir: 1 });
    const fresh = savedSession(LEGS, { date: WEEK_START, kind: 'lower', phase: 'general', profile: { ...hard, experience: 'new' } });
    expect(fresh.exercises.map((e) => e.targetRir)).toEqual([1, 1, 2]);
  });

  it('protection still lightens a saved leg day that lands next to hard sparring', () => {
    const plan = generatePlan(input(PPL, [LEGS]));
    const lightened = savedOnes(plan).filter((x) => x.kind === 'lower' && x.reasons.some((r) => r.code === 'groups_light_today' || r.code === 'groups_light_spacing'));
    expect(lightened.length).toBeGreaterThan(0);
    for (const x of lightened) expect(x.exercises.map((e) => e.sets)).not.toEqual(LEGS.exercises.map((e) => e.sets));
  });

  it('a "short on time" day uses the Camp session, fitted to the minutes chosen', () => {
    const day = savedOnes(generatePlan(input(PPL, [LEGS], { recurringSchedule: [] })))[0];
    const plan = generatePlan(input(PPL, [LEGS], { recurringSchedule: [], dayChoices: [{ date: day.date, minutes: 20 }] }));
    const s = plan.find((x) => x.date === day.date)!;
    expect(s.origin).toBeUndefined();
    expect(s.minutes).toBeLessThanOrEqual(20);
  });

  it('a pain check-in still swaps exercises in a saved session', () => {
    const s = savedOnes(generatePlan(input(PPL, [LEGS])))[0];
    const check: CheckIn = { id: 'c', date: s.date, hardSportLast24h: false, soreness: 2, energy: 4, pain: { region: 'knee', severity: 'mild' } };
    const out = adjustToday(s, check, safetyContext(input(PPL), s.date, 0));
    expect(out.adjustedBy).toContain('pain');
    out.exercises.forEach((e) => expect(getExercise(e.exerciseId).regions).not.toContain('knee'));
  });

  it('a favourite in the saved workout is not added again; others go elsewhere, never onto the saved session', () => {
    const plan = generatePlan(input({ ...PPL, favourites: ['back_squat', 'cable_row'] }, [LEGS]));
    const week1 = plan.filter((s) => s.date < addDays(WEEK_START, 7));
    const s = savedOnes(week1).find((x) => x.kind === 'lower')!;
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(LEGS.exercises.map((e) => e.exerciseId));
    expect(week1.flatMap((x) => x.exercises).filter((e) => e.exerciseId === 'back_squat')).toHaveLength(1);
  });
});

describe('own workouts (planStyle own)', () => {
  const OWN: Profile = { ...PPL, planStyle: 'own' };
  it('matchOwn prefers a fitting workout, else any, rotating; protective slots and phases stay Camp’s', () => {
    expect(matchOwn({ kind: 'upper', variant: 'push' }, 'general', [PUSH, FULL], 0, 0)?.id).toBe('push');
    expect(matchOwn({ kind: 'lower' }, 'general', [FULL], 0, 0)?.id).toBe('full');
    expect([0, 1].map((o) => matchOwn({ kind: 'lower' }, 'general', [FULL, PUSH], 0, o)?.id)).toEqual(['full', 'push']);
    for (const kind of ['lower_light', 'power', 'recovery', 'strength_endurance'] as const) expect(matchOwn({ kind }, 'general', [FULL], 0, 0)).toBeUndefined();
    expect(matchOwn({ kind: 'lower' }, 'taper', [FULL], 0, 0)).toBeUndefined();
    expect(matchOwn({ kind: 'lower' }, 'general', [{ ...FULL, planUse: false }], 0, 0)).toBeUndefined();
  });
  it('one full-body workout fills every regular day; Camp mode leaves a ppl split alone', () => {
    const own = generatePlan(input(OWN, [FULL], { recurringSchedule: [] }));
    const camp = generatePlan(input(PPL, [FULL], { recurringSchedule: [] }));
    expect(savedOnes(camp)).toEqual([]);
    const regular = own.filter((s) => ['lower', 'upper', 'full_body'].includes(s.kind));
    expect(regular.length).toBeGreaterThan(0);
    expect(regular.every((s) => s.origin === 'saved' && s.savedWorkoutId === 'full')).toBe(true);
  });
  it('no saved workouts → Camp’s plan, unchanged', () => {
    expect(generatePlan(input(OWN, []))).toEqual(generatePlan(input(PPL, [])));
  });
});
