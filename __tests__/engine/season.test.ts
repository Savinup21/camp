// Season mode (all-sports Part 4): phase boundaries, the week builder in each phase, and safety still winning.
import {
  addDays, adjustToday, DEFAULT_SEASON, generatePlan, safetyContext, seasonLastDay, seasonOver, seasonPhase, seasonStatus,
  seasonTimeline, type CheckIn, type PlanInput, type Profile, type Season, type SportSession, type Weekday,
} from '../../src/engine';
import { hasHeavyLegs } from '../../src/engine/safety';
import { getExercise } from '../../src/engine/select';
import { ageAllows } from '../../src/engine/select';
import { getSport } from '../../src/sports';
import { profile, sport, WEEK_START } from './fixtures';

// Monday 2026-11-09. Season: first game Sat 2026-11-14, last game 2027-02-27.
const START = '2026-11-14';
const END = '2027-02-27';
const season = (over: Partial<Season> = {}): Season => ({ id: 's1', startDate: START, endDate: END, createdAt: '2026-10-01', active: true, ...over });
const BALLER: Profile = profile({ id: 'b1', sport: 'basketball', liftingDaysPerWeek: 4, sessionMinutes: 60 });
/** Practice Mon/Tue/Thu (moderate), game Sat (hard), film Wed (technical). */
const HOOPS: SportSession[] = sport([[0, 'moderate'], [1, 'moderate'], [2, 'technical'], [3, 'moderate'], [5, 'hard']]);
const D = getSport('basketball').seasonDefaults!;

const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  profile: BALLER, recurringSchedule: HOOPS, weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 6, planStartDate: WEEK_START, season: season(), ...over,
});
const weekOf = (monday: string, over: Partial<PlanInput> = {}) => generatePlan(input({ fromDate: monday, planStartDate: monday, ...over }));
const codes = (s: { reasons: { code: string }[] }) => s.reasons.map((r) => r.code);

describe('seasonPhase', () => {
  it('no season, or one neither active nor ended → off_season', () => {
    expect(seasonPhase('basketball', undefined, START)).toBe('off_season');
    expect(seasonPhase('basketball', null, START)).toBe('off_season');
    expect(seasonPhase('basketball', season({ active: false }), START)).toBe('off_season');
  });
  it('phase boundaries use the sport’s seasonDefaults', () => {
    const pre = D.preSeasonWeeks * 7;
    expect(seasonPhase('basketball', season(), addDays(START, -pre - 1))).toBe('off_season');
    expect(seasonPhase('basketball', season(), addDays(START, -pre))).toBe('pre_season');
    expect(seasonPhase('basketball', season(), addDays(START, -1))).toBe('pre_season');
    expect(seasonPhase('basketball', season(), START)).toBe('in_season');
    expect(seasonPhase('basketball', season(), END)).toBe('in_season');
    expect(seasonPhase('basketball', season(), addDays(END, 1))).toBe('post_season');
    expect(seasonPhase('basketball', season(), addDays(END, D.postSeasonWeeks * 7))).toBe('post_season');
    expect(seasonPhase('basketball', season(), addDays(END, D.postSeasonWeeks * 7 + 1))).toBe('off_season');
  });
  it('a sport without its own seasonDefaults uses the default numbers', () => {
    expect(seasonPhase('boxing', season(), addDays(START, -DEFAULT_SEASON.preSeasonWeeks * 7))).toBe('pre_season');
  });
  it('ending early starts post-season the next day; an ended-but-closed season still counts', () => {
    const ended = season({ endedAt: '2026-12-20' });
    expect(seasonLastDay(ended)).toBe('2026-12-20');
    expect(seasonPhase('basketball', ended, '2026-12-20')).toBe('in_season');
    expect(seasonPhase('basketball', ended, '2026-12-21')).toBe('post_season');
    expect(seasonPhase('basketball', { ...ended, active: false }, '2026-12-21')).toBe('post_season');
    // endedAt after the end date changes nothing.
    expect(seasonLastDay(season({ endedAt: '2027-03-05' }))).toBe(END);
  });
  it('status, timeline and over', () => {
    expect(seasonStatus('basketball', season(), START)).toEqual({ daysOut: Infinity, weeksOut: Infinity, phase: 'in_season', postEventRecovery: false, inCamp: true });
    expect(seasonStatus('basketball', undefined, START).inCamp).toBe(false);
    expect(seasonTimeline('basketball', season())).toEqual([
      { phase: 'pre_season', start: addDays(START, -D.preSeasonWeeks * 7), end: addDays(START, -1) },
      { phase: 'in_season', start: START, end: END },
      { phase: 'post_season', start: addDays(END, 1), end: addDays(END, D.postSeasonWeeks * 7) },
    ]);
    expect(seasonOver('basketball', season(), addDays(END, D.postSeasonWeeks * 7))).toBe(false);
    expect(seasonOver('basketball', season(), addDays(END, D.postSeasonWeeks * 7 + 1))).toBe(true);
  });
});

describe('week builder in season mode', () => {
  it('no season set → off-season every day (goal-driven, like general)', () => {
    const plan = weekOf(WEEK_START, { season: undefined });
    expect(plan.length).toBeGreaterThan(0);
    plan.forEach((s) => expect(s.phase).toBe('off_season'));
  });

  it('a camp is ignored for a season sport; the season is ignored for a camp sport', () => {
    const camp = { id: 'c', eventDate: addDays(WEEK_START, 20), eventType: 'game' as const, createdAt: WEEK_START, active: true };
    weekOf(WEEK_START, { season: undefined, camp }).forEach((s) => expect(s.phase).toBe('off_season'));
    weekOf(WEEK_START, { profile: { ...BALLER, sport: 'boxing' } }).forEach((s) => expect(['general', 'base', 'max_strength', 'power']).toContain(s.phase));
  });

  it('phase boundary week: days before the first game are pre-season, from it in-season', () => {
    const plan = weekOf(WEEK_START);
    plan.forEach((s) => expect(s.phase).toBe(s.date < START ? 'pre_season' : 'in_season'));
  });

  it('game week in season: no heavy legs the day before or the day of the game; fewer lifting days, fewer sets', () => {
    const monday = addDays(WEEK_START, 14);
    const plan = weekOf(monday);
    const sat = addDays(monday, 5);
    const fri = addDays(monday, 4);
    plan.forEach((s) => expect(s.phase).toBe('in_season'));
    plan.filter((s) => s.date === fri || s.date === sat).forEach((s) => expect(hasHeavyLegs(s)).toBe(false));
    // 4 days asked: in-season caps real lifting at 3, the rest are recovery.
    expect(plan.filter((s) => s.kind !== 'recovery').length).toBeLessThanOrEqual(3);
    expect(plan.some((s) => codes(s).includes('in_season_volume'))).toBe(true);
  });

  it('in season, heavy legs stay off the day before a hard practice even when the sport’s emphasis has no legs', () => {
    const swimmer: Profile = { ...BALLER, sport: 'swimming' };
    const monday = addDays(WEEK_START, 14);
    const plan = weekOf(monday, { profile: swimmer });
    const hardDays = HOOPS.filter((x) => x.intensity !== 'technical').map((x) => x.weekday);
    plan.filter((s) => s.phase === 'in_season').forEach((s) => {
      const d = (new Date(`${s.date}T00:00:00Z`).getUTCDay() + 6) % 7;
      if (hardDays.includes(d as Weekday) || hardDays.includes(((d + 1) % 7) as Weekday)) expect(hasHeavyLegs(s)).toBe(false);
    });
  });

  it('bye week (the game dropped for one week): still in-season, still planned', () => {
    const monday = addDays(WEEK_START, 21);
    const plan = weekOf(monday, { weekOverrides: [{ id: 'o1', weekStart: monday, op: 'drop', sportSessionId: 's4' }] });
    expect(plan.length).toBeGreaterThan(0);
    plan.forEach((s) => expect(s.phase).toBe('in_season'));
  });

  it('post-season runs lighter; off-season after it is goal-driven again', () => {
    const post = weekOf('2027-03-01');
    post.forEach((s) => expect(s.phase).toBe('post_season'));
    expect(post.some((s) => codes(s).includes('post_season_volume'))).toBe(true);
    weekOf('2027-04-05').forEach((s) => expect(s.phase).toBe('off_season'));
  });

  it('pre-season leans on power', () => {
    const plan = weekOf(addDays(START, -21 - 5));
    plan.forEach((s) => expect(s.phase).toBe('pre_season'));
    expect(plan.some((s) => s.kind === 'power')).toBe(true);
  });

  it('is deterministic', () => {
    expect(weekOf(addDays(WEEK_START, 14))).toEqual(weekOf(addDays(WEEK_START, 14)));
  });
});

describe('safety still runs last in season mode', () => {
  it('age-band limits apply to every sport (13–15, in season)', () => {
    const teen: Profile = { ...BALLER, ageBand: '13_15', experience: 'experienced' };
    const plan = weekOf(addDays(WEEK_START, 14), { profile: teen });
    plan.forEach((s) => s.exercises.forEach((e) => expect(ageAllows('13_15', getExercise(e.exerciseId).minAgeBand)).toBe(true)));
  });

  it('sharp pain during game week still wins: mobility only', () => {
    const monday = addDays(WEEK_START, 14);
    const plan = weekOf(monday);
    const s = plan.find((x) => x.kind !== 'recovery')!;
    const ci: CheckIn = { id: 'c', date: s.date, hardSportLast24h: false, soreness: 2, energy: 4, pain: { region: 'knee', severity: 'sharp' } };
    const out = adjustToday(s, ci, safetyContext(input({ fromDate: monday }), s.date, 2));
    expect(out.kind).toBe('recovery');
    expect(out.adjustedBy).toContain('sharp_pain');
    out.exercises.forEach((e) => expect(getExercise(e.exerciseId).pattern).toBe('mobility'));
  });

  it('a season has no single event date, so no event-proximity rules', () => {
    expect(safetyContext(input(), START, 0).daysToEvent).toBeUndefined();
  });
});
