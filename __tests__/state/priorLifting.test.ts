// "Do you lift already?" — pure grid logic + copy (fatigue groups §3.7: each day has a type and a Heavy switch,
// off by default). Diagnostic only — see plannerIsolation.test.ts.
import type { PriorLiftingDay, Sport } from '../../src/engine';
import { SESSION_WORD } from '../../src/engine/copy';
import {
  finalizePrior, HEAVY_HINT, priorLiftingProps, priorRowLabel, priorSubtitle, priorSummary, setPriorType, togglePriorDay, togglePriorHeavy,
} from '../../src/state/priorLifting';

const d = (day: PriorLiftingDay['day'], type: PriorLiftingDay['type'] = 'full', heavy = false): PriorLiftingDay => ({ day, type, heavy });

describe('grid edits', () => {
  it('tapping a day adds it as a light full-body day; tapping again removes it; always sorted', () => {
    let p = togglePriorDay(null, 3);
    p = togglePriorDay(p, 0);
    expect(p).toEqual([d(0), d(3)]);
    expect(togglePriorDay(p, 3)).toEqual([d(0)]);
  });

  it('the type changes on a marked day only', () => {
    expect(setPriorType([d(2)], 2, 'push')).toEqual([d(2, 'push')]);
    expect(setPriorType([d(2)], 4, 'legs')).toEqual([d(2)]);
  });

  it('Heavy flips on a marked day, and marks the day (full body) if it was empty', () => {
    expect(togglePriorHeavy([d(2, 'pull')], 2)).toEqual([d(2, 'pull', true)]);
    expect(togglePriorHeavy([d(2, 'pull', true)], 2)).toEqual([d(2, 'pull')]);
    expect(togglePriorHeavy(null, 5)).toEqual([d(5, 'full', true)]);
  });

  it('nothing marked → null (same as skip)', () => {
    expect(finalizePrior([])).toBeNull();
    expect(finalizePrior(null)).toBeNull();
    expect(finalizePrior([d(1, 'legs', true)])).toEqual([d(1, 'legs', true)]);
  });
});

describe('analytics: onboarding_prior_lifting', () => {
  it('entered with counts by type', () => {
    expect(priorLiftingProps([d(0, 'legs', true), d(3, 'push'), d(5, 'push', true)]))
      .toEqual({ entered: true, days: 3, heavyDays: 2, legs: 1, push: 2, pull: 0, full: 0 });
  });
  it('skipped / nothing marked', () => {
    const none = { entered: false, days: 0, heavyDays: 0, legs: 0, push: 0, pull: 0, full: 0 };
    expect(priorLiftingProps(null)).toEqual(none);
    expect(priorLiftingProps([])).toEqual(none);
  });
});

describe('copy', () => {
  const SPORTS: Sport[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];

  it('subtitle uses the athlete’s own session word, never a hard-coded one', () => {
    for (const sp of SPORTS) expect(priorSubtitle(sp)).toContain(SESSION_WORD[sp]);
    expect(priorSubtitle(null)).not.toMatch(/sparring|rolling|wrestling|\bring\b/i);
  });

  it('summary counts days and heavy days', () => {
    expect(priorSummary(null)).toBe('');
    expect(priorSummary([d(0, 'legs', true)])).toBe('1 lifting day · 1 heavy');
    expect(priorSummary([d(0), d(2, 'push', true), d(4, 'pull', true)])).toBe('3 lifting days · 2 heavy');
    expect(priorSummary([d(0)])).toBe('1 lifting day');
  });

  it('VoiceOver labels say the state and the action', () => {
    expect(priorRowLabel('Mon', undefined)).toBe('Mon: no lifting. Tap to add');
    expect(priorRowLabel('Wed', d(2, 'push', true))).toBe('Wed: push, heavy. Tap to remove');
    expect(priorRowLabel('Fri', d(4, 'full'))).toBe('Fri: full body. Tap to remove');
  });
});

it('the Heavy hint explains the switch without a sport word or a body part', () => {
  expect(HEAVY_HINT).toBe('Heavy = your main lifts for that day, close to your limit. Leave it off for light or technique days.');
  expect(HEAVY_HINT).not.toMatch(/sparring|rolling|wrestling|legs/i);
});
