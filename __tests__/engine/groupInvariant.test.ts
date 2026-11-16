// Engine ↔ shadow agreement by group (spec 2026-11-16 §3.3): Camp's own plan never puts a hard session under a
// counted shadow, and never shows a warning on a medium session — for any group the sport needs, every sport.
import { addDays, generatePlan, type Intensity, type LiftingDays, type Sport, type Weekday } from '../../src/engine';
import { computeShadows, liftingFromPlan } from '../../src/engine/shadow';
import { profile, sport, WEEK_START } from './fixtures';

const SPORTS: Sport[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];
const I: Intensity[] = ['technical', 'moderate', 'hard', 'varies'];

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

describe.each(SPORTS)('%s', (sp) => {
  it('60 random am/pm schedules × 2–6 lifting days: no hard session shadowed, no medium warning', () => {
    const r = rng(SPORTS.indexOf(sp) + 11);
    for (let n = 0; n < 60; n++) {
      const spec: Array<[Weekday, Intensity, 'am' | 'pm']> = [];
      for (let d = 0; d < 7; d++) if (r() < 0.6) spec.push([d as Weekday, I[Math.floor(r() * 4)], r() < 0.5 ? 'am' : 'pm']);
      const days = (2 + Math.floor(r() * 5)) as LiftingDays;
      const sched = sport(spec);
      const plan = generatePlan({
        profile: profile({ sport: sp, liftingDaysPerWeek: days }), recurringSchedule: sched, weekOverrides: [], logs: [], sessions: [], checkIns: [],
        fromDate: WEEK_START, horizonDays: 13, planStartDate: addDays(WEEK_START, -7),
      });
      const a = computeShadows({ liftingSessions: liftingFromPlan(plan), sportSessions: sched, sport: sp, fromDate: WEEK_START, days: 14 });
      const medium = a.conflicts.filter((c) => c.intensity === 'moderate' || c.intensity === 'varies');
      expect({ n, spec, days, hard: a.hardSessionsShadowed, medium: medium.length }).toEqual({ n, spec, days, hard: 0, medium: 0 });
    }
  });
});
