// Training preferences in the engine: Never list (Task 2), Every week favourites (Task 3).
import { addDays, generatePlan, noteSkippedFavourites, placeFavourites, startOfWeek, type PlanInput } from '../../src/engine';
import { heavyCapable } from '../../src/engine/groups';
import { estimateMinutes } from '../../src/engine/sessions';
import { customExercise, customSession } from '../../src/engine/custom';
import { hasHeavyLegs, replaceWhere } from '../../src/engine/safety';
import { available, findSubstitute, getExercise } from '../../src/engine/select';
import type { Pattern, PlannedSession, Profile } from '../../src/engine/types';
import { BOXER, BOXER_SPORT, WEEK_START } from './fixtures';

const input = (profile: Profile, over: Partial<PlanInput> = {}): PlanInput => ({
  profile, recurringSchedule: BOXER_SPORT, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 13, planStartDate: WEEK_START, ...over,
});
const ids = (plan: readonly PlannedSession[]) => plan.flatMap((s) => s.exercises.map((e) => e.exerciseId));
const codes = (plan: readonly PlannedSession[]) => plan.flatMap((s) => s.reasons.map((r) => r.code));

describe('Never list', () => {
  it('never picks an exercise on the Never list', () => {
    const base = generatePlan(input(BOXER));
    const banned = base[0].exercises[0].exerciseId;
    expect(ids(base)).toContain(banned);
    const plan = generatePlan(input({ ...BOXER, never: [banned] }));
    expect(ids(plan)).not.toContain(banned);
    expect(plan.length).toBe(base.length);
  });

  it('drops a slot whose whole pool is on the Never list, and says so', () => {
    const lower: Pattern[] = ['squat', 'lunge', 'hinge'];
    const never = available(BOXER, { patterns: lower }).map((e) => e.id);
    const plan = generatePlan(input({ ...BOXER, never }));
    expect(ids(plan).filter((id) => never.includes(id))).toEqual([]);
    expect(codes(plan)).toContain('never_slot_dropped');
    const note = plan.flatMap((s) => s.notes).find((n) => /Never list/.test(n));
    expect(note).toBeDefined();
  });

  it('without a Never list nothing is dropped for it', () => {
    expect(codes(generatePlan(input(BOXER)))).not.toContain('never_slot_dropped');
  });

  it('a safety substitute avoids Never exercises when it can', () => {
    const ex = getExercise('back_squat');
    const first = findSubstitute(ex, BOXER, {})!;
    const sub = findSubstitute(ex, BOXER, {}, [first.id])!;
    expect(sub).toBeDefined();
    expect(sub.id).not.toBe(first.id);
  });

  it('a safety substitute may still use a Never exercise when nothing else fits', () => {
    const ex = getExercise('back_squat');
    const every = [
      ...available(BOXER, { patterns: [ex.pattern] }),
      ...available(BOXER, { patterns: ['core_flexion', 'core_anti_rotation', 'mobility'] }),
    ].map((e) => e.id);
    const sub = findSubstitute(ex, BOXER, {}, every);
    expect(sub).toBeDefined();
    expect(every).toContain(sub!.id);
  });

  it('replaceWhere notes when safety had to use a Never exercise', () => {
    const plan = generatePlan(input(BOXER));
    const s = plan.find((x) => x.exercises.some((e) => e.exerciseId === 'back_squat')) ?? plan[0];
    const target = s.exercises[0].exerciseId;
    const ex = getExercise(target);
    const every = [
      ...available(BOXER, { patterns: [ex.pattern] }),
      ...available(BOXER, { patterns: ['core_flexion', 'core_anti_rotation', 'mobility'] }),
    ].map((e) => e.id).filter((id) => id !== target);
    const out = replaceWhere(s, { ...BOXER, never: every }, (e) => e.id === target, {});
    expect(out.exercises.map((e) => e.exerciseId)).not.toContain(target);
    expect(out.reasons.map((r) => r.code)).toContain('never_safety_fallback');
  });

  it('Never does not touch customSession exercises', () => {
    const id = 'back_squat';
    expect(customSession('x', WEEK_START, [customExercise(id)]).exercises[0].exerciseId).toBe(id);
  });
});

const week2 = addDays(WEEK_START, 7);
const inWeek = (plan: readonly PlannedSession[], start: string) => plan.filter((s) => startOfWeek(s.date) === start);
const count = (plan: readonly PlannedSession[], id: string) => ids(plan).filter((x) => x === id).length;
const base = generatePlan(input(BOXER));
const nonMain = base.flatMap((s) => s.exercises.filter((e) => e.role !== 'main' && s.kind !== 'recovery'));
const usedIds = new Set(ids(base));
const notHeavy = (id: string) => !heavyCapable(getExercise(id)).includes('legs');
/** An exercise the athlete can do, not in the base plan, whose pattern matches (or doesn't match) a non-main slot. */
const pick = (matching: boolean) => available(BOXER).find((e) => !usedIds.has(e.id) && notHeavy(e.id) && e.pattern !== 'mobility'
  && nonMain.some((pe) => getExercise(pe.exerciseId).pattern === e.pattern) === matching)!;

describe('Every week favourites', () => {
  it('no favourites → plan identical to before', () => {
    expect(generatePlan(input({ ...BOXER, favourites: [] }))).toEqual(base);
  });

  it('places a favourite once a week', () => {
    const fav = pick(false).id;
    const plan = generatePlan(input({ ...BOXER, favourites: [fav] }));
    expect(count(inWeek(plan, WEEK_START), fav)).toBe(1);
    expect(count(inWeek(plan, week2), fav)).toBe(1);
  });

  it('takes a matching non-main slot before appending', () => {
    const fav = pick(true);
    const plan = generatePlan(input({ ...BOXER, favourites: [fav.id] }));
    const s = inWeek(plan, WEEK_START).find((x) => x.exercises.some((e) => e.exerciseId === fav.id))!;
    const before = base.find((x) => x.id === s.id)!;
    expect(s.exercises).toHaveLength(before.exercises.length);
    const at = s.exercises.findIndex((e) => e.exerciseId === fav.id);
    expect(getExercise(before.exercises[at].exerciseId).pattern).toBe(fav.pattern);
    expect(s.exercises[at].role).toBe(before.exercises[at].role);
  });

  it('appends when no slot matches and never trims the favourite', () => {
    const fav = pick(false);
    const plan = generatePlan(input({ ...BOXER, favourites: [fav.id] }));
    const s = inWeek(plan, WEEK_START).find((x) => x.exercises.some((e) => e.exerciseId === fav.id))!;
    expect(s.exercises[s.exercises.length - 1].exerciseId).toBe(fav.id);
    expect(s.exercises[s.exercises.length - 1].role).toBe('accessory');
    const before = base.find((x) => x.id === s.id)!;
    expect(estimateMinutes(s.exercises)).toBeLessThanOrEqual(Math.max(BOXER.sessionMinutes, estimateMinutes(before.exercises)));
  });

  it('heavy leg favourites only land on days that already have heavy legs', () => {
    const fav = available(BOXER).find((e) => heavyCapable(e).includes('legs') && e.pattern !== 'squat' && !usedIds.has(e.id))
      ?? available(BOXER).find((e) => heavyCapable(e).includes('legs'))!;
    const plan = generatePlan(input({ ...BOXER, favourites: [fav.id] }));
    const heavyDays = new Set(base.filter(hasHeavyLegs).map((s) => s.date));
    const landed = plan.filter((s) => s.exercises.some((e) => e.exerciseId === fav.id));
    expect(landed.length).toBeGreaterThan(0);
    for (const s of landed) expect(heavyDays.has(s.date)).toBe(true);
  });

  it('a favourite already logged this week is not added again', () => {
    const fav = pick(false).id;
    const done: PlannedSession = { ...base[0], date: addDays(WEEK_START, -1 + 1), exercises: [{ ...base[0].exercises[0], exerciseId: fav }] };
    const plan = generatePlan(input({ ...BOXER, favourites: [fav] }, {
      fromDate: addDays(WEEK_START, 1), horizonDays: 5,
      sessions: [{ id: done.id, date: WEEK_START, status: 'finished', plan: done }],
    }));
    expect(count(plan, fav)).toBe(0);
  });

  it('a favourite the athlete lacks equipment for is skipped with favourite_unavailable', () => {
    const bw: Profile = { ...BOXER, equipment: ['bodyweight'] };
    const plan = generatePlan(input({ ...bw, favourites: ['back_squat'] }));
    expect(ids(plan)).not.toContain('back_squat');
    expect(codes(inWeek(plan, WEEK_START))).toContain('favourite_unavailable');
    expect(plan.flatMap((s) => s.notes).some((n) => n.startsWith('Back squat skipped:'))).toBe(true);
  });

  it('a recovery swap notes "skipped: recovery day"', () => {
    const fav = base[0].exercises[0].exerciseId;
    const after: PlannedSession = { ...base[0], kind: 'recovery', exercises: [], adjustedBy: ['very_low_readiness'] };
    const out = noteSkippedFavourites(base[0], after, [fav]);
    expect(out.reasons.map((r) => r.code)).toContain('favourite_skipped');
    expect(out.notes).toContain(`${getExercise(fav).name} skipped: recovery day.`);
  });

  it('a favourite still in the session is not noted', () => {
    const fav = base[0].exercises[0].exerciseId;
    expect(noteSkippedFavourites(base[0], base[0], [fav])).toEqual(base[0]);
  });
});

describe('favourites never add volume to reduced weeks', () => {
  const fav = pick(false);
  const lift = base.find((s) => s.kind !== 'recovery')!;
  it('no extra exercise on a deload session', () => {
    const deload: PlannedSession = { ...lift, adjustedBy: ['deload_scheduled'] };
    const [out] = placeFavourites([deload], { ...BOXER, favourites: [fav.id] }, []);
    expect(out.exercises).toEqual(deload.exercises);
    expect(out.notes).toContain(`${fav.name} skipped: deload week.`);
  });
  it('no extra exercise in taper or fight week', () => {
    for (const phase of ['taper', 'fight_week'] as const) {
      const [out] = placeFavourites([{ ...lift, phase }], { ...BOXER, favourites: [fav.id] }, []);
      expect(out.exercises).toEqual(lift.exercises);
      expect(out.notes.some((n) => n.startsWith(`${fav.name} skipped:`))).toBe(true);
    }
  });
});
