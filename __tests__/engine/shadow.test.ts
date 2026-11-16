// Shadow timeline (shadow brief §3, §8): maths, week boundaries, determinism, sport tokens,
// and the engine/shadow agreement (decision 1b: Camp's own plan never shadows a hard session it could avoid).
import { generatePlan, REASONS, say, type Intensity, type LiftingDays, type PlanInput, type Sport, type SportSession, type Weekday } from '../../src/engine';
import { SESSION_WORD } from '../../src/engine/copy';
import {
  computeShadows, liftingFromPlan, liftingFromPrior, MODERATE_AT, severityOf, SEVERE_AT, shadowAt, SHADOW_REASON_CODES,
  type ShadowSource,
} from '../../src/engine/shadow';
import { BOXER_SPORT, MMA_SPORT, profile, sport, WEEK_START, WRESTLER_SPORT } from './fixtures';

const MIN = 1 / 60;
const lift = (date: string, heavyLegs = true, timeOfDay?: 'am' | 'pm'): ShadowSource =>
  ({ id: `L-${date}`, date, heavy: heavyLegs ? ['legs'] : [], ...(timeOfDay ? { timeOfDay } : {}) });
const one = (intensity: Intensity, weekday: Weekday, timeOfDay: 'am' | 'pm'): SportSession[] => [{ id: 's0', weekday, intensity, timeOfDay }];
const run = (liftingSessions: ShadowSource[], sportSessions: SportSession[], fromDate = WEEK_START, days = 7) =>
  computeShadows({ liftingSessions, sportSessions, sport: 'boxing', fromDate, days });

describe('shadow shape (§3.2)', () => {
  it('is full for the first 24 hours, boundaries included', () => {
    expect(shadowAt(0)).toBe(1);
    expect(shadowAt(23 + 59 * MIN)).toBe(1);
    expect(shadowAt(24)).toBe(1);
  });

  it('decays linearly from 1 to 0 across hours 24–48', () => {
    expect(shadowAt(30)).toBeCloseTo(0.75, 10);
    expect(shadowAt(36)).toBeCloseTo(0.5, 10);
    expect(shadowAt(42)).toBeCloseTo(0.25, 10);
    expect(shadowAt(47 + 59 * MIN)).toBeGreaterThan(0);
    expect(shadowAt(47 + 59 * MIN)).toBeCloseTo(MIN / 24, 10);
  });

  it('is gone at 48 hours and after', () => {
    expect(shadowAt(48)).toBe(0);
    expect(shadowAt(48 + MIN)).toBe(0);
  });

  it('never falls on anything before the lift', () => {
    expect(shadowAt(-MIN)).toBe(0);
    expect(shadowAt(-11)).toBe(0);
  });
});

describe('severity thresholds (§3.3), both sides', () => {
  it('severe at and above 0.6', () => {
    expect(SEVERE_AT).toBe(0.6);
    expect(severityOf(0.6)).toBe('severe');
    expect(severityOf(1)).toBe('severe');
    expect(severityOf(0.5999)).toBe('moderate');
  });

  it('moderate from 0.2 up to 0.6, none below 0.2', () => {
    expect(MODERATE_AT).toBe(0.2);
    expect(severityOf(0.2)).toBe('moderate');
    expect(severityOf(0.1999)).toBe('none');
    expect(severityOf(0)).toBe('none');
  });
});

describe('what the shadow lands on (§3.3)', () => {
  // Heavy legs Monday (no time → 18:00). Tuesday am (07:00) = 13h later, full shadow.
  const mondayLift = [lift('2026-11-09')];

  it('weighs each intensity: hard 1, moderate 0.5, varies 0.5, technical 0', () => {
    const impact = (i: Intensity) => run(mondayLift, one(i, 1, 'am')).conflicts[0]?.impact ?? 0;
    expect(impact('hard')).toBe(1);
    expect(impact('moderate')).toBe(0.5);
    expect(impact('varies')).toBe(0.5);
    expect(impact('technical')).toBe(0);
  });

  it('technical sessions never produce a conflict', () => {
    expect(run(mondayLift, one('technical', 1, 'am')).conflicts).toEqual([]);
  });

  it('pm lift Wednesday → am hard Thursday: 13 hours, full shadow, severe', () => {
    const a = run([lift('2026-11-11', true, 'pm')], one('hard', 3, 'am'));
    expect(a.conflicts).toHaveLength(1);
    expect(a.conflicts[0]).toMatchObject({ impact: 1, severity: 'severe', hoursAfter: 13 });
    expect(a.conflicts[0].reason).toEqual({ code: 'shadow_severe', params: { hours: 13, session: 'sparring', what: 'heavy legs' } });
  });

  it('am lift Wednesday → pm hard Thursday: 35 hours, impact 0.54, moderate', () => {
    const a = run([lift('2026-11-11', true, 'am')], one('hard', 3, 'pm'));
    expect(a.conflicts[0].hoursAfter).toBe(35);
    expect(a.conflicts[0].impact).toBeCloseTo(13 / 24, 10);
    expect(a.conflicts[0].severity).toBe('moderate');
    expect(a.conflicts[0].reason).toEqual({ code: 'shadow_moderate', params: { session: 'sparring', what: 'heavy legs' } });
  });

  it('a lift with no time is measured from 18:00', () => {
    const a = run([lift('2026-11-11')], one('hard', 3, 'pm'));
    expect(a.conflicts[0].hoursAfter).toBe(24);
    expect(a.spans[0]).toEqual({ sourceSessionId: 'L-2026-11-11', startsAt: '2026-11-11T18:00', endsAt: '2026-11-13T18:00' });
  });

  it('heavy legs Monday 18:00 → hard Wednesday am is 37 hours: still moderate', () => {
    const a = run(mondayLift, one('hard', 2, 'am'));
    expect(a.conflicts[0]).toMatchObject({ hoursAfter: 37, severity: 'moderate' });
  });

  it('heavy legs Monday 18:00 → hard Wednesday pm is exactly 48 hours: clear', () => {
    expect(run(mondayLift, one('hard', 2, 'pm')).conflicts).toEqual([]);
  });

  it('training earlier the same day as the lift is not shadowed', () => {
    expect(run(mondayLift, one('hard', 0, 'am')).conflicts).toEqual([]);
  });

  it('only heavy-leg lifting casts a shadow', () => {
    const a = run([lift('2026-11-09', false)], one('hard', 1, 'am'));
    expect(a.spans).toEqual([]);
    expect(a.conflicts).toEqual([]);
  });

  it('two shadows on one session: the stronger one is reported, once', () => {
    const a = run([lift('2026-11-09', true, 'am'), lift('2026-11-10', true, 'am')], one('hard', 2, 'am'));
    expect(a.conflicts).toHaveLength(1);
    expect(a.conflicts[0].sourceSessionId).toBe('L-2026-11-10');
    expect(a.conflicts[0].impact).toBe(1);
  });
});

describe('headline count (§3.4)', () => {
  it('counts hard sessions only — varies is warned about but never counted', () => {
    // Sunday heavy legs → hard Monday am (severe), varies Monday pm (24h: moderate warning; medium sessions are
    // only warned within 24h — spec 2026-11-16 §3.3).
    const a = run([lift('2026-11-08')], sport([[0, 'hard', 'am'], [0, 'varies', 'pm'], [3, 'hard']]));
    expect(a.hardSessionsTotal).toBe(2);
    expect(a.hardSessionsShadowed).toBe(1);
    expect(a.conflicts.map((c) => [c.date, c.intensity, c.severity])).toEqual([
      ['2026-11-09', 'hard', 'severe'],
      ['2026-11-09', 'varies', 'moderate'],
    ]);
  });

  it('only sport sessions inside the range count', () => {
    const a = run([], sport([[0, 'hard'], [3, 'hard']]), WEEK_START, 14);
    expect(a.hardSessionsTotal).toBe(4);
    expect(run([], sport([[0, 'hard'], [3, 'hard']]), '2026-11-11', 3).hardSessionsTotal).toBe(1);
  });

  it('a clean week reports zero, never an invented conflict', () => {
    // Hard Tue + Thu evenings; legs Friday and Sunday (Sunday 18:00 → Tuesday 18:00 is exactly 48h).
    const a = run([lift('2026-11-13'), lift('2026-11-15')], sport([[1, 'hard'], [3, 'hard'], [0, 'technical']]), WEEK_START, 14);
    expect(a.hardSessionsShadowed).toBe(0);
    expect(a.conflicts).toEqual([]);
  });
});

describe('same-day order unknown (decision 1a)', () => {
  // The prior-schedule grid and Camp's plan carry no lift time: on a day with evening training we can't tell
  // whether they lift before (shadowed) or after (fine). Warn, but never count it in the headline.
  it('untimed lift + hard evening training the same day: warned, not counted', () => {
    const a = run(liftingFromPrior([{ day: 2, type: 'legs', heavy: true }], WEEK_START, 7), sport([[2, 'hard', 'pm'], [4, 'hard', 'pm']]));
    expect(a.hardSessionsTotal).toBe(2);
    expect(a.hardSessionsShadowed).toBe(0);
    expect(a.conflicts).toHaveLength(1);
    expect(a.conflicts[0]).toMatchObject({ date: '2026-11-11', orderUnknown: true, reason: { code: 'shadow_same_day', params: { session: 'sparring', what: 'heavy legs' } } });
  });

  it('a timed morning lift before evening training the same day still counts', () => {
    const a = run([lift('2026-11-11', true, 'am')], one('hard', 2, 'pm'));
    expect(a.hardSessionsShadowed).toBe(1);
    expect(a.conflicts[0]).toMatchObject({ hoursAfter: 11, severity: 'severe', orderUnknown: false });
  });

  it('an unknown-order lift never hides a real shadow from the day before', () => {
    const a = run([lift('2026-11-10'), lift('2026-11-11')], one('hard', 2, 'pm'));
    expect(a.hardSessionsShadowed).toBe(1);
    expect(a.conflicts[0]).toMatchObject({ sourceSessionId: 'L-2026-11-10', hoursAfter: 24, orderUnknown: false });
  });
});

describe('week boundaries', () => {
  it('a Sunday heavy-leg session shadows Monday and Tuesday of the following week', () => {
    const a = run([lift('2026-11-15')], sport([[0, 'hard', 'am'], [1, 'hard', 'am'], [1, 'moderate', 'pm']]), '2026-11-16', 7);
    expect(a.conflicts.map((c) => [c.date, c.hoursAfter, c.severity])).toEqual([
      ['2026-11-16', 13, 'severe'],
      ['2026-11-17', 37, 'moderate'],
    ]);
    expect(a.hardSessionsShadowed).toBe(2);
  });

  it('the prior schedule wraps: their Sunday leg day shadows their Monday', () => {
    const prior = liftingFromPrior([{ day: 6, type: 'legs', heavy: true }], '2026-11-16', 7);
    expect(prior.map((p) => p.date)).toEqual(['2026-11-15', '2026-11-22']);
    expect(run(prior, one('hard', 0, 'am'), '2026-11-16', 7).hardSessionsShadowed).toBe(1);
  });
});

describe('adapters', () => {
  it('liftingFromPrior makes one dated source per marked weekday, keeping the heavy flag', () => {
    const out = liftingFromPrior([{ day: 0, type: 'full', heavy: false }, { day: 2, type: 'legs', heavy: true }], WEEK_START, 7);
    expect(out).toEqual([
      { id: 'prior-2026-11-09', date: '2026-11-09', heavy: [] },
      { id: 'prior-2026-11-11', date: '2026-11-11', heavy: ['legs'] },
    ]);
  });

  it('liftingFromPlan marks heavy legs from the exercises, not the session kind', () => {
    const plan = generatePlan(planInput(BOXER_SPORT, 3));
    const out = liftingFromPlan(plan);
    expect(out.map((o) => o.id)).toEqual(plan.map((p) => p.id));
    expect(out.some((o) => o.heavy.includes('legs'))).toBe(true);
  });
});

describe('determinism', () => {
  it('same inputs → identical analysis', () => {
    const input = {
      liftingSessions: [lift('2026-11-08'), lift('2026-11-10', true, 'am'), lift('2026-11-12', false)],
      sportSessions: MMA_SPORT, sport: 'mma' as Sport, fromDate: WEEK_START, days: 14,
    };
    const a = computeShadows(input);
    expect(computeShadows(input)).toEqual(a);
    expect(a).toMatchSnapshot();
  });
});

describe('sport tokens (rule 6)', () => {
  const SPORTS: Sport[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];
  const SPORT_WORDS = /sparring|fighter|\bring\b|boxing|\bmma\b|bjj|jiu|muay|thai|wrestl|kickbox|rolling/i;

  it('every shadow reason renders for every sport with no missing token', () => {
    for (const sp of SPORTS) {
      for (const code of SHADOW_REASON_CODES) {
        const text = REASONS[code]({ hours: 13, session: SESSION_WORD[sp], day: 'Thursday', what: 'heavy pressing' });
        expect(text).toContain(SESSION_WORD[sp]);
        expect(REASONS[code]({}).length).toBeLessThan(text.length); // every template actually uses its token
        expect(text).not.toMatch(/ {2}|undefined|\s[.,]|^\s|\s$/);
        expect(text).not.toMatch(/\bAI\b|diagnos|treat|cure|injury|measur|fatigue level/i);
      }
    }
  });

  it('no shadow copy hard-codes a sport word', () => {
    for (const code of SHADOW_REASON_CODES) expect(REASONS[code]({ hours: 13, session: '<S>', day: 'Thursday', what: '<W>' })).not.toMatch(SPORT_WORDS);
  });

  it('conflicts carry the athlete’s own session word', () => {
    const a = computeShadows({ liftingSessions: [lift('2026-11-09')], sportSessions: one('hard', 1, 'am'), sport: 'bjj', fromDate: WEEK_START, days: 7 });
    expect(a.conflicts[0].reason.params).toMatchObject({ session: 'rolling' });
  });
});

// ---------- Engine ↔ shadow agreement (decision 1b) ----------

function planInput(recurringSchedule: SportSession[], liftingDaysPerWeek: LiftingDays): PlanInput {
  return {
    profile: profile({ liftingDaysPerWeek }), recurringSchedule, weekOverrides: [], logs: [], sessions: [], checkIns: [],
    fromDate: WEEK_START, horizonDays: 13, planStartDate: WEEK_START,
  };
}

/** Hard sessions of Camp's own plan that its heavy legs shadow. */
function campShadowed(schedule: SportSession[], days: LiftingDays): number {
  const plan = generatePlan(planInput(schedule, days));
  return computeShadows({ liftingSessions: liftingFromPlan(plan), sportSessions: schedule, sport: 'boxing', fromDate: WEEK_START, days: 14 }).hardSessionsShadowed;
}

/** Small deterministic PRNG so the sweep is reproducible. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

describe('Camp never shadows a hard session (engine rule matches the shadow)', () => {
  it('no heavy legs the evening two days before a hard morning session', () => {
    const plan = generatePlan(planInput(one('hard', 2, 'am'), 2));
    const mondayHeavy = liftingFromPlan(plan).find((l) => l.date === WEEK_START)?.heavy.includes('legs') ?? false;
    expect(mondayHeavy).toBe(false);
    expect(campShadowed(one('hard', 2, 'am'), 2)).toBe(0);
  });

  it.each([
    ['boxer', BOXER_SPORT], ['wrestler', WRESTLER_SPORT], ['mma', MMA_SPORT],
  ])('%s fixture, 2–6 lifting days', (_name, schedule) => {
    for (const d of [2, 3, 4, 5, 6] as LiftingDays[]) expect(campShadowed(schedule, d)).toBe(0);
  });

  it('holds across a sweep of random schedules with am and pm sessions', () => {
    const r = rng(42);
    const I: Intensity[] = ['technical', 'moderate', 'hard', 'varies'];
    for (let n = 0; n < 60; n++) {
      const spec: Array<[Weekday, Intensity, 'am' | 'pm']> = [];
      for (let d = 0; d < 7; d++) if (r() < 0.6) spec.push([d as Weekday, I[Math.floor(r() * 4)], r() < 0.5 ? 'am' : 'pm']);
      const days = (2 + Math.floor(r() * 3)) as LiftingDays;
      expect({ spec, days, shadowed: campShadowed(sport(spec), days) }).toEqual({ spec, days, shadowed: 0 });
    }
  });
});

describe('shadows by fatigue group (spec 2026-11-16 §3.6)', () => {
  const press = (date: string): ShadowSource => ({ id: `P-${date}`, date, heavy: ['press'] });
  const at = (sp: Sport, src: ShadowSource[], sched: SportSession[]) =>
    computeShadows({ liftingSessions: src, sportSessions: sched, sport: sp, fromDate: WEEK_START, days: 7 });

  it('heavy pressing shadows a boxer’s sparring but not a grappler’s rolling', () => {
    expect(at('boxing', [press('2026-11-11')], one('hard', 3, 'am')).hardSessionsShadowed).toBe(1);
    expect(at('bjj', [press('2026-11-11')], one('hard', 3, 'am')).conflicts).toEqual([]);
  });

  it('a conflict names the groups the sport needs, and the copy says them', () => {
    const c = at('mma', [{ id: 'x', date: '2026-11-11', heavy: ['grip', 'legs', 'press'] }], one('hard', 3, 'am')).conflicts[0];
    expect(c.groups).toEqual(['grip', 'legs', 'press']);
    expect(say(c.reason)).toBe('Heavy legs, pressing and grip work 13 hours before sparring — you’ll arrive flat.');
  });

  it('medium sessions warn only within 24 hours (they block the same day and the day before)', () => {
    expect(at('boxing', [press('2026-11-09')], one('moderate', 1, 'am')).conflicts).toHaveLength(1); // 13h
    expect(at('boxing', [press('2026-11-09')], one('moderate', 1, 'pm')).conflicts).toHaveLength(1); // 24h
    expect(at('boxing', [press('2026-11-09')], one('moderate', 2, 'am')).conflicts).toEqual([]); // 37h
    expect(at('boxing', [press('2026-11-09')], one('varies', 2, 'am')).conflicts).toEqual([]);
  });

  it('hard sessions keep the 48h model', () => {
    expect(at('boxing', [press('2026-11-09')], one('hard', 2, 'am')).conflicts[0].severity).toBe('moderate'); // 37h
  });
});
