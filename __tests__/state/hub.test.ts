// D17: Today as hub — engine day choices, 20–90 min sessions, check-in reasons, training status, swap options, v9 storage.
import { addDays, generatePlan, getExercise, type PlanInput, type SportSession } from '../../src/engine';
import { bucketFor } from '../../src/engine/templates';
import * as repo from '../../src/db/repos';
import { migrate } from '../../src/db/schema';
import { lengthOptions, swapOptions, trainingContext, trainingEntry, trainingOn, usualMinutes } from '../../src/state/hub';
import type { PlanData } from '../../src/state/planCore';
import { BOXER, BOXER_SPORT, WEEK_START } from '../engine/fixtures';
import { memoryDb } from '../db/sqljs';

const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  profile: { ...BOXER, liftingDaysPerWeek: 3 }, recurringSchedule: BOXER_SPORT, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 6, planStartDate: WEEK_START, ...over,
});

describe('session length 20–90', () => {
  it('buckets keep 30/45/60 as-is', () => {
    expect([20, 30, 37, 40, 45, 52, 55, 60, 74, 75, 90].map(bucketFor)).toEqual([30, 30, 30, 45, 45, 45, 60, 60, 60, 90, 90]);
  });
  it('shorter sessions have fewer exercises, longer ones more', () => {
    const count = (m: number) => generatePlan(input({ profile: { ...BOXER, liftingDaysPerWeek: 3, sessionMinutes: m } }))
      .reduce((n, s) => n + s.exercises.length, 0);
    expect(count(20)).toBeLessThan(count(45));
    expect(count(90)).toBeGreaterThanOrEqual(count(60));
    // 75–90 min fills with extra sets (main lifts first), never past 6 sets or the time.
    const sets = (m: number) => generatePlan(input({ profile: { ...BOXER, liftingDaysPerWeek: 3, sessionMinutes: m } })).reduce((n, s) => n + s.exercises.reduce((k, e) => k + e.sets, 0), 0);
    expect(sets(90)).toBeGreaterThan(sets(60));
    expect(generatePlan(input({ profile: { ...BOXER, sessionMinutes: 90 } })).every((s) => s.exercises.every((e) => e.sets <= 6) && s.minutes <= 90)).toBe(true);
    expect(generatePlan(input({ profile: { ...BOXER, sessionMinutes: 20 } })).every((s) => s.minutes <= 30)).toBe(true);
  });
});

describe('day choices (engine)', () => {
  const plain = generatePlan(input());
  const first = plain[0];
  it('a shorter day trims only that day', () => {
    const out = generatePlan(input({ dayChoices: [{ date: first.date, minutes: 20 }] }));
    expect(out[0].exercises.length).toBeLessThan(first.exercises.length);
    expect(out.slice(1)).toEqual(plain.slice(1));
    // More time adds work to that day only.
    const long = generatePlan(input({ dayChoices: [{ date: first.date, minutes: 90 }] }));
    const sets = (s: typeof first) => s.exercises.reduce((n, e) => n + e.sets, 0);
    expect(sets(long[0])).toBeGreaterThan(sets(first));
    expect(long[0].minutes).toBeLessThanOrEqual(90);
    expect(long.slice(1)).toEqual(plain.slice(1));
  });
  it('a swap fixes that day and the week re-plans around it; the session explains it', () => {
    const out = generatePlan(input({ dayChoices: [{ date: first.date, kind: 'power' }] }));
    const chosen = out.find((s) => s.date === first.date)!;
    expect(chosen.kind).toBe('power');
    expect(chosen.why).toBe('Your call: power today.');
    expect(out.length).toBe(plain.length); // same number of lifting days
  });
  it('safety still runs last on a chosen session', () => {
    const youth = generatePlan(input({ profile: { ...BOXER, ageBand: '13_15', liftingDaysPerWeek: 3 }, dayChoices: [{ date: first.date, kind: 'lower' }] }));
    const rank = { '13_15': 0, '16_17': 1, '18_plus': 2 } as const;
    expect(youth.find((s) => s.date === first.date)?.exercises.every((e) => rank[getExercise(e.exerciseId).minAgeBand] === 0)).toBe(true);
  });
  it('deterministic', () => {
    const c = [{ date: first.date, kind: 'upper' as const, minutes: 30 }];
    expect(generatePlan(input({ dayChoices: c }))).toEqual(generatePlan(input({ dayChoices: c })));
  });
});

// BOXER_SPORT: Mon technical, Tue hard, Wed technical, Thu hard, Sat hard.
const base = (over: Partial<PlanData & { cardio: repo.CardioEntry[] }> = {}) => ({
  profile: { ...BOXER, planStartDate: WEEK_START }, sport: BOXER_SPORT, camp: null, overrides: [], logs: [], checkIns: [], forceOriginal: [], cardio: [],
  ...over,
});
const tue = addDays(WEEK_START, 1);
const wed = addDays(WEEK_START, 2);
const log = (over: Partial<repo.CardioEntry>): repo.CardioEntry => ({
  id: 'l', date: tue, type: 'boxing_sparring', durationMin: 45, intensity: 'vigorous', kcal: 400, manual: false, burn: true, loggedAt: `${tue}T19:00:00.000Z`, ...over,
});

describe('check-in prefill with reasons', () => {
  it('schedule, then what was logged', () => {
    expect(trainingContext(base(), wed).recent).toEqual({ value: true, because: 'From your schedule: hard sparring yesterday.' });
    expect(trainingContext(base({ cardio: [log({})] }), wed).recent).toEqual({ value: true, because: 'You logged hard sparring yesterday.' });
    expect(trainingContext(base({ cardio: [log({ intensity: 'moderate', sportSessionId: 's1' })] }), wed).recent.value).toBe(false);
    expect(trainingContext(base(), wed).soon).toEqual({ value: true, because: 'From your schedule: hard sparring tomorrow.' });
    expect(trainingContext(base(), tue).soon.because).toBe('From your schedule: hard sparring today.');
    expect(trainingContext(base({ sport: [] }), wed)).toEqual({ recent: { value: false, because: null }, soon: { value: false, because: null } });
    expect(trainingContext(base({ sport: [], checkIns: [{ id: 'c', date: tue, hardSportLast24h: false, hardSoon: true, soreness: 2, energy: 3, pain: null }] }), wed).recent.value).toBe(true);
  });
});

describe('training today', () => {
  const s = BOXER_SPORT.find((x) => x.weekday === 1)!;
  it('pending → logged → skipped (via a one-week drop)', () => {
    expect(trainingOn(base(), tue).map((t) => t.status.kind)).toEqual(['pending']);
    expect(trainingOn(base({ cardio: [log({ sportSessionId: s.id })] }), tue)[0].status.kind).toBe('logged');
    const skipped = trainingOn(base({ overrides: [{ id: 'o1', weekStart: WEEK_START, op: 'drop', sportSessionId: s.id }] }), tue)[0];
    expect(skipped.status).toEqual({ kind: 'skipped', overrideId: 'o1' });
  });
  it('Done uses the schedule; Easier steps down; Varies needs the answer', () => {
    const a = { id: 'x', date: tue, session: s, sport: 'boxing', minutes: 45, kcal: 400, loggedAt: 'now' };
    expect(trainingEntry({ ...a, result: 'done' })).toMatchObject({ type: 'boxing_sparring', intensity: 'vigorous', sportSessionId: s.id, burn: true });
    expect(trainingEntry({ ...a, result: 'easier' }).intensity).toBe('moderate');
    const varies: SportSession = { ...s, intensity: 'varies' };
    expect(trainingEntry({ ...a, session: varies, result: 'done', intensity: 'technical' }).intensity).toBe('light');
    expect(trainingEntry({ ...a, sport: 'other', result: 'done' })).toMatchObject({ type: 'other', customName: 'Training' });
  });
  it('usual minutes = last time, else an hour', () => {
    expect(usualMinutes([], 's')).toBe(60);
    expect(usualMinutes([log({ sportSessionId: 's', durationMin: 30, loggedAt: '1' }), log({ sportSessionId: 's', durationMin: 75, loggedAt: '2' })], 's')).toBe(75);
  });
});

describe('swap + short on time', () => {
  const labels = (o: ReturnType<typeof swapOptions>) => o.map((x) => x.label);

  it('tailored to the split: full body', () => {
    expect(labels(swapOptions(base({ sport: [] }), WEEK_START, { kind: 'full_body', variant: 'A' }, 'full_body'))).toEqual(['Power', 'Recovery']);
    expect(labels(swapOptions(base({ sport: [] }), WEEK_START, { kind: 'power' }, 'full_body'))).toEqual(['Full body', 'Recovery']);
  });

  it('tailored to the split: upper / lower', () => {
    expect(labels(swapOptions(base({ sport: [] }), WEEK_START, { kind: 'upper' }, 'upper_lower'))).toEqual(['Lower', 'Light legs', 'Power', 'Recovery']);
  });

  it('tailored to the split: push / pull / legs (push and pull are their own options)', () => {
    const o = swapOptions(base({ sport: [] }), WEEK_START, { kind: 'upper', variant: 'push' }, 'ppl');
    expect(labels(o)).toEqual(['Pull', 'Legs', 'Recovery']);
    expect(o[0]).toEqual({ kind: 'upper', variant: 'pull', label: 'Pull' });
  });

  it('no heavy legs next to hard sparring, whatever the split', () => {
    expect(labels(swapOptions(base(), WEEK_START, { kind: 'upper' }, 'upper_lower'))).toEqual(['Light legs', 'Power', 'Recovery']); // Tue hard tomorrow
    expect(labels(swapOptions(base(), addDays(WEEK_START, 4), { kind: 'power' }, 'full_body'))).toEqual(['Recovery']); // Sat hard tomorrow
    expect(labels(swapOptions(base(), WEEK_START, { kind: 'upper', variant: 'pull' }, 'ppl'))).toEqual(['Push', 'Recovery']);
  });

  it('a swapped push / pull day is planned as that variant', () => {
    const tueDate = addDays(WEEK_START, 1);
    const plan = generatePlan(input({ recurringSchedule: [], profile: { ...BOXER, liftingDaysPerWeek: 3, split: 'ppl' }, dayChoices: [{ date: tueDate, kind: 'upper', variant: 'pull' }] }));
    expect(plan.find((x) => x.date === tueDate)).toMatchObject({ kind: 'upper', variant: 'pull' });
  });
  it('any other length is offered, shorter or longer', () => {
    expect(lengthOptions(45)).toEqual([20, 30, 60, 75, 90]);
    expect(lengthOptions(90)).toEqual([20, 30, 45, 60, 75]);
  });
});

describe('v9 storage', () => {
  it('one live choice per date; merge; clear', async () => {
    const db = await memoryDb();
    await migrate(db);
    await repo.setDayChoice(db, tue, { minutes: 30 }, '2026-11-09T10:00:00.000Z', () => 'd1');
    await repo.setDayChoice(db, tue, { kind: 'upper' }, '2026-11-09T11:00:00.000Z', () => 'd2');
    expect(await repo.getDayChoices(db)).toEqual([{ date: tue, minutes: 30, kind: 'upper' }]);
    // A push/pull swap keeps its variant (stored as "upper:pull" in the same column — no schema change).
    await repo.setDayChoice(db, tue, { kind: 'upper', variant: 'pull' }, '2026-11-09T11:30:00.000Z', () => 'd3');
    expect(await repo.getDayChoices(db)).toEqual([{ date: tue, minutes: 30, kind: 'upper', variant: 'pull' }]);
    await repo.setDayChoice(db, tue, { kind: 'upper', variant: null }, '2026-11-09T11:40:00.000Z', () => 'd4');
    expect(await repo.getDayChoices(db)).toEqual([{ date: tue, minutes: 30, kind: 'upper' }]);
    await repo.setDayChoice(db, tue, { minutes: null });
    expect(await repo.getDayChoices(db)).toEqual([{ date: tue, kind: 'upper' }]);
    await repo.setDayChoice(db, tue, { kind: null });
    expect(await repo.getDayChoices(db)).toEqual([]);
    await repo.setDayChoice(db, tue, { kind: null }); // clearing nothing is a no-op
  });
  it('deleteWeekOverride undoes one change only', async () => {
    const db = await memoryDb();
    await migrate(db);
    await repo.addWeekOverride(db, { id: 'a', weekStart: WEEK_START, op: 'drop', sportSessionId: 's1' });
    await repo.addWeekOverride(db, { id: 'b', weekStart: WEEK_START, op: 'drop', sportSessionId: 's2' });
    await repo.deleteWeekOverride(db, 'a');
    expect((await repo.getWeekOverrides(db)).map((o) => o.id)).toEqual(['b']);
  });
});

describe('daily reset', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { msToMidnight } = require('../../src/lib/midnight') as typeof import('../../src/lib/midnight');
  it('fires just after the next local midnight', () => {
    expect(msToMidnight(new Date(2026, 10, 9, 23, 59, 0))).toBe(61_000);
    expect(msToMidnight(new Date(2026, 10, 9, 0, 0, 0))).toBe(24 * 3600_000 + 1000);
  });
});
