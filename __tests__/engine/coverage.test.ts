// Branch coverage for the safety-critical modules (§7: 100% on safety.ts, readiness.ts, camp.ts).
import {
  addDays, applyOverrides, campStatus, campTimeline, generateWeek, getExercise, phaseForDaysOut, REASONS, recoveryStart,
  type PlannedSession,
} from '../../src/engine';
import { annotate } from '../../src/engine/annotate';
import { skipsMaxStrength } from '../../src/engine/camp';
import { reason } from '../../src/engine/reasons';
import { applyWeeklySafety, capJumps, hasHeavyLegs, replaceWhere, swapIn } from '../../src/engine/safety';
import { camp, profile, WEEK_START } from './fixtures';

const session = (exercises: PlannedSession['exercises'], over: Partial<PlannedSession> = {}): PlannedSession => ({
  id: 's', date: WEEK_START, kind: 'full_body', phase: 'general', exercises, why: '', notes: [],
  reasons: [reason('rest_plain')], warmup: { minutes: 5, items: [] }, minutes: 45, ...over,
});
const pe = (exerciseId: string, over: Partial<PlannedSession['exercises'][number]> = {}) => ({
  exerciseId, sets: 4, reps: '4-6', targetRir: 2, restSec: 120, ...over,
});

describe('camp.ts branches', () => {
  it('defaults and edge cases', () => {
    expect(skipsMaxStrength()).toBe(false);
    expect(phaseForDaysOut(30)).toBe('max_strength');
    const c = camp(addDays(WEEK_START, 30));
    expect(campStatus(c, WEEK_START).phase).toBe('max_strength');
    expect(campStatus({ ...c, active: false }, WEEK_START).phase).toBe('general');
    // endedAt after the event is ignored → recovery starts the day after the event
    expect(recoveryStart({ ...c, endedAt: addDays(c.eventDate, 3) })).toBe(addDays(c.eventDate, 1));
    // an ended (inactive) camp still drives its recovery week
    expect(campStatus({ ...c, active: false, endedAt: WEEK_START }, addDays(WEEK_START, 2)).phase).toBe('recovery');
    expect(campTimeline(c, {}, addDays(WEEK_START, 20))[0].start).toBe(addDays(WEEK_START, 20));
  });
});

describe('safety.ts branches', () => {
  const old = getExercise('db_bench');
  it('swapIn: keep the slot\'s rx (logger) vs adapt (engine)', () => {
    expect(swapIn(pe('db_bench'), getExercise('push_up'), old, true)).toMatchObject({ exerciseId: 'push_up', sets: 4, reps: '4-6', targetRir: 2 });
    expect(swapIn(pe('db_bench'), getExercise('crocodile_breathing'), old)).toMatchObject({ sets: 2, reps: '60s', targetRir: 4 });
    expect(swapIn(pe('db_bench'), getExercise('push_up'), old)).toMatchObject({ reps: '8-12', targetRir: 2 });
    expect(swapIn(pe('db_bench'), getExercise('landmine_press'), old)).toMatchObject({ reps: '4-6' });
    expect(swapIn(pe('db_bench'), getExercise('kb_swing'), old).notes).toBe('Swapped in for Dumbbell bench press.');
  });

  it('replaceWhere drops an exercise when even the substitute fails the check', () => {
    const out = replaceWhere(session([pe('db_bench')]), profile(), () => true, {});
    expect(out.exercises).toEqual([]);
  });

  it('capJumps skips non-jump exercises while trimming', () => {
    const s = session([pe('box_jump', { sets: 10, reps: '10' }), pe('db_bench')]);
    const out = capJumps(s, 40);
    expect(out.exercises[1]).toEqual(s.exercises[1]);
    expect(out.exercises[0].sets * 10).toBeLessThanOrEqual(40);
  });

  it('weekly cap sorts by date (stable for equal dates) and counts already-logged heavy days', () => {
    const p = profile();
    const heavy = (date: string) => session([pe('trap_bar_deadlift')], { id: date, date });
    const week = [heavy(addDays(WEEK_START, 2)), heavy(WEEK_START), heavy(WEEK_START)];
    const out = applyWeeklySafety(week, () => ({ profile: p, weekIndex: 5 }));
    expect(out.map((s) => s.date)).toEqual([WEEK_START, WEEK_START, addDays(WEEK_START, 2)]);
    expect(out.filter(hasHeavyLegs)).toHaveLength(2);
    const withLogged = applyWeeklySafety([heavy(WEEK_START)], () => ({ profile: p, weekIndex: 5 }), 2);
    expect(withLogged.filter(hasHeavyLegs)).toHaveLength(0);
  });
});

describe('readiness.ts: pain that leaves nothing to do → recovery', () => {
  it('falls back to a recovery session when no substitute exists', () => {
    jest.isolateModules(() => {
      jest.doMock('../../src/engine/select', () => ({
        ...jest.requireActual('../../src/engine/select'),
        findSubstitute: () => undefined,
      }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { avoidRegion } = require('../../src/engine/readiness') as typeof import('../../src/engine/readiness');
      const out = avoidRegion(session([pe('db_bench')]), 'shoulder', { profile: profile(), weekIndex: 3 });
      expect(out.kind).toBe('recovery');
      expect(out.adjustedBy).toContain('pain');
      expect(out.why).toBe('Easy on the shoulder — swapped out anything that loads it.');
    });
  });
});

describe('readiness.ts remaining branches', () => {
  it('hardRecently / trainingAdjustment for every legacy combination', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const r = require('../../src/engine/readiness') as typeof import('../../src/engine/readiness');
    const base = { hardSportLast24h: false };
    expect(r.hardRecently({ ...base, training: 'after', trainingIntensity: 'moderate' })).toBe(false);
    expect(r.hardRecently({ ...base, training: 'before' })).toBe(false);
    expect(r.hardRecently({ ...base, training: 'after', trainingIntensity: 'hard' })).toBe(true);
    expect(r.trainingAdjustment({ training: 'after', trainingIntensity: 'moderate' })).toBeNull();
    expect(r.trainingAdjustment({ training: 'none' })).toBeNull();
    expect(r.trainingAdjustment({ training: 'after', trainingIntensity: 'hard' })).toBe('hard_sport_today');
    expect(r.trainingAdjustment({ training: 'before' })).toBe('lift_before_training');
    expect(r.trainingAdjustment({ hardSoon: true, training: 'before' })).toBe('hard_training_soon');
  });

  it('aroundTraining leaves a session with no heavy work the sport needs untouched', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const r = require('../../src/engine/readiness') as typeof import('../../src/engine/readiness');
    const s = session([pe('db_bench', { role: 'accessory' })]); // prescribed light → casts nothing
    const ci = { id: 'c', date: WEEK_START, hardSportLast24h: false, hardSoon: true, soreness: 2 as const, energy: 3 as const, pain: null };
    expect(r.aroundTraining(s, ci, { profile: profile(), weekIndex: 3 })).toBe(s);
  });

  it('amber keeps an eased jump when no low-impact option exists', () => {
    jest.isolateModules(() => {
      jest.doMock('../../src/engine/select', () => ({
        ...jest.requireActual('../../src/engine/select'),
        findSubstitute: () => undefined,
      }));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { applyAmber } = require('../../src/engine/readiness') as typeof import('../../src/engine/readiness');
      const out = applyAmber(session([pe('box_jump', { sets: 3, reps: '3', targetRir: 3 })]), { profile: profile(), weekIndex: 3 });
      expect(out.exercises[0]).toMatchObject({ exerciseId: 'box_jump', sets: 2, targetRir: 4 });
    });
  });

  it('amber notes when the only low-impact swap is on the Never list', () => {
    jest.isolateModules(() => {
      jest.doMock('../../src/engine/select', () => {
        const real = jest.requireActual('../../src/engine/select');
        return { ...real, findSubstitute: () => real.getExercise('mb_chest_pass') };
      });
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { applyAmber } = require('../../src/engine/readiness') as typeof import('../../src/engine/readiness');
      const out = applyAmber(session([pe('box_jump', { sets: 3, reps: '3', targetRir: 3 })]),
        { profile: { ...profile(), never: ['mb_chest_pass'] }, weekIndex: 3 });
      expect(out.exercises[0]!.exerciseId).toBe('mb_chest_pass');
      expect(out.reasons.map((x) => x.code)).toContain('never_safety_fallback');
    });
  });

  it('camp: negative days out is general before the recovery logic applies', () => {
    expect(phaseForDaysOut(-1)).toBe('general');
  });
});

describe('misc branches', () => {
  it('annotate compares reasons with and without params', () => {
    const s = session([], { reasons: [reason('rest_plain')] });
    expect(annotate(s, null, reason('rest_plain')).reasons).toHaveLength(1);
    expect(annotate(s, null, reason('rest_plain', { x: 1 })).reasons).toHaveLength(2);
    const p = session([], { reasons: [reason('pain_region', { region: 'knee' })] });
    expect(annotate(p, null, reason('pain_region')).reasons).toHaveLength(2);
  });

  it('annotate is idempotent and handles null note/adjustment', () => {
    const s = session([]);
    const once = annotate(s, 'pain', reason('pain_region', { region: 'knee' }));
    expect(annotate(once, 'pain', reason('pain_region', { region: 'knee' }))).toEqual(once);
    expect(annotate(s, null, null)).toEqual(annotate(s, null, null));
    expect(annotate(session([], { reasons: [] }), null, null).why).toBe('');
  });

  it('reason copy tolerates missing params', () => {
    expect(REASONS.heavy_rest_day({})).toMatch(/a day off training/);
  });

  it('applyOverrides fills defaults for a bare move / add', () => {
    const sched = [{ id: 'a', weekday: 1 as const, intensity: 'hard' as const, timeOfDay: 'pm' as const }];
    expect(applyOverrides(sched, [{ id: 'm', weekStart: WEEK_START, op: 'move', sportSessionId: 'a' }], WEEK_START)).toEqual(sched);
    expect(applyOverrides([], [{ id: 'n', weekStart: WEEK_START, op: 'add' }], WEEK_START))
      .toEqual([{ id: 'n', weekday: 0, intensity: 'varies', timeOfDay: 'pm' }]);
  });

  it('generateWeek passes features through', () => {
    const w = generateWeek({ profile: profile(), sportSessions: [], logs: [], weekStart: WEEK_START, features: { deloads: false } });
    expect(w.length).toBe(2);
  });
});
