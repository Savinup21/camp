import { fitLayout, layoutCheck, layoutLabel, layoutOptions } from '../../src/state/layout';

describe('weekly layout helpers', () => {
  it('options per split, with Camp picks and Rest first', () => {
    expect(layoutOptions('ppl').map((o) => o.label)).toEqual(['Camp picks', 'Rest', 'Push', 'Pull', 'Legs', 'Recovery']);
    expect(layoutOptions('full_body').map((o) => o.label)).toEqual(['Camp picks', 'Rest', 'Full body', 'Power', 'Recovery']);
  });

  it('labels a day', () => {
    expect(layoutLabel(undefined, 'ppl')).toBe('Camp picks');
    expect(layoutLabel('rest', 'ppl')).toBe('Rest');
    expect(layoutLabel({ kind: 'upper', variant: 'pull' }, 'ppl')).toBe('Pull');
    expect(layoutLabel({ kind: 'lower' }, 'upper_lower')).toBe('Lower');
  });

  it('changing split drops pins the new split does not have; rest days stay', () => {
    expect(fitLayout({ 0: { kind: 'upper', variant: 'push' }, 1: { kind: 'lower' }, 2: 'rest', 3: { kind: 'lower_light' } }, 'ppl'))
      .toEqual({ 0: { kind: 'upper', variant: 'push' }, 1: { kind: 'lower' }, 2: 'rest' });
    expect(fitLayout({ 0: { kind: 'upper', variant: 'push' } }, 'upper_lower')).toEqual({});
  });

  it('asks before changing lifting days: more pins than days, or too few days left after rest', () => {
    expect(layoutCheck({ 0: { kind: 'lower' }, 2: { kind: 'upper' } }, 3)).toBeNull();
    expect(layoutCheck({ 0: { kind: 'lower' }, 1: { kind: 'upper' }, 3: { kind: 'lower' }, 5: { kind: 'upper' } }, 3)).toEqual({ change: 'raise', to: 4 });
    expect(layoutCheck({ 0: 'rest', 1: 'rest', 2: 'rest', 3: 'rest', 4: 'rest' }, 3)).toEqual({ change: 'lower', to: 2 });
    expect(layoutCheck({ 0: 'rest', 1: 'rest', 2: 'rest', 3: 'rest', 4: 'rest', 5: 'rest' }, 3)).toEqual({ change: 'impossible' });
    const seven = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, { kind: 'recovery' }]));
    expect(layoutCheck(seven, 3)).toEqual({ change: 'impossible' });
  });
});
