import { dayLoad, fuelRange, portion, say, sumTotals, type PlannedSession, type SportSession } from '../../src/engine';

const lift = (kind: PlannedSession['kind']) => ({ kind }) as PlannedSession;
const s = (weekday: SportSession['weekday'], intensity: SportSession['intensity']): SportSession => ({ id: `${weekday}${intensity}`, weekday, intensity, timeOfDay: 'pm' });

describe('dayLoad', () => {
  it.each([
    ['nothing on', null, [], 'rest'],
    ['recovery lift only', lift('recovery'), [], 'light'],
    ['technical class only', null, [s(1, 'technical')], 'light'],
    ['varies class only', null, [s(1, 'varies')], 'light'],
    ['moderate class only', null, [s(1, 'moderate')], 'moderate'],
    ['lifting only', lift('lower'), [], 'moderate'],
    ['hard sparring only', null, [s(1, 'hard')], 'hard'],
    ['lifting + technical class', lift('upper'), [s(1, 'technical')], 'hard'],
    ['recovery + moderate class', lift('recovery'), [s(1, 'moderate')], 'moderate'],
    ['other day sport ignored', lift('power'), [s(3, 'hard')], 'moderate'],
  ] as const)('%s → %s', (_n, l, sport, want) => {
    expect(dayLoad(1, l, sport)).toBe(want);
  });
});

describe('fuelRange', () => {
  it('scales with body weight; only carbs move with the load', () => {
    const rest = fuelRange(70, 'rest')!;
    const hard = fuelRange(70, 'hard')!;
    expect(rest.protein).toEqual({ min: 110, max: 155 });
    expect(rest.fat).toEqual({ min: 55, max: 85 });
    expect(rest.carbs).toEqual({ min: 210, max: 350 });
    expect(hard.carbs).toEqual({ min: 420, max: 700 });
    expect(hard.protein).toEqual(rest.protein);
    expect(rest.kcal).toEqual({ min: 1800, max: 2800 }); // 110·4 + 210·4 + 55·9 = 1775 → 1800; 155·4 + 350·4 + 85·9 = 2785 → 2800
    expect(say(hard.why)).toBe('Hard training today — carbs are up to fuel it and recover.');
  });
  it('never goes below the rest-day range (no deficit mode exists)', () => {
    for (const load of ['light', 'moderate', 'hard'] as const) {
      const r = fuelRange(80, load)!;
      const rest = fuelRange(80, 'rest')!;
      expect(r.kcal.min).toBeGreaterThanOrEqual(rest.kcal.min);
      expect(r.carbs.min).toBeGreaterThanOrEqual(rest.carbs.min);
      expect(say(r.why)).not.toMatch(/cut|lose|deficit|weigh|less/i);
    }
  });
  it('no usable weight → null (totals only)', () => {
    expect(fuelRange(undefined, 'rest')).toBeNull();
    expect(fuelRange(Number.NaN, 'rest')).toBeNull();
    expect(fuelRange(20, 'rest')).toBeNull();
    expect(fuelRange(250, 'hard')).toBeNull();
    expect(fuelRange(30, 'light')).not.toBeNull();
  });
  it('is deterministic', () => expect(fuelRange(72.5, 'moderate')).toEqual(fuelRange(72.5, 'moderate')));
});

describe('portion + totals', () => {
  it('scales per-100 g values and sums entries', () => {
    const chicken = { kcal: 165, protein: 31, carbs: 0, fat: 3.6 };
    expect(portion(chicken, 150)).toEqual({ kcal: 248, protein: 46.5, carbs: 0, fat: 5.4 });
    expect(portion(chicken, -10)).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
    expect(sumTotals([{ kcal: 248, proteinG: 46.5, carbsG: 0, fatG: 5.4 }, { kcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3 }]))
      .toEqual({ kcal: 378, protein: 49, carbs: 28, fat: 6 });
    expect(sumTotals([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});
