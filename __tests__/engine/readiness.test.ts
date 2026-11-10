import { reason } from '../../src/engine/reasons';
import {
  adjustToday, generateWeek, getExercise, readinessLevel, readinessScore,
  type CheckIn, type PlannedSession,
} from '../../src/engine';
import { MSG } from '../../src/engine/copy';
import { avoidRegion } from '../../src/engine/readiness';
import { buildSession } from '../../src/engine/sessions';
import { isHighImpactJump } from '../../src/engine/safety';
import { BOXER, BOXER_SPORT, profile, WEEK_START } from './fixtures';

const check = (over: Partial<CheckIn> = {}): CheckIn => ({
  id: 'c', date: WEEK_START, hardSportLast24h: false, soreness: 2, energy: 3, pain: null, ...over,
});
const ctx = { profile: BOXER, weekIndex: 4 };
const week = generateWeek({ profile: BOXER, sportSessions: BOXER_SPORT, logs: [], weekStart: WEEK_START });
const strength = week.find((s) => s.kind === 'full_body') as PlannedSession;
// A session with high-impact jumps: full body C from a 3-day week (power first).
const dayC = generateWeek({ profile: { ...BOXER, liftingDaysPerWeek: 3 }, sportSessions: [], logs: [], weekStart: WEEK_START })
  .find((s) => s.variant === 'C') as PlannedSession;
// Pin a high-impact jump first so the test doesn't depend on weekly rotation.
const power: PlannedSession = { ...dayC, exercises: [{ exerciseId: 'box_jump', sets: 3, reps: '3', targetRir: 3, restSec: 90 }, ...dayC.exercises.slice(1)] };

describe('readiness score', () => {
  it.each<[Partial<CheckIn>, number]>([
    [{}, 0], [{ hardSportLast24h: true }, -2], [{ soreness: 4 }, -1], [{ soreness: 5 }, -2],
    [{ energy: 1 }, -2], [{ energy: 2 }, -1], [{ energy: 5 }, 1],
    [{ hardSportLast24h: true, soreness: 5, energy: 1 }, -6],
  ])('%o → %i', (over, score) => {
    expect(readinessScore(check(over))).toBe(score);
  });

  it('bands: green ≥ −1, amber −2..−3, red ≤ −4', () => {
    expect([1, 0, -1].map(readinessLevel)).toEqual(['green', 'green', 'green']);
    expect([-2, -3].map(readinessLevel)).toEqual(['amber', 'amber']);
    expect([-4, -6].map(readinessLevel)).toEqual(['red', 'red']);
  });
});

describe('adjustToday', () => {
  it('green → unchanged', () => {
    expect(adjustToday(strength, check({ soreness: 4 }), ctx)).toEqual(strength);
  });

  it('amber → −1 set (min 1), +1 RIR, low_readiness', () => {
    const out = adjustToday(strength, check({ hardSportLast24h: true }), ctx);
    expect(out.adjustedBy).toContain('low_readiness');
    expect(out.notes).toContain(MSG.amber);
    out.exercises.forEach((e, i) => {
      expect(e.sets).toBe(Math.max(1, strength.exercises[i].sets - 1));
      expect(e.targetRir).toBe(strength.exercises[i].targetRir + 1);
    });
  });

  it('amber swaps high-impact jumps for low-impact options', () => {
    expect(power.exercises.some((e) => isHighImpactJump(getExercise(e.exerciseId)))).toBe(true);
    const out = adjustToday(power, check({ energy: 1 }), ctx);
    expect(out.exercises.some((e) => isHighImpactJump(getExercise(e.exerciseId)))).toBe(false);
  });

  it('red → recovery session, very_low_readiness', () => {
    const out = adjustToday(strength, check({ hardSportLast24h: true, soreness: 5 }), ctx);
    expect(out.kind).toBe('recovery');
    expect(out.id).toBe(strength.id);
    expect(out.adjustedBy).toContain('very_low_readiness');
    expect(out.why).toBe(MSG.red);
    out.exercises.forEach((e) => expect(e.targetRir).toBeGreaterThanOrEqual(4));
  });

  it('red + "do the original anyway" keeps the original (safety still applied)', () => {
    const out = adjustToday(strength, check({ hardSportLast24h: true, soreness: 5 }), { ...ctx, forceOriginal: true });
    expect(out.kind).toBe('full_body');
    expect(out.exercises).toEqual(strength.exercises);
  });

  it('sharp knee pain → mobility-only recovery + stop message, nothing loads the knee', () => {
    const out = adjustToday(strength, check({ pain: { region: 'knee', severity: 'sharp' } }), ctx);
    expect(out.kind).toBe('recovery');
    expect(out.why).toBe('Sharp pain is a reason to stop and get it checked. Today is mobility only.');
    expect(out.adjustedBy).toContain('sharp_pain');
    expect(out.exercises.length).toBeGreaterThan(0);
    out.exercises.forEach((e) => {
      const ex = getExercise(e.exerciseId);
      expect(ex.regions).not.toContain('knee');
      expect(ex.pattern).toBe('mobility');
    });
  });

  it('mild shoulder pain → no exercise loads the shoulder, session not empty', () => {
    for (const s of [strength, power]) {
      const out = adjustToday(s, check({ pain: { region: 'shoulder', severity: 'mild' } }), ctx);
      expect(out.adjustedBy).toContain('pain');
      expect(out.notes.join(' ')).toMatch(/Easy on the shoulder/);
      expect(out.exercises.length).toBeGreaterThan(0);
      out.exercises.forEach((e) => expect(getExercise(e.exerciseId).regions).not.toContain('shoulder'));
    }
  });

  it('mild pain combined with red still avoids the region', () => {
    const out = adjustToday(strength, check({ energy: 1, soreness: 5, pain: { region: 'hip', severity: 'mild' } }), ctx);
    expect(out.kind).toBe('recovery');
    out.exercises.forEach((e) => expect(getExercise(e.exerciseId).regions).not.toContain('hip'));
  });

  it('mild pain in a region nothing loads → unchanged', () => {
    const out = adjustToday(strength, check({ pain: { region: 'other', severity: 'mild' } }), ctx);
    expect(out).toEqual(strength);
  });

  it('falls back to recovery if every exercise would be removed', () => {
    const p = profile({ equipment: ['bodyweight'], sessionMinutes: 30 });
    const s = buildSession({
      date: WEEK_START, kind: 'recovery', phase: 'general', profile: p, template: 'mobility_short',
      rotation: 0, mainRotation: 0, why: reason('rest_plain'),
    });
    // Only region-free mobility remains after swapping; force a case by avoiding a region via a fake session.
    const fake: PlannedSession = { ...s, exercises: [{ exerciseId: 'pogo_hops', sets: 3, reps: '10', targetRir: 3, restSec: 60 }] };
    const out = avoidRegion(fake, 'ankle', { profile: { ...p, equipment: [] }, weekIndex: 0 });
    expect(out.exercises.length).toBeGreaterThan(0);
    out.exercises.forEach((e) => expect(getExercise(e.exerciseId).regions).not.toContain('ankle'));
  });
});
