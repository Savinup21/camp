// Camp 2.0 §5 regression suite: the deterministic engine and its structured explanations across the scenarios the
// spec lists. No new physiological rules — these pin what the planner and check-in already do.
import {
  addDays, adjustToday, changeKind, explainSession, generatePlan, generateWeek, getExercise, weekdayOf,
  type CheckIn, type PlanInput, type PlannedSession,
} from '../../src/engine';
import { castsHeavy } from '../../src/engine/groups';
import { BOXER, BOXER_SPORT, camp, MMA, MMA_SPORT, profile, sport, WEEK_START, WRESTLER, WRESTLER_SPORT } from './fixtures';

const heavyLegs = (s: PlannedSession) => s.exercises.filter((e) => castsHeavy(e) && getExercise(e.exerciseId).lowerBodyHeavy);
const check = (date: string, over: Partial<CheckIn> = {}): CheckIn => ({ id: 'c', date, hardSportLast24h: false, soreness: 2, energy: 3, pain: null, ...over });
const plan = (over: Partial<PlanInput> = {}): PlannedSession[] => generatePlan({
  profile: BOXER, recurringSchedule: BOXER_SPORT, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 6, planStartDate: WEEK_START, ...over,
});
const ctx = { profile: BOXER, weekIndex: 4 };
const legDay = generateWeek({ profile: { ...BOXER, liftingDaysPerWeek: 4, split: 'upper_lower' }, sportSessions: [], logs: [], weekStart: WEEK_START })
  .find((s) => heavyLegs(s).length > 0) as PlannedSession;

describe('determinism', () => {
  it('same input → identical plan and explanations', () => {
    const a = plan(); const b = plan();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.map((s) => explainSession(s, BOXER_SPORT))).toEqual(b.map((s) => explainSession(s, BOXER_SPORT)));
  });
});

describe('structured explanation', () => {
  it('every planned session carries a reason code, its sentence and a change kind', () => {
    for (const s of plan()) {
      const e = explainSession(s, BOXER_SPORT);
      expect(e.code).not.toBeNull();
      expect(e.reason.length).toBeGreaterThan(5);
      expect(e.reason).not.toMatch(/\{|\}|undefined/);
      expect(['none', 'modified', 'rescheduled']).toContain(e.change);
    }
  });
  it('change kinds come from the adjustments: lighter = modified, swapped session = rescheduled', () => {
    expect(changeKind([])).toBe('none');
    expect(changeKind(['low_readiness'])).toBe('modified');
    expect(changeKind(['hard_training_soon', 'pain'])).toBe('modified');
    expect(changeKind(['very_low_readiness'])).toBe('rescheduled');
    expect(changeKind(['schedule_conflict'])).toBe('rescheduled');
  });
});

describe('hard session before / after lifting', () => {
  it('hard training later today → heavy legs lightened, explained as a modification tied to that session', () => {
    const date = WEEK_START; // Monday
    const s = { ...legDay, date };
    const out = adjustToday(s, check(date, { hardSoon: true }), ctx);
    expect(heavyLegs(out)).toHaveLength(0);
    const e = explainSession(out, sport([[0, 'hard']]));
    expect(e.change).toBe('modified');
    expect(e.relatedSport).toEqual({ date, intensity: 'hard', sameDay: true });
    expect(e.conflict).toBe(true);
  });
  it('hard session already done today → heavy legs lightened (hard_sport_today)', () => {
    const out = adjustToday(legDay, check(legDay.date, { training: 'after', trainingIntensity: 'hard' }), ctx);
    expect(heavyLegs(out)).toHaveLength(0);
    expect(out.adjustedBy).toContain('hard_sport_today');
  });
  it('a hard session tomorrow is reported as the related session', () => {
    const mon = { ...legDay, date: WEEK_START };
    expect(explainSession(mon, sport([[1, 'hard'], [0, 'technical']])).relatedSport).toMatchObject({ intensity: 'hard', sameDay: false });
  });
});

describe('consecutive hard days', () => {
  it('five hard days in a row: still the asked-for number of lifts, at most two heavy-leg days', () => {
    const out = generateWeek({ profile: WRESTLER, sportSessions: WRESTLER_SPORT, logs: [], weekStart: WEEK_START });
    expect(out).toHaveLength(WRESTLER.liftingDaysPerWeek);
    expect(out.filter((s) => heavyLegs(s).length > 0).length).toBeLessThanOrEqual(2);
  });
});

describe('multiple sessions a day / multiple sports', () => {
  it('two sessions on one day → the harder one is the related session', () => {
    const s = { ...legDay, date: WEEK_START };
    const e = explainSession(s, sport([[0, 'technical', 'am'], [0, 'hard', 'pm']]));
    expect(e.relatedSport).toMatchObject({ intensity: 'hard', sameDay: true });
  });
  it('a mixed MMA week plans cleanly and every lift is explained', () => {
    const out = generateWeek({ profile: MMA, sportSessions: MMA_SPORT, logs: [], weekStart: WEEK_START });
    expect(out).toHaveLength(MMA.liftingDaysPerWeek);
    out.forEach((s) => expect(explainSession(s, MMA_SPORT).code).not.toBeNull());
  });
});

describe('schedule changes', () => {
  it('dropping a hard session for one week changes only that week, deterministically', () => {
    const drop = [{ id: 'o1', weekStart: WEEK_START, op: 'drop' as const, sportSessionId: BOXER_SPORT[1]!.id }];
    const a = plan({ weekOverrides: drop }); const b = plan({ weekOverrides: drop });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const next = plan({ weekOverrides: drop, fromDate: addDays(WEEK_START, 7) });
    expect(JSON.stringify(next)).toBe(JSON.stringify(plan({ fromDate: addDays(WEEK_START, 7) })));
  });
});

describe('missed sessions', () => {
  it('a missed week never adds make-up sessions to the next one', () => {
    const next = addDays(WEEK_START, 7);
    const afterMiss = plan({ fromDate: next });
    expect(afterMiss).toHaveLength(BOXER.liftingDaysPerWeek);
    expect(afterMiss.every((s) => s.date >= next)).toBe(true);
  });
});

describe('incomplete schedules', () => {
  it('no sport sessions yet → still a full lifting week; nothing claims a sport conflict', () => {
    const out = plan({ recurringSchedule: [] });
    expect(out).toHaveLength(BOXER.liftingDaysPerWeek);
    out.forEach((s) => { const e = explainSession(s, []); expect(e.relatedSport).toBeNull(); expect(e.conflict).toBe(false); });
  });
});

describe('competition proximity', () => {
  it('event 4 days out → no heavy legs in the plan', () => {
    const out = plan({ camp: camp(addDays(WEEK_START, 4)), profile: profile({ liftingDaysPerWeek: 3 }) });
    out.forEach((s) => expect(heavyLegs(s)).toHaveLength(0));
  });
});

describe('recovery vs progression', () => {
  it('very low readiness beats the planned progression: recovery, explained as rescheduled', () => {
    const s = plan()[0]!;
    const out = adjustToday(s, check(s.date, { soreness: 5, energy: 1, hardSportLast24h: true }), ctx);
    expect(out.kind).toBe('recovery');
    expect(explainSession(out, BOXER_SPORT).change).toBe('rescheduled');
  });
  it('sharp pain → rest (no exercises) even when the athlete asks for the original', () => {
    const s = plan()[0]!;
    const out = adjustToday(s, check(s.date, { pain: { region: 'knee', severity: 'sharp' } }), { ...ctx, forceOriginal: true });
    expect(out.exercises).toHaveLength(0);
    expect(weekdayOf(out.date)).toBe(weekdayOf(s.date));
  });
});
