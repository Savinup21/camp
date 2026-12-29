// Camp 2.0: onboarding conflict demo, Today overview, lifecycle milestones, gym referral ids. All pure.
import { generateWeek, type PlannedSession } from '../../src/engine';
import { milestonesDue } from '../../src/analytics/milestones';
import { cleanGymId } from '../../src/analytics/gymId';
import { conflictDemo } from '../../src/state/conflictDemo';
import { nextSportSession, todayStatus, weekProgress, weekStrip } from '../../src/state/todayOverview';
import { BOXER, BOXER_SPORT, sport, WEEK_START } from '../engine/fixtures';

const week = generateWeek({ profile: { ...BOXER, liftingDaysPerWeek: 3 }, sportSessions: BOXER_SPORT, logs: [], weekStart: WEEK_START });
const s = (date: string, over: Partial<PlannedSession> = {}): PlannedSession => ({ ...week[0]!, id: `${date}-x`, date, ...over });

describe('onboarding conflict demo (§3.3)', () => {
  it('uses the first hard day and the day before it; no injury or guarantee words', () => {
    const d = conflictDemo(BOXER_SPORT, week, 'sparring')!;
    expect(d.hardDay).toBe('Tuesday');
    expect(d.day).toBe('Monday');
    expect(d.current).toBe('Heavy legs on Monday');
    expect(d.reason).toBe('Hard sparring on Tuesday, so Camp keeps heavy leg work off Monday.');
    expect(`${d.reason} ${d.camp}`).not.toMatch(/injur|prevent|guarantee|safe|risk/i);
  });
  it('no hard session → no demo', () => expect(conflictDemo(sport([[0, 'technical']]), week, 'sparring')).toBeNull());
  it('the proposal reflects the real week: a lighter session that day, or legs moved', () => {
    const d = conflictDemo(sport([[2, 'hard']]), [s('2026-11-10', { kind: 'upper' }), s('2026-11-12', { kind: 'lower' })], 'sparring')!;
    expect(d).toMatchObject({ campAction: 'modified', camp: 'Upper body on Tuesday' });
    const m = conflictDemo(sport([[2, 'hard']]), [s('2026-11-12', { kind: 'lower' })], 'sparring')!;
    expect(m).toMatchObject({ campAction: 'moved', camp: 'Lower body moved to Thursday' });
  });
});

describe('Today overview (§4)', () => {
  it('status follows the day: not started, done, pain, recovery, adjusted, on track, rest', () => {
    expect(todayStatus({ started: false, session: null, completed: false })).toBe('starting_soon');
    expect(todayStatus({ started: true, session: s(WEEK_START), completed: true })).toBe('done');
    expect(todayStatus({ started: true, session: s(WEEK_START, { adjustedBy: ['sharp_pain'] }), completed: false })).toBe('pain');
    expect(todayStatus({ started: true, session: s(WEEK_START, { adjustedBy: ['very_low_readiness'] }), completed: false })).toBe('recovery');
    expect(todayStatus({ started: true, session: s(WEEK_START, { adjustedBy: ['low_readiness'] }), completed: false })).toBe('adjusted');
    expect(todayStatus({ started: true, session: s(WEEK_START, { adjustedBy: [] }), completed: false })).toBe('on_track');
    expect(todayStatus({ started: true, session: null, completed: false })).toBe('rest');
  });
  it('next sport session: today first, hardest on a day; skips today once logged; overrides apply', () => {
    expect(nextSportSession(BOXER_SPORT, [], WEEK_START)).toMatchObject({ when: 'Today', intensity: 'technical' });
    expect(nextSportSession(BOXER_SPORT, [], WEEK_START, true)).toMatchObject({ when: 'Tomorrow', intensity: 'hard' });
    expect(nextSportSession(sport([[0, 'technical', 'am'], [0, 'hard', 'pm']]), [], WEEK_START)).toMatchObject({ intensity: 'hard' });
    const drop = [{ id: 'o', weekStart: WEEK_START, op: 'drop' as const, sportSessionId: BOXER_SPORT[0]!.id }];
    expect(nextSportSession(BOXER_SPORT, drop, WEEK_START)).toMatchObject({ when: 'Tomorrow' });
    expect(nextSportSession([], [], WEEK_START)).toBeNull();
  });
  it('week strip: seven days with lift, done and sport; progress counts finished planned lifts only', () => {
    const strip = weekStrip({ weekStart: WEEK_START, today: '2026-11-11', sessions: week, sport: BOXER_SPORT, doneDates: [week[0]!.date] });
    expect(strip.map((d) => d.letter).join('')).toBe('MTWTFSS');
    expect(strip[2]!.today).toBe(true);
    expect(strip.filter((d) => d.lift).length).toBe(week.length);
    expect(strip[1]!.sport).toBe('hard');
    expect(weekProgress(week, [{ date: week[0]!.date }, { date: '2026-11-15', extra: true }])).toEqual({ done: 1, planned: week.length });
  });
});

describe('lifecycle milestones (§11)', () => {
  it('first week completed once week 1 is over with a finished lift; week 3 active on a lift in days 14–20', () => {
    expect(milestonesDue(WEEK_START, '2026-11-15', ['2026-11-10'])).toEqual([]);
    expect(milestonesDue(WEEK_START, '2026-11-16', ['2026-11-10'])).toEqual(['first_week_completed']);
    expect(milestonesDue(WEEK_START, '2026-11-16', [])).toEqual([]);
    expect(milestonesDue(WEEK_START, '2026-11-24', ['2026-11-24'])).toEqual(['week3_active']);
    expect(milestonesDue(WEEK_START, '2026-12-01', ['2026-11-30'])).toEqual([]);
  });
});

describe('gym referral ids (§13)', () => {
  it('keeps simple slugs, lower-cased; rejects anything else', () => {
    expect(cleanGymId('Rumble-Boxing')).toBe('rumble-boxing');
    expect(cleanGymId('a')).toBeNull();
    expect(cleanGymId('x'.repeat(41))).toBeNull();
    expect(cleanGymId('gym/../x')).toBeNull();
    expect(cleanGymId(undefined)).toBeNull();
  });
});
