// Weekly coverage (spec 2026-11-16 §3.5): legs, press and pull each get a heavy slot, or the week says so plainly —
// unless safety or the camp phase removed it, or the athlete's split never loads that group.
import { addDays, generatePlan, type PlanInput, type Profile, type SportSession } from '../../src/engine';
import { missingMainGroups } from '../../src/engine/week';
import { camp, profile, sport, WEEK_START } from './fixtures';

const input = (recurringSchedule: SportSession[], p: Profile, over: Partial<PlanInput> = {}): PlanInput => ({
  profile: p, recurringSchedule, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 6, planStartDate: addDays(WEEK_START, -21), ...over,
});
const notes = (i: PlanInput) => generatePlan(i).flatMap((s) => s.notes);
const SEVEN_HARD = sport([[0, 'hard'], [1, 'hard'], [2, 'hard'], [3, 'hard'], [4, 'hard'], [5, 'hard'], [6, 'hard']]);

it('every day hard: the week says it couldn’t keep pressing or legs heavy (Review Focus 2)', () => {
  const n = notes(input(SEVEN_HARD, profile({ liftingDaysPerWeek: 3 })));
  expect(n).toContain('No clean slot for heavy pressing this week — kept it light.');
  expect(n).toContain('No clean slot for heavy legs this week — kept it light.');
  expect(n.filter((x) => x.startsWith('No clean slot for heavy pulling'))).toEqual([]); // boxing doesn't need pull fresh
});

it('…and still plans within budget (Review Focus 2)', () => {
  const i = input(SEVEN_HARD, profile({ liftingDaysPerWeek: 6 }), { horizonDays: 13 });
  generatePlan(i);
  const times = Array.from({ length: 5 }, () => { const t = performance.now(); generatePlan(i); return performance.now() - t; }).sort((a, b) => a - b);
  expect(times[2]).toBeLessThan(100);
});

it('hard Tue/Thu evenings leave room: no coverage note', () => {
  expect(notes(input(sport([[1, 'hard'], [3, 'hard']]), profile())).filter((x) => x.startsWith('No clean slot'))).toEqual([]);
});

it('taper (fight 6 days out) never reports missing heavy work', () => {
  const n = notes(input(SEVEN_HARD, profile({ liftingDaysPerWeek: 3 }), { camp: camp(addDays(WEEK_START, 6)) }));
  expect(n.filter((x) => x.startsWith('No clean slot'))).toEqual([]);
});

it('13–15 age band (safety shapes the week) never reports missing heavy work', () => {
  const n = notes(input(SEVEN_HARD, profile({ liftingDaysPerWeek: 3, ageBand: '13_15' })));
  expect(n.filter((x) => x.startsWith('No clean slot'))).toEqual([]);
});

it('only groups the week’s sessions actually loaded (before protection) can be reported', () => {
  expect(missingMainGroups([], ['legs'], 'general')).toEqual(['legs']);
  expect(missingMainGroups([], [], 'general')).toEqual([]);
});

it('the note goes on the first open session only, once per group', () => {
  const plan = generatePlan(input(SEVEN_HARD, profile({ liftingDaysPerWeek: 3 })));
  const carrying = plan.filter((s) => s.notes.some((x) => x.startsWith('No clean slot')));
  expect(carrying.map((s) => s.date)).toEqual([plan[0].date]);
});
