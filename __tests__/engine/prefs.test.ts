// Training preferences in the engine: Never list (Task 2).
import { generatePlan, type PlanInput } from '../../src/engine';
import { customExercise, customSession } from '../../src/engine/custom';
import { replaceWhere } from '../../src/engine/safety';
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
