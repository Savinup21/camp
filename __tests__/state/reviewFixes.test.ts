// Final-review findings (fatigue groups), each reproduced before its fix.
import { addDays, generatePlan, getExercise, type LoggedSet, type PlanInput, type PlannedSession, type Profile, type SportSession } from '../../src/engine';
import { heavyCapable, heavyGroups, lightenGroups } from '../../src/engine/groups';
import { reason } from '../../src/engine/reasons';
import { swapIn } from '../../src/engine/safety';
import { buildSession } from '../../src/engine/sessions';
import * as repo from '../../src/db/repos';
import { migrate } from '../../src/db/schema';
import { samePlan } from '../../src/state/planCore';
import { profile, WEEK_START } from '../engine/fixtures';
import { memoryDb } from '../db/sqljs';

const input = (p: Profile, sched: SportSession[] = [], over: Partial<PlanInput> = {}): PlanInput => ({
  profile: p, recurringSchedule: sched, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 13, planStartDate: addDays(WEEK_START, -7), ...over,
});

describe('Critical 1: the stored plan compares equal to the engine plan after a storage round-trip', () => {
  it('with logged loads (suggestedLoad present), stored == generated — no endless rewrite', async () => {
    const p = profile({ liftingDaysPerWeek: 3 });
    const first = generatePlan(input(p));
    const logs: LoggedSet[] = first.flatMap((s, i) => s.exercises.map((e, j) => ({
      id: `l${i}-${j}`, sessionId: `old${i}`, exerciseId: e.exerciseId, setIndex: 0, reps: 5, load: 40, rir: 2,
      completedAt: `${addDays(WEEK_START, -3)}T18:00:00.000Z`,
    })));
    const next = generatePlan(input(p, [], { logs }));
    expect(next.some((s) => s.exercises.some((e) => e.suggestedLoad !== undefined))).toBe(true);
    const db = await memoryDb();
    await migrate(db);
    await repo.replaceFuturePlan(db, WEEK_START, next);
    const stored = await repo.getFuturePlan(db, WEEK_START);
    expect(samePlan(next, stored)).toBe(true);
  });

  it('a real change is still a change', () => {
    const next = generatePlan(input(profile()));
    const edited: PlannedSession[] = next.map((s, i) => (i === 0 ? { ...s, exercises: s.exercises.map((e, j) => (j === 0 ? { ...e, sets: e.sets + 1 } : e)) } : s));
    expect(samePlan(next, edited)).toBe(false);
  });
});

it('Important 2: lightening never adds volume back to a deloaded / tapered lift', () => {
  const P = profile();
  const s = buildSession({ date: WEEK_START, kind: 'full_body', variant: 'A', phase: 'general', profile: P, rotation: 0, mainRotation: 0, why: reason('rest_plain') });
  const deloaded: PlannedSession = { ...s, exercises: s.exercises.map((e) => ({ ...e, sets: 2, targetRir: 4 })) };
  const light = lightenGroups(deloaded, ['legs'], P);
  const changed = light.exercises.filter((e, i) => e !== deloaded.exercises[i]);
  expect(changed.length).toBeGreaterThan(0);
  for (const e of changed) {
    expect(e.sets).toBeLessThanOrEqual(2);
    expect(e.targetRir).toBeGreaterThanOrEqual(4);
  }
});

it('Important 3: a home-gym athlete with no schedule clashes never gets a "No clean slot" note', () => {
  for (const equipment of [['bodyweight'], ['dumbbells', 'bodyweight'], ['kettlebells', 'bodyweight']] as Profile['equipment'][]) {
    const notes = generatePlan(input(profile({ equipment, liftingDaysPerWeek: 3 }))).flatMap((s) => s.notes);
    expect([equipment, notes.filter((n) => n.startsWith('No clean slot'))]).toEqual([equipment, []]);
  }
});

it('Important 4: grip spacing never takes heavy pulling away (spacing is for legs / press / pull)', () => {
  const plan = generatePlan(input(profile({ sport: 'other', liftingDaysPerWeek: 4, split: 'upper_lower' })));
  expect(plan.flatMap((s) => s.notes).filter((n) => /grip work kept light/.test(n))).toEqual([]);
  const uppers = plan.filter((s) => s.kind === 'upper');
  expect(uppers.length).toBeGreaterThan(0);
  for (const s of uppers) expect([s.date, heavyGroups(s).includes('pull')]).toEqual([s.date, true]);
});

it('Important 5: a substitution keeps the role it replaces', () => {
  const old = getExercise('db_bench');
  const sub = getExercise('push_up');
  expect(heavyCapable(old)).toContain('press');
  expect(swapIn({ exerciseId: 'db_bench', sets: 3, reps: '8-12', targetRir: 3, restSec: 60, role: 'endurance' }, sub, old).role).toBe('endurance');
  expect(swapIn({ exerciseId: 'db_bench', sets: 3, reps: '8-12', targetRir: 3, restSec: 60, role: 'main' }, sub, old, true).role).toBe('main');
});
