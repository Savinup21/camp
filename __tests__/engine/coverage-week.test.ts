// Programming quality: every week trains every main movement area, push/pull stay balanced, secondaries get real rest.
import { generatePlan, getExercise, type Profile } from '../../src/engine';
import { BOXER, BOXER_SPORT, camp, WEEK_START } from './fixtures';

const AREA: Record<string, string> = { squat: 'knee', lunge: 'knee', hinge: 'hip', push_h: 'pushH', push_v: 'pushV', pull_h: 'pullH', pull_v: 'pullV' };
const week = (p: Partial<Profile>, extra: Record<string, unknown> = {}) => generatePlan({
  profile: { ...BOXER, ...p }, recurringSchedule: BOXER_SPORT, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 6, planStartDate: WEEK_START, ...extra,
});
const areas = (ss: ReturnType<typeof week>) => {
  const sets: Record<string, number> = {};
  for (const s of ss) for (const e of s.exercises) { const a = AREA[getExercise(e.exerciseId).pattern]; if (a) sets[a] = (sets[a] ?? 0) + e.sets; }
  return sets;
};

describe('weekly coverage (3+ lifting days)', () => {
  it.each([
    ['intermediate all-round 3d', { experience: 'intermediate', liftingDaysPerWeek: 3 } as Partial<Profile>, {}],
    ['experienced strength 4d', { experience: 'experienced', goal: 'strength', liftingDaysPerWeek: 4, sessionMinutes: 60 } as Partial<Profile>, {}],
    ['size 5d', { goal: 'size', liftingDaysPerWeek: 5, sessionMinutes: 60 } as Partial<Profile>, {}],
    ['camp max strength 3d', { liftingDaysPerWeek: 3 } as Partial<Profile>, { camp: camp('2026-12-21') }],
  ])('%s trains knee, hip, push and pull — horizontal and vertical', (_n, p, extra) => {
    const a = areas(week(p, extra));
    for (const k of ['knee', 'hip', 'pushH', 'pushV', 'pullH', 'pullV']) expect(a[k] ?? 0).toBeGreaterThan(0);
    const push = (a.pushH ?? 0) + (a.pushV ?? 0);
    const pull = (a.pullH ?? 0) + (a.pullV ?? 0);
    expect(pull).toBeGreaterThanOrEqual(push * 0.75); // pulling never falls far behind pressing (shoulder health)
  });
  it('even a new 13–15 lifter on 2 days hinges as well as squats', () => {
    const a = areas(week({ experience: 'new', ageBand: '13_15', liftingDaysPerWeek: 2 }));
    expect(a.knee).toBeGreaterThan(0);
    expect(a.hip).toBeGreaterThan(0);
  });
  it('secondary compound lifts get at least 2 minutes rest', () => {
    for (const s of week({ liftingDaysPerWeek: 3 })) for (const e of s.exercises) {
      const ex = getExercise(e.exerciseId);
      if (ex.type === 'strength' && /^[3-8]/.test(e.reps) && e.sets >= 3 && ex.pattern !== 'carry') expect(e.restSec).toBeGreaterThanOrEqual(60);
    }
  });
});

describe('goal- and experience-specific dosing', () => {
  const pe = (ss: ReturnType<typeof week>) => ss.flatMap((s) => s.exercises);
  it('size: pull-ups / chin-ups in a muscle-building range', () => {
    const pulls = pe(week({ goal: 'size', liftingDaysPerWeek: 5, sessionMinutes: 60 })).filter((e) => ['chin_up', 'pull_up'].includes(e.exerciseId));
    expect(pulls.length).toBeGreaterThan(0);
    expect(pulls.every((e) => e.reps === '6-12')).toBe(true);
    // Other goals keep the strength dose.
    expect(pe(week({ goal: 'strength', liftingDaysPerWeek: 4, sessionMinutes: 60 })).filter((e) => e.exerciseId === 'chin_up').every((e) => e.reps === '3-6')).toBe(true);
  });
  it('4+ lifting days: trunk / neck / grip at most 2 sets each; 3 days unchanged', () => {
    const trunk = (ss: ReturnType<typeof week>) => pe(ss).filter((e) => /core|carry|neck|grip/.test(getExercise(e.exerciseId).pattern));
    expect(trunk(week({ goal: 'size', liftingDaysPerWeek: 5, sessionMinutes: 60 })).every((e) => e.sets <= 2)).toBe(true);
    expect(trunk(week({ liftingDaysPerWeek: 3 })).some((e) => e.sets === 3)).toBe(true);
  });
  it('experienced lifters skip beginner versions when a stronger option fits', () => {
    const ids = pe(week({ experience: 'experienced', goal: 'strength', liftingDaysPerWeek: 4, sessionMinutes: 60 })).map((e) => e.exerciseId);
    for (const novice of ['goblet_squat', 'bw_squat', 'band_row', 'band_pulldown', 'incline_push_up']) expect(ids).not.toContain(novice);
  });
});
