// Hard intensity mode: closer to failure, more sets, shorter rest, faster progression. Safety still wins.
import { addDays, adjustForCheckIn, generatePlan, safetyContext, suggestLoad, type PlanInput } from '../../src/engine';
import { applyHard, HARD, hardApplies } from '../../src/engine/hard';
import { increment, nextPair } from '../../src/engine/progression';
import { estimateMinutes } from '../../src/engine/sessions';
import { getExercise } from '../../src/engine/select';
import type { CheckIn, LoggedSet, PlannedExercise, PlannedSession, Profile } from '../../src/engine/types';
import { BOXER, BOXER_SPORT, camp, WEEK_START } from './fixtures';

const input = (profile: Profile, over: Partial<PlanInput> = {}): PlanInput => ({
  profile, recurringSchedule: BOXER_SPORT, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 6, planStartDate: WEEK_START, ...over,
});
const HARD_BOXER: Profile = { ...BOXER, intensity: 'hard' };
const main = (s: PlannedSession) => s.exercises.find((e) => e.role === 'main')!;
const lifts = (plan: readonly PlannedSession[]) => plan.filter((s) => s.kind !== 'recovery' && s.exercises.some((e) => e.role === 'main'));

describe('hardApplies', () => {
  it('only for hard, not 13-15, not taper / fight week / recovery', () => {
    expect(hardApplies(BOXER, 'general', 'full_body')).toBe(false);
    expect(hardApplies(HARD_BOXER, 'general', 'full_body')).toBe(true);
    expect(hardApplies(HARD_BOXER, 'max_strength', 'lower')).toBe(true);
    expect(hardApplies({ ...HARD_BOXER, ageBand: '13_15' }, 'general', 'full_body')).toBe(false);
    for (const phase of ['taper', 'fight_week', 'recovery'] as const) expect(hardApplies(HARD_BOXER, phase, 'full_body')).toBe(false);
    expect(hardApplies(HARD_BOXER, 'general', 'recovery')).toBe(false);
  });
});

describe('applyHard', () => {
  const pe = (over: Partial<PlannedExercise>): PlannedExercise => ({ exerciseId: 'back_squat', sets: 3, reps: '4-6', targetRir: 3, restSec: 120, ...over });
  it('main: +1 set (cap 6), RIR 1; accessory: RIR 0, rest −30% (min 30)', () => {
    expect(applyHard(pe({ role: 'main' }), HARD_BOXER)).toMatchObject({ sets: 4, targetRir: 1, restSec: 120 });
    expect(applyHard(pe({ role: 'main', sets: 6 }), HARD_BOXER).sets).toBe(6);
    expect(applyHard(pe({ role: 'accessory', restSec: 60 }), HARD_BOXER)).toMatchObject({ sets: 3, targetRir: 0, restSec: 40 });
    expect(applyHard(pe({ role: 'accessory', restSec: 40 }), HARD_BOXER).restSec).toBe(30);
    expect(applyHard(pe({ role: 'secondary', targetRir: 0 }), HARD_BOXER).targetRir).toBe(0);
    expect(HARD.extraAccessorySlots).toBe(2);
  });
  it('new lifters keep 1 rep in reserve', () => {
    expect(applyHard(pe({ role: 'accessory' }), { ...HARD_BOXER, experience: 'new' }).targetRir).toBe(1);
  });
  it('neck work is never pushed harder', () => {
    const neck = pe({ exerciseId: 'manual_neck_iso', reps: '10s', role: 'accessory', targetRir: 3, restSec: 45 });
    expect(applyHard(neck, HARD_BOXER)).toEqual(neck);
  });
  it('timed holds keep their RIR; rest rounds to 5 s', () => {
    const hold = pe({ exerciseId: 'side_plank', reps: '20s/side', role: 'accessory', targetRir: 3, restSec: 45 });
    expect(applyHard(hold, HARD_BOXER)).toMatchObject({ targetRir: 3, restSec: 30 });
    expect(applyHard(pe({ role: 'accessory', restSec: 75 }), HARD_BOXER).restSec).toBe(55);
  });
});

describe('Hard plans', () => {
  const normal = generatePlan(input(BOXER));
  const hard = generatePlan(input(HARD_BOXER));

  it('hard lowers RIR and adds a main set', () => {
    const [n, h] = [lifts(normal)[0], lifts(hard)[0]];
    expect(h.id).toBe(n.id);
    expect(main(h).sets).toBe(Math.min(6, main(n).sets + 1));
    expect(main(h).targetRir).toBe(Math.min(main(n).targetRir, 1));
  });

  it('new lifters keep 1 rep in reserve', () => {
    const plan = generatePlan(input({ ...HARD_BOXER, experience: 'new' }));
    for (const s of lifts(plan)) for (const e of s.exercises) expect(e.targetRir).toBeGreaterThanOrEqual(1);
  });

  it('hard adds up to 2 exercises but stays within session minutes', () => {
    for (const h of lifts(hard)) {
      const n = normal.find((s) => s.id === h.id)!;
      expect(h.exercises.length).toBeLessThanOrEqual(n.exercises.length + 2);
      expect(estimateMinutes(h.exercises)).toBeLessThanOrEqual(Math.max(BOXER.sessionMinutes, estimateMinutes(n.exercises)));
    }
    const long = generatePlan(input({ ...HARD_BOXER, sessionMinutes: 60 }));
    const longNormal = generatePlan(input({ ...BOXER, sessionMinutes: 60 }));
    const more = lifts(long).some((h) => h.exercises.length > longNormal.find((s) => s.id === h.id)!.exercises.length);
    expect(more).toBe(true);
  });

  it('13-15 ignores hard', () => {
    const teen = { ...BOXER, ageBand: '13_15' as const };
    expect(generatePlan(input({ ...teen, intensity: 'hard' }))).toEqual(generatePlan(input(teen)));
  });

  it('deload weeks are identical to normal', () => {
    const over = { planStartDate: addDays(WEEK_START, -21) }; // week index 3 = scheduled deload
    const n = generatePlan(input(BOXER, over));
    expect(n.some((s) => s.deload)).toBe(true);
    expect(generatePlan(input(HARD_BOXER, over))).toEqual(n);
  });

  it('taper and fight week ignore hard', () => {
    for (const daysOut of [10, 4]) {
      const over = { camp: camp(addDays(WEEK_START, daysOut)) };
      const n = generatePlan(input(BOXER, over));
      expect(n.every((s) => s.phase === 'taper' || s.phase === 'fight_week' || s.phase === 'recovery')).toBe(true);
      expect(generatePlan(input(HARD_BOXER, over))).toEqual(n);
    }
  });

  it('red day recovery is identical to normal', () => {
    const [n, h] = [lifts(normal)[0], lifts(hard)[0]];
    const red: CheckIn = { id: 'c', date: n.date, hardSportLast24h: true, soreness: 5, energy: 1, pain: null };
    const ctx = (p: Profile) => safetyContext(input(p), n.date, 0);
    const rn = adjustForCheckIn(n, red, ctx(BOXER));
    const rh = adjustForCheckIn(h, red, ctx(HARD_BOXER));
    expect(rn.kind).toBe('recovery');
    expect(rh.exercises).toEqual(rn.exercises);
  });
});

describe('Hard progression', () => {
  const logs = (exerciseId: string, load: number): LoggedSet[] => [0, 1].map((i) => ({
    id: `${exerciseId}-${i}`, sessionId: 's1', exerciseId, setIndex: i, reps: 6, load, rir: 2, completedAt: `2026-11-02T18:0${i}:00Z`,
  }));
  const pe = (exerciseId: string): PlannedExercise => ({ exerciseId, sets: 3, reps: '4-6', targetRir: 2, restSec: 150 });

  it('steps twice when the top of the range is hit', () => {
    const bb = getExercise('trap_bar_deadlift');
    expect(suggestLoad(bb, pe(bb.id), logs(bb.id, 100), 'kg')).toBe(100 + increment(bb, 'kg'));
    expect(suggestLoad(bb, pe(bb.id), logs(bb.id, 100), 'kg', true)).toBe(100 + 2 * increment(bb, 'kg'));
    const db = getExercise('db_bench');
    expect(suggestLoad(db, pe(db.id), logs(db.id, 30), 'kg', true)).toBe(nextPair(nextPair(30, 'kg'), 'kg'));
  });

  it('a hard plan suggests the faster step', () => {
    const id = main(lifts(generatePlan(input(BOXER)))[0]).exerciseId;
    const ex = getExercise(id);
    const history = logs(id, 100);
    const find = (p: Profile) => generatePlan(input(p, { logs: history })).flatMap((s) => s.exercises).find((e) => e.exerciseId === id);
    const [n, h] = [find(BOXER), find(HARD_BOXER)];
    expect(n?.suggestedLoad).toBeDefined();
    expect(h?.suggestedLoad).toBeDefined();
    const step = (v: number) => (v - 100);
    expect(step(h!.suggestedLoad!)).toBeGreaterThan(step(n!.suggestedLoad!));
    expect(ex.id).toBe(id);
  });
});
