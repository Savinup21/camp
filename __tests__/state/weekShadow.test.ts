// Week screen shadow overlay (shadow brief §6): Camp's live plan, honest line, never an invented fix.
import { addDays, generateWeek, type PlannedSession, type SportSession } from '../../src/engine';
import { weekShadow } from '../../src/state/weekShadow';
import { BOXER_SPORT, profile, sport, WEEK_START } from '../engine/fixtures';

const plan = (s: SportSession[], weekStart = WEEK_START) =>
  generateWeek({ profile: profile(), sportSessions: s, logs: [], weekStart, planStartDate: addDays(WEEK_START, -7) });
const heavy = (date: string): PlannedSession => {
  const w = generateWeek({ profile: profile(), sportSessions: [], logs: [], weekStart: WEEK_START, planStartDate: WEEK_START });
  const s = w.find((x) => x.kind === 'full_body' && x.variant !== 'C')!;
  return { ...s, id: `${date}-x`, date };
};

describe('weekShadow', () => {
  it('Camp’s own week: no hard session shadowed, shadow_clear', () => {
    const r = weekShadow({ sessions: plan(BOXER_SPORT), prevSessions: plan(BOXER_SPORT, addDays(WEEK_START, -7)), sportSessions: BOXER_SPORT, sport: 'boxing', weekStart: WEEK_START, overridden: false });
    expect(r.side.analysis.hardSessionsTotal).toBe(3);
    expect(r.side.analysis.hardSessionsShadowed).toBe(0);
    expect(r.line).toEqual({ code: 'shadow_clear', params: { session: 'sparring' } });
  });

  it('last Sunday’s real heavy session shadows this Monday', () => {
    const r = weekShadow({ sessions: [], prevSessions: [heavy('2026-11-08')], sportSessions: sport([[0, 'hard', 'am']]), sport: 'boxing', weekStart: WEEK_START, overridden: false });
    expect(r.side.analysis.hardSessionsShadowed).toBe(1);
    expect(r.side.lifts.map((l) => l.date)).toEqual(['2026-11-08']);
  });

  it('older sessions from last week are ignored (they cannot reach this week)', () => {
    const r = weekShadow({ sessions: [], prevSessions: [heavy('2026-11-05')], sportSessions: sport([[0, 'hard', 'am']]), sport: 'boxing', weekStart: WEEK_START, overridden: false });
    expect(r.side.lifts).toEqual([]);
  });

  it('a one-week change that leaves no clean slot says so, for this week', () => {
    const six = sport([[0, 'hard'], [1, 'hard'], [2, 'hard'], [3, 'hard'], [4, 'hard'], [5, 'hard']]);
    const r = weekShadow({ sessions: plan(six), prevSessions: [], sportSessions: six, sport: 'bjj', weekStart: WEEK_START, overridden: true });
    expect(r.line).toEqual({ code: 'shadow_none_possible_week', params: { session: 'rolling' } });
  });

  it('the usual week with no clean slot uses the general line', () => {
    const six = sport([[0, 'hard'], [1, 'hard'], [2, 'hard'], [3, 'hard'], [4, 'hard'], [5, 'hard']]);
    const r = weekShadow({ sessions: plan(six), prevSessions: [], sportSessions: six, sport: 'boxing', weekStart: WEEK_START, overridden: false });
    expect(r.line?.code).toBe('shadow_none_possible');
  });

  it('a shadow the engine did not cause (e.g. a logged extra session) gets no summary line — the per-session lines speak', () => {
    const r = weekShadow({ sessions: [heavy('2026-11-09')], prevSessions: [], sportSessions: BOXER_SPORT, sport: 'boxing', weekStart: WEEK_START, overridden: false });
    expect(r.side.analysis.hardSessionsShadowed).toBe(1);
    expect(r.line).toBeNull();
  });

  it('no hard sessions → nothing to say', () => {
    const r = weekShadow({ sessions: plan(sport([[2, 'technical']])), prevSessions: [], sportSessions: sport([[2, 'technical']]), sport: 'boxing', weekStart: WEEK_START, overridden: false });
    expect(r.line).toBeNull();
  });
});
