// Real FoodData Central responses (captured 2026-11-09, trimmed to the fields we use).
import fixture from './fdc-rice.json';
import { cleanQuery, normalizeFood, normalizeSearch, tidyName, type FdcFood } from '../../supabase/functions/_shared/fdc';

const generic = fixture.generic as FdcFood[];
const branded = fixture.branded as FdcFood[];

describe('FoodData Central → Food', () => {
  it('normalises real generic + branded results, generic first, no duplicates', () => {
    const out = normalizeSearch([...branded, ...generic]);
    expect(out[0]).toMatchObject({ key: `usda:${generic[0].fdcId}`, source: 'usda', name: 'Rice, white, puffed' });
    expect(out.findIndex((f) => f.brand)).toBeGreaterThanOrEqual(generic.length);
    const keys = out.map((f) => `${f.name}|${f.brand ?? ''}`.toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
    for (const f of out) {
      expect(f.per100.kcal).toBeGreaterThan(0);
      expect(f.per100.kcal).toBeLessThanOrEqual(950);
    }
  });

  it('energy falls back: 1008 → Atwater (2047/2048) → 4/4/9', () => {
    expect(normalizeFood(generic[0])!.per100.kcal).toBe(371); // only 2047 present
    expect(normalizeFood(generic[3])!.per100).toEqual({ kcal: 97, protein: 2, carbs: 21.1, fat: 0.2 });
    const computed = normalizeFood({ fdcId: 1, description: 'x', foodNutrients: [{ nutrientId: 1003, value: 10 }, { nutrientId: 1005, value: 10 }, { nutrientId: 1004, value: 10 }] });
    expect(computed!.per100.kcal).toBe(170);
    const kj = normalizeFood({ fdcId: 2, description: 'y', foodNutrients: [{ nutrientId: 1008, value: 418.4, unitName: 'kJ' }, { nutrientId: 1003, value: 1 }] });
    expect(kj!.per100.kcal).toBe(100);
    const byNumber = normalizeFood({ fdcId: 3, description: 'z', foodNutrients: [{ nutrientNumber: '203', value: 5 }, { nutrientNumber: '208', value: 50 }] });
    expect(byNumber!.per100).toEqual({ kcal: 50, protein: 5, carbs: 0, fat: 0 });
  });

  it('serving from branded label; brand tidied', () => {
    const f = normalizeFood({ fdcId: 9, description: 'CHICKEN BREAST', brandOwner: 'GIANT EAGLE, INC.', servingSize: 284, servingSizeUnit: 'g', householdServingFullText: '1 CHICKEN BREAST', foodNutrients: [{ nutrientId: 1003, value: 20.4 }, { nutrientId: 1008, value: 165 }] })!;
    expect(f).toMatchObject({ name: 'Chicken Breast', brand: 'Giant Eagle, Inc.', serving: { grams: 284, label: '1 Chicken Breast' } });
    expect(normalizeFood({ fdcId: 10, description: 'Milk', servingSize: 240, servingSizeUnit: 'MLT', foodNutrients: [{ nutrientId: 1003, value: 3.4 }] })!.serving).toEqual({ grams: 240, label: '240 ml' });
    expect(normalizeFood({ fdcId: 11, description: 'Bar', servingSize: 2, servingSizeUnit: 'oz', foodNutrients: [{ nutrientId: 1003, value: 3 }] })!.serving).toBeUndefined();
  });

  it('drops junk', () => {
    expect(normalizeFood({ fdcId: 1, description: '', foodNutrients: [{ nutrientId: 1003, value: 1 }] })).toBeNull();
    expect(normalizeFood({ fdcId: 1, description: 'no macros', foodNutrients: [{ nutrientId: 1008, value: 100 }] })).toBeNull();
    expect(normalizeFood({ fdcId: 1, description: 'impossible', foodNutrients: [{ nutrientId: 1003, value: 140 }] })).toBeNull();
    expect(normalizeFood({ fdcId: 1, description: 'negative', foodNutrients: [{ nutrientId: 1003, value: -3 }, { nutrientId: 1004, value: 2 }] })!.per100.protein).toBe(0);
    expect(normalizeFood({ fdcId: Number.NaN, description: 'x', foodNutrients: [] })).toBeNull();
  });

  it('names and queries', () => {
    expect(tidyName('  WHITE   RICE ')).toBe('White Rice');
    expect(tidyName('Rice, white, cooked')).toBe('Rice, white, cooked');
    expect(cleanQuery('  Chicken   BREAST!! ')).toBe('chicken breast');
    expect(cleanQuery('a')).toBeNull();
    expect(cleanQuery('x'.repeat(81))).toBeNull();
    expect(cleanQuery('crème brûlée')).toBe('crème brûlée');
  });
});
