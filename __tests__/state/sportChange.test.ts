// All-sports Part 2: Settings → Sport confirms first, and never ends a running camp without asking (decision 3).
import type { Camp } from '../../src/engine/types';
import { sportChangePrompt } from '../../src/state/sportChange';
import { SPORT_CONFIGS } from '../../src/sports';
import { hasToken } from '../../src/sports/tokens';

const camp: Camp = { id: 'c', eventDate: '2027-03-01', eventType: 'fight', createdAt: '2026-12-19', active: true };

describe('sport change prompt', () => {
  it('names the new sport and promises history stays', () => {
    const p = sportChangePrompt('boxing', 'bjj', null);
    expect(p.title).toBe('Switch to Brazilian jiu-jitsu?');
    expect(p.message).toBe('Your plan will use Brazilian jiu-jitsu words and rules from now on. Your history stays as it is.');
    expect(p.camp).toBeNull();
  });

  it('a camp that fits the new sport (both build to a date) needs no question', () => {
    expect(sportChangePrompt('boxing', 'wrestling', camp).camp).toBeNull();
  });

  it('a running camp that doesn’t fit a season sport: ask, offering keep or end', () => {
    const season = (id: string) => (id === 'bjj' ? { displayName: 'Team sport', periodization: 'season' as const } : { displayName: 'Boxing', periodization: 'fight_camp' as const });
    expect(sportChangePrompt('boxing', 'bjj', camp, season).camp).toEqual({
      title: 'End your camp?',
      message: 'Team sport plans around a season, not a single date. End your camp now, or keep it until you end it yourself. Your logs stay either way.',
      keep: 'Keep camp', end: 'End camp', ends: 'camp',
    });
    // Already ended or inactive camps need no question.
    expect(sportChangePrompt('boxing', 'bjj', { ...camp, endedAt: '2026-12-01' }, season).camp).toBeNull();
    expect(sportChangePrompt('boxing', 'bjj', { ...camp, active: false }, season).camp).toBeNull();
  });

  it('a running season when switching to a date-driven sport: ask about the season', () => {
    const season = { id: 's', startDate: '2027-01-10', endDate: '2027-04-01', createdAt: '2026-12-19', active: true };
    expect(sportChangePrompt('basketball', 'boxing', null, undefined, season).camp).toEqual({
      title: 'End your season?',
      message: 'Boxing plans around a single date, not a season. End your season now, or keep it until you end it yourself. Your logs stay either way.',
      keep: 'Keep season', end: 'End season', ends: 'season',
    });
    expect(sportChangePrompt('basketball', 'soccer', null, undefined, season).camp).toBeNull();
    expect(sportChangePrompt('boxing', 'basketball', camp).camp?.ends).toBe('camp');
  });

  it('every pair of configs renders with no leftover token', () => {
    for (const a of SPORT_CONFIGS) for (const b of SPORT_CONFIGS) {
      const p = sportChangePrompt(a.id, b.id, camp);
      [p.title, p.message, p.camp?.title ?? '', p.camp?.message ?? '', p.camp?.keep ?? '', p.camp?.end ?? ''].forEach((s) => expect(hasToken(s)).toBe(false));
    }
  });
});
