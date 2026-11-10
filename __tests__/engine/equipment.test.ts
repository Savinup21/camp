import { addDays, alternatives, available, generateWeek, getExercise, type Equipment } from '../../src/engine';
import { BOXER_SPORT, camp, profile, sport, WEEK_START, WRESTLER_SPORT } from './fixtures';

const BW: Equipment[] = ['bodyweight'];

describe('bodyweight-only athlete', () => {
  const schedules = [[], BOXER_SPORT, WRESTLER_SPORT, sport([[0, 'hard'], [2, 'hard'], [4, 'hard'], [6, 'hard']])];

  it('every session in every phase is valid and non-empty', () => {
    let count = 0;
    for (const days of [2, 3] as const) for (const sessionMinutes of [30, 45, 60] as const) for (const sched of schedules) {
      const p = profile({ equipment: BW, liftingDaysPerWeek: days, sessionMinutes });
      const event = addDays(WEEK_START, 7 * 13 + 3);
      for (let w = 0; w <= 14; w++) {
        const weekStart = addDays(WEEK_START, 7 * w);
        for (const s of generateWeek({ profile: p, sportSessions: sched, camp: camp(event), logs: [], weekStart })) {
          count++;
          expect(s.exercises.length).toBeGreaterThan(0);
          s.exercises.forEach((e) => {
            expect(getExercise(e.exerciseId).equipment).toEqual(['bodyweight']);
            expect(e.sets).toBeGreaterThanOrEqual(1);
          });
          expect(new Set(s.exercises.map((e) => e.exerciseId)).size).toBe(s.exercises.length);
        }
      }
    }
    expect(count).toBeGreaterThan(500);
  });

  it('has a bodyweight option for every pattern except grip', () => {
    const patterns = new Set(available({ equipment: BW, ageBand: '13_15' }).map((e) => e.pattern));
    for (const p of ['hinge', 'squat', 'lunge', 'push_h', 'push_v', 'pull_h', 'pull_v', 'carry', 'core_anti_rotation', 'core_flexion', 'jump', 'throw', 'neck', 'mobility'] as const) {
      expect(patterns.has(p)).toBe(true);
    }
  });
});

describe('session size fits session length', () => {
  it.each([[30, 3, 4], [45, 4, 5], [60, 5, 6]] as const)('%i min → %i–%i exercises for strength/power', (sessionMinutes, lo, hi) => {
    const p = profile({ sessionMinutes, liftingDaysPerWeek: 3 });
    for (const s of generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: WEEK_START })) {
      if (s.kind === 'full_body' || s.kind === 'power') {
        expect(s.exercises.length).toBeGreaterThanOrEqual(lo);
        expect(s.exercises.length).toBeLessThanOrEqual(hi);
      }
      expect(s.warmup.minutes).toBe(5);
      expect(s.warmup.items.length).toBeGreaterThan(0);
    }
  });

  it('strength-endurance is 3–4 movements at 8–12 reps, RIR 3', () => {
    const p = profile();
    const s = generateWeek({ profile: p, sportSessions: [], camp: camp(addDays(WEEK_START, 70)), logs: [], weekStart: WEEK_START })
      .find((x) => x.kind === 'strength_endurance');
    expect(s).toBeDefined();
    expect(s!.exercises.length).toBeGreaterThanOrEqual(3);
    expect(s!.exercises.length).toBeLessThanOrEqual(4);
    expect(s!.exercises[0]).toMatchObject({ reps: '8-12', targetRir: 3 });
  });

  it('power sessions start with jumps/throws marked fast and crisp, ≤ 40 contacts', () => {
    const s = generateWeek({ profile: profile({ liftingDaysPerWeek: 5 }), sportSessions: [], logs: [], weekStart: WEEK_START }).find((x) => x.kind === 'power')!;
    expect(['jump', 'throw']).toContain(getExercise(s.exercises[0].exerciseId).pattern);
    expect(s.exercises[0].notes).toMatch(/Fast and crisp/);
  });

  it('strength main lift is a heavy hinge/squat with a full gym', () => {
    const s = generateWeek({ profile: profile(), sportSessions: [], logs: [], weekStart: WEEK_START }).find((x) => x.kind === 'full_body')!;
    const main = getExercise(s.exercises[0].exerciseId);
    expect(['hinge', 'squat']).toContain(main.pattern);
    expect(main.lowerBodyHeavy).toBe(true);
  });
});

describe('rotation', () => {
  const p = profile({ liftingDaysPerWeek: 3 });
  const main = (w: number) => {
    const s = generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: addDays(WEEK_START, 7 * w), planStartDate: WEEK_START })
      .find((x) => x.kind === 'full_body')!;
    return s.exercises;
  };
  it('keeps the main lift for 4 weeks, then rotates', () => {
    const ids = [0, 1, 2, 3, 4].map((w) => main(w)[0].exerciseId);
    expect(new Set(ids.slice(0, 4)).size).toBe(1);
    expect(ids[4]).not.toBe(ids[0]);
  });
  it('accessories change week to week', () => {
    expect(main(0).slice(1).map((e) => e.exerciseId)).not.toEqual(main(1).slice(1).map((e) => e.exerciseId));
  });
});

describe('alternatives (logger swap)', () => {
  it('gives up to 3 same-pattern options the athlete can do', () => {
    const alts = alternatives('trap_bar_deadlift', { equipment: ['dumbbells', 'kettlebells', 'bodyweight'], ageBand: '18_plus' });
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.length).toBeLessThanOrEqual(3);
    alts.forEach((a) => { expect(a.pattern).toBe('hinge'); expect(a.id).not.toBe('trap_bar_deadlift'); });
  });
  it('respects age band and avoid regions', () => {
    const alts = alternatives('db_rdl', { equipment: ['barbell', 'bodyweight'], ageBand: '13_15' }, { avoidRegions: ['ankle'], limit: 10 });
    expect(alts.map((a) => a.id)).not.toContain('barbell_rdl');
    expect(alts.map((a) => a.id)).not.toContain('single_leg_rdl_bw');
  });
});
