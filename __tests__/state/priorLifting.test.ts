// "Do you lift already?" (shadow brief §4): pure grid logic + copy. Diagnostic only — see plannerIsolation.test.ts.
import type { Sport } from '../../src/engine';
import { SESSION_WORD } from '../../src/engine/copy';
import {
  finalizePrior, priorLiftingProps, priorRowLabel, priorSubtitle, priorSummary, togglePriorDay, togglePriorHeavy,
} from '../../src/state/priorLifting';

describe('grid edits', () => {
  it('tapping a day adds it (light), tapping again removes it; always sorted', () => {
    let p = togglePriorDay(null, 3);
    p = togglePriorDay(p, 0);
    expect(p).toEqual([{ day: 0, heavyLegs: false }, { day: 3, heavyLegs: false }]);
    expect(togglePriorDay(p, 3)).toEqual([{ day: 0, heavyLegs: false }]);
  });

  it('heavy legs flips on a marked day, and marks the day if it was empty', () => {
    expect(togglePriorHeavy([{ day: 2, heavyLegs: false }], 2)).toEqual([{ day: 2, heavyLegs: true }]);
    expect(togglePriorHeavy([{ day: 2, heavyLegs: true }], 2)).toEqual([{ day: 2, heavyLegs: false }]);
    expect(togglePriorHeavy(null, 5)).toEqual([{ day: 5, heavyLegs: true }]);
  });

  it('nothing marked → null (same as skip)', () => {
    expect(finalizePrior([])).toBeNull();
    expect(finalizePrior(null)).toBeNull();
    expect(finalizePrior([{ day: 1, heavyLegs: true }])).toEqual([{ day: 1, heavyLegs: true }]);
  });
});

describe('analytics: onboarding_prior_lifting', () => {
  it('entered with counts', () => {
    expect(priorLiftingProps([{ day: 0, heavyLegs: true }, { day: 3, heavyLegs: false }])).toEqual({ entered: true, days: 2, heavyLegDays: 1 });
  });
  it('skipped / nothing marked', () => {
    expect(priorLiftingProps(null)).toEqual({ entered: false, days: 0, heavyLegDays: 0 });
    expect(priorLiftingProps([])).toEqual({ entered: false, days: 0, heavyLegDays: 0 });
  });
});

describe('copy', () => {
  const SPORTS: Sport[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];

  it('subtitle uses the athlete’s own session word, never a hard-coded one', () => {
    for (const sp of SPORTS) expect(priorSubtitle(sp)).toContain(SESSION_WORD[sp]);
    expect(priorSubtitle(null)).not.toMatch(/sparring|rolling|wrestling|\bring\b/i);
  });

  it('summary counts days and heavy-leg days', () => {
    expect(priorSummary(null)).toBe('');
    expect(priorSummary([{ day: 0, heavyLegs: true }])).toBe('1 lifting day · 1 with heavy legs');
    expect(priorSummary([{ day: 0, heavyLegs: false }, { day: 2, heavyLegs: true }, { day: 4, heavyLegs: true }])).toBe('3 lifting days · 2 with heavy legs');
    expect(priorSummary([{ day: 0, heavyLegs: false }])).toBe('1 lifting day');
  });

  it('VoiceOver labels say the state and the action', () => {
    expect(priorRowLabel('Mon', undefined)).toBe('Mon: no lifting. Tap to add');
    expect(priorRowLabel('Wed', { day: 2, heavyLegs: false })).toBe('Wed: lifting. Tap to remove');
    expect(priorRowLabel('Fri', { day: 4, heavyLegs: true })).toBe('Fri: lifting, heavy legs. Tap to remove');
  });
});
