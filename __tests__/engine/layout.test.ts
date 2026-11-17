// Fixed weekly layout: the athlete pins a session (or rest) to a weekday; the planner fills the rest around it.
import { addDays, generatePlan, type PlanInput } from '../../src/engine';
import { heavyGroups } from '../../src/engine/groups';
import type { Profile, WeekLayout } from '../../src/engine/types';
import { BOXER, BOXER_SPORT, WEEK_START } from './fixtures';

const week = (layout: WeekLayout, over: Partial<PlanInput> = {}, prof: Partial<Profile> = {}) =>
  generatePlan({
    profile: { ...BOXER, liftingDaysPerWeek: 3, split: 'upper_lower', ...prof, layout }, recurringSchedule: [], weekOverrides: [],
    logs: [], sessions: [], checkIns: [], fromDate: WEEK_START, horizonDays: 6, planStartDate: WEEK_START, ...over,
  });
const on = (plan: ReturnType<typeof generatePlan>, d: number) => plan.find((s) => s.date === addDays(WEEK_START, d));

describe('weekly layout', () => {
  it('pins sessions to their weekdays and says so', () => {
    const plan = week({ 0: { kind: 'lower' }, 3: { kind: 'upper' } });
    expect(on(plan, 0)).toMatchObject({ kind: 'lower' });
    expect(on(plan, 3)).toMatchObject({ kind: 'upper' });
    expect(on(plan, 0)!.why).toBe('Legs on Mondays — your weekly layout.');
    expect(plan).toHaveLength(3); // the third day is Camp's pick
  });

  it('rest days get no lifting', () => {
    const plan = week({ 0: 'rest', 1: 'rest', 2: 'rest', 3: 'rest' });
    expect(plan.map((s) => s.date)).toEqual([4, 5, 6].map((d) => addDays(WEEK_START, d)));
  });

  it('a push/pull pin keeps its variant', () => {
    const plan = week({ 1: { kind: 'upper', variant: 'pull' } }, {}, { split: 'ppl' });
    expect(on(plan, 1)).toMatchObject({ kind: 'upper', variant: 'pull' });
  });

  it('a one-off swap for a date beats the layout', () => {
    const plan = week({ 0: { kind: 'lower' } }, { dayChoices: [{ date: WEEK_START, kind: 'power' }] });
    expect(on(plan, 0)).toMatchObject({ kind: 'power' });
  });

  it('safety lightens a pinned day but never moves or renames it', () => {
    // BOXER_SPORT: hard sparring Tuesday. Legs pinned on Monday stay on Monday, as legs, with no heavy leg work.
    const plan = week({ 0: { kind: 'lower' } }, { recurringSchedule: BOXER_SPORT });
    const mon = on(plan, 0)!;
    expect(mon.kind).toBe('lower');
    expect(heavyGroups(mon)).not.toContain('legs');
  });

  it('no layout → the plan is exactly what it was', () => {
    const before = generatePlan({
      profile: { ...BOXER, liftingDaysPerWeek: 3 }, recurringSchedule: BOXER_SPORT, weekOverrides: [], logs: [], sessions: [], checkIns: [],
      fromDate: WEEK_START, horizonDays: 6, planStartDate: WEEK_START,
    });
    const after = week({}, { recurringSchedule: BOXER_SPORT }, { split: undefined as never });
    expect(after.map((s) => [s.date, s.kind])).toEqual(before.map((s) => [s.date, s.kind]));
  });
});
