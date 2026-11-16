// Check-in protection by group (spec 2026-11-16 §3.6): "hard training later today or tomorrow" (and the legacy
// lifting-first / hard-session-done answers) keep every group the sport needs light — not just legs.
import { adjustToday, generateWeek, say, type CheckIn, type PlannedSession, type Profile } from '../../src/engine';
import { heavyGroups } from '../../src/engine/groups';
import { profile, WEEK_START } from './fixtures';

const check = (over: Partial<CheckIn> = {}): CheckIn => ({ id: 'c', date: WEEK_START, hardSportLast24h: false, soreness: 2, energy: 3, pain: null, ...over });
const dayWith = (p: Profile, need: (s: PlannedSession) => boolean): PlannedSession => {
  const s = generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: WEEK_START }).find(need);
  if (!s) throw new Error('fixture: no such session');
  return s;
};
const ul = (sport: Profile['sport']) => profile({ sport, liftingDaysPerWeek: 4, split: 'upper_lower' });

it('boxer upper day + hard training soon: pressing kept light, pulling stays heavy, reason names it', () => {
  const p = ul('boxing');
  const upper = dayWith(p, (s) => s.kind === 'upper' && heavyGroups(s).includes('press'));
  const out = adjustToday(upper, check({ hardSoon: true }), { profile: p, weekIndex: 4 });
  expect(heavyGroups(out)).not.toContain('press');
  expect(heavyGroups(out)).toContain('pull');
  expect(out.reasons.map((r) => r.code)).toContain('hard_training_soon');
  expect(out.notes.join(' ')).toContain('Hard training coming up — heavy pressing kept light so you’re fresh for it.');
});

it('grappler lower day + hard training soon: no heavy legs or grip', () => {
  const p = ul('bjj');
  const lower = dayWith(p, (s) => s.kind === 'lower' && heavyGroups(s).includes('legs'));
  const out = adjustToday(lower, check({ hardSoon: true }), { profile: p, weekIndex: 4 });
  expect(heavyGroups(out).filter((g) => g === 'legs' || g === 'grip')).toEqual([]);
});

it('legacy "lifting before training" protects every needed group too', () => {
  const p = ul('boxing');
  const upper = dayWith(p, (s) => s.kind === 'upper' && heavyGroups(s).includes('press'));
  const out = adjustToday(upper, check({ training: 'before' }), { profile: p, weekIndex: 4 });
  expect(heavyGroups(out)).not.toContain('press');
  expect(say(out.reasons.find((r) => r.code === 'lift_before_training')!)).toBe('Training after this — heavy pressing kept light so you’re fresh for it.');
});

it('no training flag → the same session object back', () => {
  const p = ul('boxing');
  const upper = dayWith(p, (s) => s.kind === 'upper');
  expect(adjustToday(upper, check(), { profile: p, weekIndex: 4 })).toEqual(upper);
});
