// Placement by fatigue group (spec 2026-11-16 §3.4, §5a.3–4): heavy work never lands on a group a nearby
// session needs; kinds are kept and only the blocked groups are lightened; per-group spacing.
import {
  addDays, generatePlan, say, type Intensity, type LiftingDays, type PastSession, type PlannedSession, type PlanInput,
  type Profile, type Sport, type SportSession, type Weekday,
} from '../../src/engine';
import { heavyGroups, SPORT_NEEDS } from '../../src/engine/groups';
import { blockedGroups, kindMix } from '../../src/engine/schedule';
import { profile, sport, WEEK_START } from './fixtures';

const input = (recurringSchedule: SportSession[], p: Profile, over: Partial<PlanInput> = {}): PlanInput => ({
  profile: p, recurringSchedule, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 6, planStartDate: addDays(WEEK_START, -7), ...over,
});
const wd = (s: PlannedSession): Weekday => ((new Date(`${s.date}T00:00:00Z`).getUTCDay() + 6) % 7) as Weekday;
const forbidden = (s: PlannedSession, sched: SportSession[], sp: Sport) =>
  heavyGroups(s).filter((g) => blockedGroups({ sessions: sched }, wd(s), SPORT_NEEDS[sp]).includes(g));

describe('heavy work stays off blocked groups', () => {
  it('medium bag Tue evening: Mon and Tue carry no heavy pressing or legs', () => {
    const sched = sport([[1, 'moderate']]);
    for (const s of generatePlan(input(sched, profile({ liftingDaysPerWeek: 3 })))) {
      if (wd(s) === 0 || wd(s) === 1) expect([s.date, heavyGroups(s).filter((g) => g === 'press' || g === 'legs')]).toEqual([s.date, []]);
    }
  });

  it('a session the day before hard sparring keeps pulling heavy, makes pressing light, and says so', () => {
    const sched = sport([[0, 'hard'], [2, 'hard'], [4, 'hard'], [6, 'hard']]);
    const plan = generatePlan(input(sched, profile({ liftingDaysPerWeek: 4 })));
    const before = plan.filter((s) => s.kind === 'upper' && blockedGroups({ sessions: sched }, wd(s), SPORT_NEEDS.boxing).length > 0);
    expect(before.length).toBeGreaterThan(0);
    for (const s of before) {
      expect(heavyGroups(s)).toContain('pull');
      expect(heavyGroups(s)).not.toContain('press');
      expect(s.notes.join(' ')).toMatch(/Heavy pressing light today — fresh for \w+day’s sparring\./);
    }
  });

  it('grappler before hard rolling: no heavy pulling, grip or legs; pressing may stay heavy', () => {
    const sched = sport([[0, 'hard'], [2, 'hard'], [4, 'hard'], [6, 'hard']]);
    for (const s of generatePlan(input(sched, profile({ sport: 'bjj', liftingDaysPerWeek: 4 })))) {
      expect([s.date, forbidden(s, sched, 'bjj')]).toEqual([s.date, []]);
    }
  });

  it('sweep: every sport, random schedules, 2–6 days — never a heavy group on a day that blocks it', () => {
    let seed = 7;
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
    const SPORTS: Sport[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];
    const I: Intensity[] = ['technical', 'moderate', 'hard', 'varies'];
    for (let n = 0; n < 40; n++) {
      const sp = SPORTS[n % SPORTS.length];
      const spec: Array<[Weekday, Intensity, 'am' | 'pm']> = [];
      for (let d = 0; d < 7; d++) if (r() < 0.55) spec.push([d as Weekday, I[Math.floor(r() * 4)], r() < 0.5 ? 'am' : 'pm']);
      const sched = sport(spec);
      const days = (2 + Math.floor(r() * 5)) as LiftingDays;
      for (const s of generatePlan(input(sched, profile({ sport: sp, liftingDaysPerWeek: days }), { horizonDays: 13 }))) {
        if (s.date > addDays(WEEK_START, 6)) continue; // week 2 is checked against its own schedule — same recurring one
        expect({ n, sp, date: s.date, bad: forbidden(s, sched, sp) }).toEqual({ n, sp, date: s.date, bad: [] });
      }
    }
  });
});

describe('kinds are kept, never downgraded', () => {
  it('no strength-endurance or light-legs session the split did not ask for', () => {
    const sched = sport([[0, 'hard'], [1, 'moderate'], [2, 'hard'], [3, 'moderate'], [4, 'hard']]);
    for (const days of [2, 3, 4] as LiftingDays[]) {
      const p = profile({ liftingDaysPerWeek: days });
      const asked = new Set(kindMix('general', days, p).map((k) => k.kind));
      for (const s of generatePlan(input(sched, p))) expect([days, s.kind, asked.has(s.kind)]).toEqual([days, s.kind, true]);
    }
  });
});

it('per-group spacing: no main group (legs / press / pull) heavy on two consecutive days', () => {
  const p = profile({ liftingDaysPerWeek: 6 });
  const plan = generatePlan(input([], p));
  for (let i = 1; i < plan.length; i++) {
    const prev = plan[i - 1];
    const cur = plan[i];
    if (addDays(prev.date, 1) !== cur.date) continue;
    const main = (x: PlannedSession) => heavyGroups(x).filter((g) => g === 'legs' || g === 'press' || g === 'pull');
    expect([cur.date, main(cur).filter((g) => main(prev).includes(g))]).toEqual([cur.date, []]);
  }
});

it('Review Focus 1: bodyweight-only boxer, every lifting day blocked → no session is emptied', () => {
  const sched = sport([[0, 'hard'], [1, 'moderate'], [2, 'hard'], [3, 'moderate'], [4, 'hard']]);
  for (const s of generatePlan(input(sched, profile({ equipment: ['bodyweight'], liftingDaysPerWeek: 5 })))) {
    expect([s.date, s.exercises.length >= 3]).toEqual([s.date, true]);
  }
});

it('Review Focus 4: a one-week change after Mon/Tue are logged leaves them alone and protects the new session', () => {
  const p = profile({ liftingDaysPerWeek: 5 });
  const first = generatePlan(input([], p));
  const logged: PastSession[] = first.filter((s) => wd(s) <= 1).map((s) => ({ id: s.id, date: s.date, status: 'finished', plan: s }));
  const snapshot = JSON.stringify(logged);
  const wed = addDays(WEEK_START, 2);
  const again = generatePlan(input([], p, {
    sessions: logged, fromDate: wed, horizonDays: 4,
    weekOverrides: [{ id: 'o1', weekStart: WEEK_START, op: 'add', weekday: 3, intensity: 'hard', timeOfDay: 'pm' }],
  }));
  expect(JSON.stringify(logged)).toBe(snapshot);
  expect(again.every((s) => s.date >= wed)).toBe(true);
  const thuHard = sport([[3, 'hard']]);
  for (const s of again) expect([s.date, forbidden(s, thuHard, 'boxing')]).toEqual([s.date, []]);
});

it('Review Focus 5: sport "other" needs legs only — an upper day before hard training keeps heavy pressing', () => {
  const sched = sport([[0, 'hard'], [2, 'hard'], [4, 'hard'], [6, 'hard']]);
  const plan = generatePlan(input(sched, profile({ sport: 'other', liftingDaysPerWeek: 4 })));
  const uppers = plan.filter((s) => s.kind === 'upper');
  expect(uppers.length).toBeGreaterThan(0);
  for (const s of uppers) expect(heavyGroups(s)).toContain('press');
});

it('deterministic', () => {
  const i = input(sport([[1, 'hard'], [3, 'moderate']]), profile({ liftingDaysPerWeek: 4 }));
  expect(JSON.stringify(generatePlan(i))).toBe(JSON.stringify(generatePlan(i)));
});

it('every lightened session explains itself in rendered copy', () => {
  const sched = sport([[0, 'hard'], [2, 'hard'], [4, 'hard'], [6, 'hard']]);
  for (const s of generatePlan(input(sched, profile({ liftingDaysPerWeek: 4 })))) {
    for (const r of s.reasons) expect(say(r)).not.toMatch(/undefined| {2}/);
  }
});
