// Protection windows per group (spec 2026-11-16 §3.3): hard → same day, day before, two days before a morning
// session; moderate / varies → same day and day before; technical → nothing.
import { blockedGroups, groupsWithoutCleanDay } from '../../src/engine/schedule';
import { SPORT_NEEDS } from '../../src/engine/groups';
import type { FatigueGroup, Intensity, SportSession, Weekday } from '../../src/engine';
import { sport } from './fixtures';

const BOX = SPORT_NEEDS.boxing; // ['press', 'legs']
const ALL: FatigueGroup[] = ['legs', 'press'];
const one = (weekday: Weekday, intensity: Intensity, timeOfDay: 'am' | 'pm'): SportSession[] => [{ id: 's', weekday, intensity, timeOfDay }];
const at = (sessions: SportSession[], d: number, nextWeek?: SportSession[]) =>
  blockedGroups({ sessions, ...(nextWeek ? { nextWeek } : {}) }, d, BOX);

describe('hard sessions', () => {
  it('evening session: same day and the day before', () => {
    const s = one(3, 'hard', 'pm');
    expect(at(s, 3)).toEqual(ALL);
    expect(at(s, 2)).toEqual(ALL);
    expect(at(s, 1)).toEqual([]);
  });
  it('morning session: also two days before', () => {
    const s = one(3, 'hard', 'am');
    expect(at(s, 1)).toEqual(ALL);
    expect(at(s, 0)).toEqual([]);
  });
});

describe('medium sessions', () => {
  it.each(['moderate', 'varies'] as Intensity[])('%s blocks the same day and the day before only', (i) => {
    for (const t of ['am', 'pm'] as const) {
      const s = one(3, i, t);
      expect([t, at(s, 3)]).toEqual([t, ALL]);
      expect([t, at(s, 2)]).toEqual([t, ALL]);
      expect([t, at(s, 1)]).toEqual([t, []]); // never two days back, even for a morning session
    }
  });
});

it('technical sessions block nothing', () => {
  for (let d = 0; d < 7; d++) expect(at(one(3, 'technical', 'am'), d)).toEqual([]);
});

it('only the sport’s own needs are blocked, sorted', () => {
  expect(blockedGroups({ sessions: one(3, 'hard', 'pm') }, 2, SPORT_NEEDS.bjj)).toEqual(['grip', 'legs', 'neck', 'pull']);
  expect(blockedGroups({ sessions: one(3, 'hard', 'pm') }, 2, SPORT_NEEDS.other)).toEqual(['legs']);
});

describe('week boundary', () => {
  it('a hard morning next Monday blocks this Saturday and Sunday (recurring week by default)', () => {
    const s = one(0, 'hard', 'am');
    expect(at(s, 5)).toEqual(ALL);
    expect(at(s, 6)).toEqual(ALL);
    expect(at(s, 4)).toEqual([]);
  });
  it('uses next week’s own schedule when given', () => {
    expect(at(one(0, 'hard', 'am'), 6, [])).toEqual([]);
    expect(at([], 6, one(0, 'hard', 'pm'))).toEqual(ALL);
  });
});

describe('groupsWithoutCleanDay', () => {
  const seven = sport([[0, 'hard'], [1, 'hard'], [2, 'hard'], [3, 'hard'], [4, 'hard'], [5, 'hard'], [6, 'hard']]);
  it('every day hard → every main group the sport needs', () => {
    expect(groupsWithoutCleanDay(seven, SPORT_NEEDS.boxing)).toEqual(['legs', 'press']);
  });
  it('hard Tue/Thu evenings leave clean days', () => {
    expect(groupsWithoutCleanDay(sport([[1, 'hard'], [3, 'hard']]), SPORT_NEEDS.boxing)).toEqual([]);
  });
  it('main groups only (grip and neck are never reported)', () => {
    const daily = sport([[0, 'moderate'], [1, 'moderate'], [2, 'moderate'], [3, 'moderate'], [4, 'moderate'], [5, 'moderate'], [6, 'moderate']]);
    expect(groupsWithoutCleanDay(daily, SPORT_NEEDS.bjj)).toEqual(['legs', 'pull']);
  });
});
