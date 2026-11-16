// Shadow timeline geometry: everything is in hours from Monday 00:00 (0–168), so a shadow can start
// three-quarters of the way through a day. Pure → tested; the component only scales hours to pixels.
import { computeShadows } from '../../src/engine/shadow';
import { blockLabel, liftMarks, pairTracks, sportMarks, sportShadowState, WEEK_HOURS, type LiftMark } from '../../src/ui/shadowLayout';
import { sport, WEEK_START } from '../engine/fixtures';

describe('marks', () => {
  it('lifts sit at their assumed hour; lookback lifts (before Monday) are not drawn', () => {
    const m = liftMarks([
      { id: 'a', date: '2026-11-08', heavy: ['legs'] },
      { id: 'b', date: '2026-11-11', heavy: ['legs'] },
      { id: 'c', date: '2026-11-12', heavy: [], timeOfDay: 'am' },
    ], WEEK_START);
    expect(m).toEqual([
      { key: 'b', x: 2 * 24 + 18, heavy: true, groups: ['legs'] },
      { key: 'c', x: 3 * 24 + 7, heavy: false, groups: [] },
    ]);
    expect(WEEK_HOURS).toBe(168);
  });

  it('sport sessions sit at 07:00 / 18:00 of their day', () => {
    expect(sportMarks(sport([[3, 'hard', 'am'], [0, 'technical']]))).toEqual([
      { key: 's1', x: 18, intensity: 'technical', weekday: 0 },
      { key: 's0', x: 3 * 24 + 7, intensity: 'hard', weekday: 3 },
    ]);
  });
});

describe('pairing for the slide', () => {
  it('heavy pairs with heavy and light with light, in day order; leftovers fade', () => {
    const before: LiftMark[] = [{ key: 'p0', x: 18, heavy: true, groups: ['legs'] }, { key: 'p2', x: 66, heavy: true, groups: ['legs'] }, { key: 'p4', x: 114, heavy: false, groups: [] }];
    const after: LiftMark[] = [{ key: 'c4', x: 114, heavy: false, groups: [] }, { key: 'c6', x: 162, heavy: true, groups: ['legs'] }];
    expect(pairTracks(before, after)).toEqual([
      { key: 'h0', from: 18, to: 162, heavy: true, groups: ['legs'] },
      { key: 'h1', from: 66, to: null, heavy: true, groups: ['legs'] },
      { key: 'l0', from: 114, to: 114, heavy: false, groups: [] },
    ]);
  });

  it('a Camp-only block fades in', () => {
    expect(pairTracks([], [{ key: 'c1', x: 42, heavy: true, groups: ['press'] }])).toEqual([{ key: 'h0', from: null, to: 42, heavy: true, groups: ['press'] }]);
  });
});

describe('which sessions are dimmed', () => {
  it('counted shadows dim; order-unknown same-day ones are flagged but not dimmed as hard as a counted one', () => {
    const s = sport([[1, 'hard'], [2, 'hard'], [3, 'technical']]);
    const a = computeShadows({
      liftingSessions: [{ id: 'm', date: '2026-11-09', heavy: ['legs'] }, { id: 'w', date: '2026-11-11', heavy: ['legs'] }],
      sportSessions: s, sport: 'boxing', fromDate: WEEK_START, days: 7,
    });
    expect(sportShadowState(a)).toEqual({ s0: 'severe', s1: 'warning' });
  });

  it('null analysis → nothing dimmed', () => {
    expect(sportShadowState(null)).toEqual({});
  });
});

describe('block labels (which body part a lift loads)', () => {
  it('short, fixed labels', () => {
    expect(blockLabel(['grip', 'legs', 'press', 'pull'])).toBe('FUL');
    expect(blockLabel(['legs'])).toBe('LEG');
    expect(blockLabel(['press'])).toBe('PRS');
    expect(blockLabel(['grip', 'pull'])).toBe('PUL');
    expect(blockLabel(['legs', 'press'])).toBe('MIX');
    expect(blockLabel(['grip'])).toBe('GRP');
    expect(blockLabel([])).toBe('');
  });
});
