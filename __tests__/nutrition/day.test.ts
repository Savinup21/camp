import { addDays, say } from '../../src/engine';
import { fill, fromKg, mealForHour, nutritionDay, rangeWord, toKg } from '../../src/nutrition/day';
import type { FoodEntry } from '../../src/nutrition/types';
import type { PlanData } from '../../src/state/planCore';
import { BOXER, BOXER_SPORT, WEEK_START } from '../engine/fixtures';

const base: PlanData & { food: FoodEntry[] } = {
  profile: { ...BOXER, planStartDate: WEEK_START, bodyweightKg: 70 }, sport: BOXER_SPORT, camp: null, overrides: [], logs: [],
  checkIns: [], forceOriginal: [], food: [],
};
const e = (id: string, date: string, meal: FoodEntry['meal'], kcal: number): FoodEntry =>
  ({ id, date, meal, name: id, source: 'custom', grams: 100, kcal, proteinG: 10, carbsG: 20, fatG: 5, loggedAt: `${date}T12:00:00.000Z` });

describe('nutritionDay', () => {
  it('groups by meal, totals, and sizes the range to that day’s training (same plan as the Week tab)', () => {
    const tue = addDays(WEEK_START, 1); // BOXER_SPORT: Tuesday is hard sparring
    const d = nutritionDay({ ...base, food: [e('a', tue, 'lunch', 500), e('b', tue, 'snack', 200), e('c', WEEK_START, 'lunch', 999)] }, tue, WEEK_START);
    expect(d.load).toBe('hard');
    expect(d.totals).toEqual({ kcal: 700, protein: 20, carbs: 40, fat: 10 });
    expect(d.meals.map((m) => [m.meal, m.entries.length])).toEqual([['breakfast', 0], ['lunch', 1], ['dinner', 0], ['snack', 1]]);
    expect(say(d.range!.why)).toContain('Hard training');
  });
  it('a quiet day gets a lower range; no body weight → totals only', () => {
    const fri = addDays(WEEK_START, 4); // no sparring on Friday
    const quiet = nutritionDay(base, fri, WEEK_START);
    const hard = nutritionDay(base, addDays(WEEK_START, 1), WEEK_START);
    expect(['rest', 'light', 'moderate']).toContain(quiet.load);
    expect(quiet.range!.carbs.max).toBeLessThan(hard.range!.carbs.max);
    expect(nutritionDay({ ...base, profile: { ...base.profile!, bodyweightKg: undefined } }, fri, WEEK_START).range).toBeNull();
  });
  it('tomorrow can be logged ahead, even when it is next week (Sunday → Monday)', () => {
    const sun = addDays(WEEK_START, 6);
    const mon = addDays(WEEK_START, 7);
    const d = nutritionDay({ ...base, food: [e('ahead', mon, 'breakfast', 450)] }, mon, sun);
    expect(d.totals.kcal).toBe(450);
    expect(d.meals[0].entries.map((x) => x.id)).toEqual(['ahead']);
    expect(d.range).not.toBeNull();
  });
});

describe('helpers', () => {
  it('meal by hour', () => {
    expect([6, 12, 18, 23, 2].map(mealForHour)).toEqual(['breakfast', 'lunch', 'dinner', 'snack', 'snack']);
  });
  it('bars fill but never go red; words are neutral', () => {
    expect(fill(50, { min: 80, max: 100 })).toBe(0.5);
    expect(fill(150, { min: 80, max: 100 })).toBe(1);
    expect(fill(10, null)).toBe(0);
    expect(fill(10, { min: 0, max: 0 })).toBe(0);
    expect([rangeWord(70, { min: 80, max: 100 }), rangeWord(90, { min: 80, max: 100 }), rangeWord(120, { min: 80, max: 100 })]).toEqual(['below', 'in range', 'above']);
  });
  it('kg ↔ lb', () => {
    expect(toKg(154, 'lb')).toBe(69.85);
    expect(fromKg(69.85, 'lb')).toBe(154); // reads back exactly (was 154.1 with 1-decimal kg)
    expect(toKg(70, 'kg')).toBe(70);
    expect(fromKg(70, 'kg')).toBe(70);
  });
});
