// Onboarding 2.0 copy (D21): mirrors real answers; never invents numbers.
import type { Sport, SportSession } from '../../src/engine/types';
import { SESSION_WORD } from '../../src/ui/sportCopy';
import { buildingLines, dayList, defaultsFromPains, hardDays, insightFor, painsFor, protectedDays, sportEcho } from '../../src/state/onboardingCopy';

const s = (weekday: SportSession['weekday'], intensity: SportSession['intensity']): SportSession => ({ id: `${weekday}${intensity}`, weekday, intensity, timeOfDay: 'pm' });

describe('onboarding copy', () => {
  it('lists days naturally', () => {
    expect(dayList([3, 1])).toBe('Tue and Thu');
    expect(dayList([0, 2, 4])).toBe('Mon, Wed and Fri');
    expect(dayList([5])).toBe('Sat');
    expect(dayList([])).toBe('');
  });

  it('finds hard days and protects the day before + the day itself', () => {
    const week = [s(1, 'hard'), s(3, 'hard'), s(1, 'technical'), s(5, 'moderate')];
    expect(hardDays(week)).toEqual([1, 3]);
    expect(protectedDays(week)).toEqual([0, 1, 2, 3]);
    expect(protectedDays([s(0, 'hard')])).toEqual([0, 6]); // Monday's eve is Sunday
  });

  it('insight uses their hard days, falls back honestly', () => {
    expect(insightFor({ sportSessions: [s(1, 'hard'), s(3, 'hard')], pains: [], sport: 'boxing' }).title).toBe('You go hard on Tue and Thu');
    expect(insightFor({ sportSessions: [s(1, 'varies')], pains: [], sport: 'boxing' }).title).toBe('1 session a week — none marked hard');
    const none = insightFor({ sportSessions: [], pains: [], sport: 'boxing' });
    expect(none.hard).toEqual([]);
    expect(none.body).not.toMatch(/\d+%/); // no invented stats
  });

  it('names their own session word, never a hard-coded one', () => {
    const sports = Object.keys(SESSION_WORD) as Sport[];
    for (const sport of sports) {
      const word = SESSION_WORD[sport];
      const lines = [
        painsFor(sport)[0]!.label,
        ...[[s(1, 'hard')], [s(1, 'varies')], []].map((w) => insightFor({ sportSessions: w, pains: [], sport }).body),
      ];
      for (const line of lines) {
        expect(line).toContain(word);
        if (word !== 'sparring') expect(line).not.toMatch(/sparring|the mat|in the ring/i);
      }
    }
    expect(painsFor(null)[0]!.label).toBe('Lifting leaves me flat for fight training');
  });

  it('short on time → 30-minute default; otherwise untouched', () => {
    expect(defaultsFromPains(['short_on_time'])).toEqual({ sessionMinutes: 30 });
    expect(defaultsFromPains(['making_weight'])).toEqual({});
  });

  it('echo per sport', () => {
    expect(sportEcho('bjj')).toMatch(/grip/);
    expect(sportEcho(null)).toBeNull();
  });

  it('building lines mirror the answers', () => {
    const lines = buildingLines({ sportSessions: [s(1, 'hard'), s(4, 'technical')], sessionMinutes: 45, eventDate: '2027-03-14' }, (d) => `on ${d}`);
    expect(lines).toEqual(['Reading your 2 training sessions', 'Keeping heavy legs off Tue', 'Fitting 45-minute sessions', 'Building toward on 2027-03-14']);
    expect(buildingLines({ sportSessions: [], sessionMinutes: 30, eventDate: null }, String)).toHaveLength(3);
  });
});
