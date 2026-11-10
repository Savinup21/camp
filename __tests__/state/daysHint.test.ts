import type { SportSession } from '../../src/engine';
import { daysHint } from '../../src/ui/liftingDays';

const hard = (d: number): SportSession => ({ id: `h${d}`, weekday: d as SportSession['weekday'], intensity: 'hard', timeOfDay: 'pm' });

describe('daysHint (engine-derived)', () => {
  it('brief example: hard sparring 5 days, 4 lifting days → 2 light', () => {
    const h = daysHint(4, 'recommended', { sport: 'boxing', sessions: [0, 1, 2, 3, 4].map(hard), goal: 'all_round' });
    expect(h).toEqual({ text: 'You do hard sparring 5 days a week, so 2 of your 4 lifting days will be light.', warn: true });
  });
  it('normal weeks', () => {
    expect(daysHint(2, 'recommended', { sport: 'bjj', sessions: [hard(1)], goal: 'strength' }).warn).toBe(false);
    expect(daysHint(5, 'ppl', { sport: 'bjj', sessions: [hard(1)], goal: 'size' }).text).toContain('Push/pull/legs works best');
  });
});
