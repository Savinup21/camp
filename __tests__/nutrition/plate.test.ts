// Plates (Fuel, FormX port): draft items, scaling, logging as one meal, history, frequent meals, relog, week bars.
import type { FoodEntry } from '../../src/nutrition/types';
import {
  dayTitle, frequentMeals, groupMeals, historyByDay, itemsFromEntries, itemsFromPhoto, normalizeName, plateEntries, plateItem,
  plateRange, plateTotals, portionMax, relogEntries, scaleItem, swapAlternative, weekAverage, weekBars,
} from '../../src/nutrition/plate';
import { readEstimate } from '../../src/nutrition/photoLogic';
import { EMPTY_DRAFT, hasResumableDraft } from '../../src/state/plateDraftCore';

const ids = (p: string) => (n: number) => `${p}${n}`;
const e = (over: Partial<FoodEntry> & { id: string }): FoodEntry => ({
  date: '2026-12-23', meal: 'lunch', name: 'Rice', source: 'custom', grams: 200, kcal: 260, proteinG: 5, carbsG: 56, fatG: 1,
  loggedAt: '2026-12-23T12:00:00.000Z', ...over,
});

describe('draft items', () => {
  it('cleans numbers and keeps the starting values to scale from', () => {
    const i = plateItem('a', '  Chicken  ', { grams: 150.4, kcal: 247.6, proteinG: 46.04, carbsG: -1, fatG: 5.36 });
    expect(i).toMatchObject({ name: 'Chicken', grams: 150, kcal: 248, proteinG: 46, carbsG: 0, fatG: 5.4, source: 'custom' });
    expect(i.base).toEqual({ grams: 150, kcal: 248, proteinG: 46, carbsG: 0, fatG: 5.4 });
  });
  it('a new portion scales every macro from the base, not from the last edit (no drift)', () => {
    const i = plateItem('a', 'Rice', { grams: 200, kcal: 260, proteinG: 5, carbsG: 56, fatG: 1 });
    const half = scaleItem(i, 100);
    expect(half).toMatchObject({ grams: 100, kcal: 130, proteinG: 2.5, carbsG: 28, fatG: 0.5 });
    expect(scaleItem(scaleItem(half, 37), 200)).toMatchObject({ kcal: 260, proteinG: 5, carbsG: 56, fatG: 1 });
    expect(scaleItem(i, -20).grams).toBe(0);
  });
  it('a 0 g item keeps its numbers when the portion changes', () => {
    const i = plateItem('a', 'Sauce', { grams: 0, kcal: 80, proteinG: 0, carbsG: 4, fatG: 7 });
    expect(scaleItem(i, 50)).toMatchObject({ grams: 50, kcal: 80 });
  });
  it('slider runs to 3× the start, never under 500 g, on a 5 g step', () => {
    expect(portionMax(plateItem('a', 'x', { grams: 100, kcal: 1, proteinG: 0, carbsG: 0, fatG: 0 }))).toBe(500);
    expect(portionMax(plateItem('a', 'x', { grams: 251, kcal: 1, proteinG: 0, carbsG: 0, fatG: 0 }))).toBe(755);
  });
  it('photo estimates become items with their confidence; logged foods keep their source', () => {
    const p = itemsFromPhoto([{ name: 'Eggs', grams: 100, kcal: 150, proteinG: 13, carbsG: 1, fatG: 10, confidence: 'low' }], ids('p'));
    expect(p[0]).toMatchObject({ id: 'p0', source: 'photo', confidence: 'low' });
    const l = itemsFromEntries([e({ id: 'x', source: 'usda', sourceId: 'usda:1' })], ids('l'));
    expect(l[0]).toMatchObject({ id: 'l0', source: 'usda', sourceId: 'usda:1', grams: 200 });
    expect(plateTotals([...p, ...l])).toEqual({ kcal: 410, protein: 18, carbs: 57, fat: 11 });
  });
});

describe('logging a plate', () => {
  const items = [
    plateItem('a', 'Rice', { grams: 200, kcal: 260, proteinG: 5, carbsG: 56, fatG: 1 }, 'photo', { confidence: 'high' }),
    plateItem('b', '  ', { grams: 50, kcal: 50, proteinG: 0, carbsG: 0, fatG: 0 }),
    plateItem('c', 'Nothing', { grams: 0, kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }),
    plateItem('d', 'Chicken', { grams: 150, kcal: 248, proteinG: 46, carbsG: 0, fatG: 5 }),
  ];
  it('one entry per real item, sharing the plate id and the trimmed name', () => {
    const out = plateEntries(items, { date: '2026-12-23', meal: 'dinner', name: '  Rice bowl ', plateId: 'P', loggedAt: 'T', id: ids('e') });
    expect(out.map((x) => x.name)).toEqual(['Rice', 'Chicken']);
    expect(out.every((x) => x.plateId === 'P' && x.plateName === 'Rice bowl' && x.meal === 'dinner' && x.loggedAt === 'T')).toBe(true);
    expect(out[0]).toMatchObject({ source: 'photo', kcal: 260 });
    expect(out[0]).not.toHaveProperty('confidence');
    expect(out[0]).not.toHaveProperty('base');
  });
  it('no name → no plateName; names are capped at 80', () => {
    expect(plateEntries(items, { date: 'd', meal: 'lunch', plateId: 'P', loggedAt: 'T', id: ids('e') })[0]).not.toHaveProperty('plateName');
    expect(plateEntries(items, { date: 'd', meal: 'lunch', name: 'x'.repeat(120), plateId: 'P', loggedAt: 'T', id: ids('e') })[0]!.plateName).toHaveLength(80);
  });
});

describe('meal history', () => {
  const food = [
    e({ id: '1', plateId: 'A', plateName: 'Burrito bowl', name: 'Rice', loggedAt: '2026-12-23T12:00:00Z' }),
    e({ id: '2', plateId: 'A', plateName: 'Burrito bowl', name: 'Beans', kcal: 120, loggedAt: '2026-12-23T12:00:00Z' }),
    e({ id: '3', name: 'Banana', kcal: 105, meal: 'snack', loggedAt: '2026-12-23T15:00:00Z' }),
    e({ id: '4', plateId: 'B', name: 'Eggs', kcal: 150, date: '2026-12-22', meal: 'breakfast', loggedAt: '2026-12-22T08:00:00Z' }),
    e({ id: '5', plateId: 'B', name: 'Toast', kcal: 80, date: '2026-12-22', meal: 'breakfast', loggedAt: '2026-12-22T08:00:00Z' }),
    e({ id: '6', plateId: 'B', name: 'Juice', kcal: 110, date: '2026-12-22', meal: 'breakfast', loggedAt: '2026-12-22T08:00:00Z' }),
    e({ id: '7', plateId: 'C', name: 'Oats', date: '2026-12-21', loggedAt: '2026-12-21T07:00:00Z' }),
    e({ id: '8', plateId: 'C', name: 'Milk', date: '2026-12-21', loggedAt: '2026-12-21T07:00:00Z' }),
    e({ id: '9', name: 'Old', date: '2026-09-01', loggedAt: '2026-09-01T07:00:00Z' }),
  ];
  const groups = groupMeals(food);
  it('a plate is one meal; a single food is its own; newest first', () => {
    expect(groups.map((g) => g.key)).toEqual(['3', 'A', 'B', 'C', '9']);
    expect(groups[1]).toMatchObject({ name: 'Burrito bowl', totals: { kcal: 380 } });
    expect(groups[1]!.entries.map((x) => x.id)).toEqual(['1', '2']);
    expect(groups[0]!.name).toBe('Banana');
  });
  it('unnamed plates are named after their foods', () => {
    expect(groups.find((g) => g.key === 'B')!.name).toBe('Eggs, Toast +1');
    expect(groups.find((g) => g.key === 'C')!.name).toBe('Oats & Milk');
  });
  it('by day, newest day first, inside the window', () => {
    const days = historyByDay(groups, '2026-12-23', 60);
    expect(days.map((d) => d.date)).toEqual(['2026-12-23', '2026-12-22', '2026-12-21']);
    expect(days[0]).toMatchObject({ kcal: 485 });
    expect(historyByDay(groups, '2026-12-23', 200).map((d) => d.date)).toContain('2026-09-01');
  });
  it('day titles', () => {
    const f = (d: string) => `F:${d}`;
    expect(dayTitle('2026-12-23', '2026-12-23', f)).toBe('Today');
    expect(dayTitle('2026-12-22', '2026-12-23', f)).toBe('Yesterday');
    expect(dayTitle('2026-12-24', '2026-12-23', f)).toBe('Tomorrow');
    expect(dayTitle('2026-12-01', '2026-12-23', f)).toBe('F:2026-12-01');
  });
  it('a photo item marks the meal as an estimate', () => {
    expect(groupMeals([e({ id: 'p', source: 'photo' })])[0]!.photo).toBe(true);
  });
});

describe('frequent meals ("you eat these a lot")', () => {
  const mk = (id: string, date: string, name: string, at: string, kcal = 400) => e({ id, plateId: `P${id}`, plateName: name, name: 'x', date, loggedAt: at, kcal });
  const food = [
    mk('1', '2026-12-20', 'Chicken bowl', '2026-12-20T12:00:00Z', 500),
    mk('2', '2026-12-21', 'chicken  BOWL!', '2026-12-21T12:00:00Z', 550),
    mk('3', '2026-12-22', 'Chicken bowl', '2026-12-22T12:00:00Z', 600),
    mk('4', '2026-12-21', 'Oats', '2026-12-21T07:00:00Z'),
    mk('5', '2026-12-22', 'Oats', '2026-12-22T07:00:00Z'),
    mk('6', '2026-12-22', 'Once', '2026-12-22T09:00:00Z'),
    mk('7', '2026-08-01', 'Oats', '2026-08-01T07:00:00Z'),
    mk('8', '2026-12-24', 'Chicken bowl', '2026-12-24T12:00:00Z'),
  ];
  it('repeats only, most often first, latest version reused; outside the window and future days ignored', () => {
    const f = frequentMeals(groupMeals(food), '2026-12-23');
    expect(f.map((m) => [m.label, m.count, m.kcal])).toEqual([['Chicken bowl', 3, 600], ['Oats', 2, 400]]);
  });
  it('nothing repeated → empty (no nag)', () => {
    expect(frequentMeals(groupMeals([mk('1', '2026-12-22', 'A', '2026-12-22T00:00:00Z')]), '2026-12-23')).toEqual([]);
  });
  it('names normalise', () => {
    expect(normalizeName(' Chícken  Bowl! ')).toBe('chicken bowl');
  });
});

describe('log again', () => {
  it('fresh ids, new plate id, today and the new meal; name kept', () => {
    const g = groupMeals([e({ id: '1', plateId: 'A', plateName: 'Bowl' }), e({ id: '2', plateId: 'A', plateName: 'Bowl' })])[0]!;
    const out = relogEntries(g, { date: '2026-12-24', meal: 'dinner', loggedAt: 'T2', id: ids('n'), plateId: 'Z' });
    expect(out.map((x) => [x.id, x.plateId, x.plateName, x.date, x.meal, x.loggedAt])).toEqual([
      ['n0', 'Z', 'Bowl', '2026-12-24', 'dinner', 'T2'], ['n1', 'Z', 'Bowl', '2026-12-24', 'dinner', 'T2'],
    ]);
  });
  it('a single food stays a single food', () => {
    const g = groupMeals([e({ id: '1' })])[0]!;
    expect(relogEntries(g, { date: 'd', meal: 'lunch', loggedAt: 'T', id: ids('n'), plateId: 'Z' })[0]).not.toHaveProperty('plateId');
  });
});

describe('weekly calories', () => {
  const food = [e({ id: '1', date: '2026-12-21', kcal: 2000 }), e({ id: '2', date: '2026-12-22', kcal: 2400 }), e({ id: '3', date: '2026-12-23', kcal: 900 })];
  it('Monday to Sunday; no target on future days; today flagged', () => {
    const bars = weekBars(food, '2026-12-21', '2026-12-23', () => 2500);
    expect(bars.map((b) => b.consumed)).toEqual([2000, 2400, 900, 0, 0, 0, 0]);
    expect(bars.map((b) => b.target)).toEqual([2500, 2500, 2500, null, null, null, null]);
    expect(bars.filter((b) => b.today).map((b) => b.date)).toEqual(['2026-12-23']);
  });
  it('average over logged days up to today; none → null', () => {
    expect(weekAverage(weekBars(food, '2026-12-21', '2026-12-23', () => null), '2026-12-23')).toBe(1767);
    expect(weekAverage(weekBars([], '2026-12-21', '2026-12-23', () => null), '2026-12-23')).toBeNull();
  });
});

describe('resume banner', () => {
  it('shows for a plate being estimated, a plate with items, or a failed estimate that can retry', () => {
    expect(hasResumableDraft(EMPTY_DRAFT)).toBe(false);
    expect(hasResumableDraft({ ...EMPTY_DRAFT, status: 'analyzing' })).toBe(true);
    expect(hasResumableDraft({ ...EMPTY_DRAFT, status: 'draft' })).toBe(false);
    expect(hasResumableDraft({ ...EMPTY_DRAFT, status: 'draft', items: [plateItem('a', 'x', { grams: 1, kcal: 1, proteinG: 0, carbsG: 0, fatG: 0 })] })).toBe(true);
    expect(hasResumableDraft({ ...EMPTY_DRAFT, status: 'error', hint: 'rice' })).toBe(true);
    expect(hasResumableDraft({ ...EMPTY_DRAFT, status: 'error' })).toBe(false);
  });
});

describe('photo estimate v2 on the plate', () => {
  const rice = {
    name: 'White rice', grams: 200, kcal: 260, proteinG: 5.4, carbsG: 56, fatG: 0.6, confidence: 'medium' as const,
    gramsLow: 150, gramsHigh: 300, portion: 'about 1 cup', cooking: 'boiled' as const, basis: 'usda' as const, sourceId: '168878',
    alternatives: [{ name: 'Brown rice', per100: { kcal: 123, protein: 2.7, carbs: 26, fat: 1 } }],
  };
  const oil = { name: 'Olive oil', grams: 10, kcal: 88, proteinG: 0, carbsG: 0, fatG: 10, confidence: 'low' as const, hidden: true, basis: 'estimate' as const };

  it('carries the detail; assumed items go last', () => {
    const [a, b] = itemsFromPhoto([oil, rice], ids('p'));
    expect(a!.name).toBe('White rice');
    expect(a!.estimate).toMatchObject({ low: 0.75, high: 1.5, portion: 'about 1 cup', cooking: 'boiled', basis: 'usda' });
    expect(b!.estimate).toMatchObject({ hidden: true, low: 1, high: 1, alternatives: [] });
  });
  it('swap → alternative’s values at the same portion; the old food becomes swappable back', () => {
    const [a] = itemsFromPhoto([rice], ids('p'));
    const s = swapAlternative(scaleItem(a!, 100), 0);
    expect(s).toMatchObject({ id: 'p0', name: 'Brown rice', grams: 100, kcal: 123, carbsG: 26 });
    expect(s.estimate!.basis).toBe('estimate');
    expect(s.estimate!.alternatives[0]).toEqual({ name: 'White rice', per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 } });
    const back = swapAlternative(s, 0);
    expect(back).toMatchObject({ name: 'White rice', kcal: 130 });
    expect(swapAlternative(a!, 5)).toBe(a);
    expect(swapAlternative(plateItem('x', 'Egg', { grams: 50, kcal: 70, proteinG: 6, carbsG: 0, fatG: 5 }), 0).name).toBe('Egg');
  });
  it('plate range follows portions; items without an estimate count as exact', () => {
    const items = [...itemsFromPhoto([rice], ids('p')), plateItem('m', 'Milk', { grams: 250, kcal: 160, proteinG: 8, carbsG: 12, fatG: 9 })];
    expect(plateRange(items)).toEqual({ low: 355, high: 550 });
    expect(plateRange([scaleItem(items[0]!, 100)])).toEqual({ low: 98, high: 195 });
  });
});

describe('readEstimate (server reply → app)', () => {
  it('keeps valid v2 fields, drops bad ones, reads a v1 reply', () => {
    const r = readEstimate({ mealName: ' Rice bowl ', items: [
      { name: 'Rice', grams: 200, kcal: 260, proteinG: 5, carbsG: 56, fatG: 1, confidence: 'high', gramsLow: 150, gramsHigh: 250, cooking: 'boiled', basis: 'usda',
        per100: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.5 }, alternatives: [{ name: 'Brown rice', per100: { kcal: 123, protein: 2.7, carbs: 26, fat: 1 } }, { name: 'bad' }] },
      { name: 'Odd', grams: 50, kcal: 70, proteinG: 1, carbsG: 1, fatG: 1, confidence: 'x', gramsLow: 80, gramsHigh: 20, cooking: 'nuked', basis: 'magic' },
      { name: 'Broken', grams: 'x' },
    ] })!;
    expect(r.mealName).toBe('Rice bowl');
    expect(r.items).toHaveLength(2);
    expect(r.items[0]).toMatchObject({ gramsLow: 150, cooking: 'boiled', basis: 'usda' });
    expect(r.items[0]!.alternatives).toHaveLength(1);
    expect(r.items[1]).toEqual({ name: 'Odd', grams: 50, kcal: 70, proteinG: 1, carbsG: 1, fatG: 1, confidence: 'low', basis: 'estimate' });
    expect(readEstimate({})).toBeNull();
    expect(readEstimate(null)).toBeNull();
  });
});
