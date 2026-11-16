// B1: "Hard {session} later today or tomorrow?" → heavy legs swapped out. Readiness score untouched; sharp pain still wins.
import { adjustToday, generateWeek, getExercise, readinessLevel, readinessScore, type CheckIn, type PlannedSession } from '../../src/engine';
import { castsHeavy } from '../../src/engine/groups';
import { BOXER, WEEK_START } from './fixtures';

const check = (over: Partial<CheckIn> = {}): CheckIn => ({
  id: 'c', date: WEEK_START, hardSportLast24h: false, soreness: 2, energy: 3, pain: null, ...over,
});
const ctx = { profile: BOXER, weekIndex: 4 };
// Heavy legs AS PRESCRIBED (fatigue groups §5a.1): a lightened squat no longer counts.
const heavyLegs = (s: PlannedSession) => s.exercises.filter((e) => castsHeavy(e) && getExercise(e.exerciseId).lowerBodyHeavy);
// A session that really has heavy leg work (4-day upper/lower → a lower day).
const legDay = generateWeek({ profile: { ...BOXER, liftingDaysPerWeek: 4, split: 'upper_lower' }, sportSessions: [], logs: [], weekStart: WEEK_START })
  .find((s) => heavyLegs(s).length > 0) as PlannedSession;

describe('hard training later today (B1)', () => {
  it('fixture has heavy legs to protect', () => expect(heavyLegs(legDay).length).toBeGreaterThan(0));

  it('does not change the readiness score', () => {
    expect(readinessScore(check({ hardSoon: true }))).toBe(readinessScore(check()));
  });

  it('green + hard later today → heavy legs swapped, reason given', () => {
    const c = check({ hardSoon: true });
    expect(readinessLevel(readinessScore(c))).toBe('green');
    const out = adjustToday(legDay, c, ctx);
    expect(heavyLegs(out)).toHaveLength(0);
    expect(out.exercises.length).toBe(legDay.exercises.length); // substituted, not just deleted
    expect(out.reasons.map((r) => r.code)).toContain('hard_training_soon');
  });

  it('amber + hard later today → still no heavy legs', () => {
    const c = check({ hardSoon: true, soreness: 4, energy: 2 });
    expect(readinessLevel(readinessScore(c))).toBe('amber');
    const out = adjustToday(legDay, c, ctx);
    expect(heavyLegs(out)).toHaveLength(0);
  });

  it('sharp pain + hard later today → sharp pain wins (recovery / mobility only)', () => {
    const out = adjustToday(legDay, check({ hardSoon: true, pain: { region: 'knee', severity: 'sharp' } }), ctx);
    expect(out.kind).toBe('recovery');
    expect(out.reasons.map((r) => r.code)).toContain('sharp_pain');
    expect(heavyLegs(out)).toHaveLength(0);
  });
});
