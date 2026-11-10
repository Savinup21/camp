// Nutrition storage (v6), sync, deletion and offline search helpers.
import * as repo from '../../src/db/repos';
import { migrate, ALL_TABLES } from '../../src/db/schema';
import { LOCAL_ONLY_TABLES, SYNC_TABLES } from '../../src/sync/engine';
import { cleanQuery as appClean, matchLocal, mergeResults, parseFoods } from '../../src/nutrition/searchLogic';
import { cleanQuery as serverClean } from '../../supabase/functions/_shared/fdc';
import type { Food, FoodEntry } from '../../src/nutrition/types';
import { memoryDb } from '../db/sqljs';

const rice: Food = { key: 'usda:1', source: 'usda', sourceId: '1', name: 'Rice, white, cooked', per100: { kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3 } };
const yog: Food = { key: 'usda:2', source: 'usda', sourceId: '2', name: 'Yogurt, Greek, plain', brand: 'Chobani', per100: { kcal: 61, protein: 10.3, carbs: 3.6, fat: 0.4 }, serving: { grams: 170, label: '1 cup' } };
const entry = (over: Partial<FoodEntry> = {}): FoodEntry => ({
  id: 'e1', date: '2026-11-09', meal: 'lunch', name: 'Rice, white, cooked', source: 'usda', sourceId: '1', grams: 200,
  kcal: 260, proteinG: 5.4, carbsG: 56.4, fatG: 0.6, loggedAt: '2026-11-09T12:00:00.000Z', ...over,
});

describe('food_entries (v6)', () => {
  it('saves, edits in place, soft-deletes and restores; reads by date range in logging order', async () => {
    const db = await memoryDb();
    await migrate(db);
    await repo.saveFoodEntry(db, entry());
    await repo.saveFoodEntry(db, entry({ id: 'e2', meal: 'snack', name: 'Greek yogurt', source: 'custom', sourceId: undefined, note: 'post-sparring', loggedAt: '2026-11-09T09:00:00.000Z' }));
    await repo.saveFoodEntry(db, entry({ id: 'e3', date: '2026-11-10' }));
    expect((await repo.getFoodEntries(db, '2026-11-09')).map((e) => e.id)).toEqual(['e2', 'e1']);
    expect((await repo.getFoodEntries(db, '2026-11-09'))[0]).toEqual(entry({ id: 'e2', meal: 'snack', name: 'Greek yogurt', source: 'custom', sourceId: undefined, note: 'post-sparring', loggedAt: '2026-11-09T09:00:00.000Z' }));
    await repo.saveFoodEntry(db, entry({ grams: 150, kcal: 195 }));
    expect((await repo.getFoodEntries(db, '2026-11-09')).find((e) => e.id === 'e1')?.kcal).toBe(195);
    await repo.deleteFoodEntry(db, 'e1');
    expect((await repo.getFoodEntries(db, '2026-11-09', '2026-11-10')).map((e) => e.id)).toEqual(['e2', 'e3']);
    await repo.restoreFoodEntry(db, 'e1');
    expect(await repo.getFoodEntries(db, '2026-11-09')).toHaveLength(2);
  });

  it('syncs food_entries; caches stay on the phone; wiped by delete-account', () => {
    expect(SYNC_TABLES.map((t) => t.name)).toContain('food_entries');
    expect(LOCAL_ONLY_TABLES).toEqual(expect.arrayContaining(['food_cache', 'food_search_cache']));
    expect(ALL_TABLES).toEqual(expect.arrayContaining(['food_entries', 'food_cache', 'food_search_cache']));
  });
});

describe('food cache (offline)', () => {
  it('recent foods newest first; cached searches come back in order', async () => {
    const db = await memoryDb();
    await migrate(db);
    await repo.cacheFoods(db, [rice, yog], '2026-11-09T10:00:00.000Z');
    await repo.touchFood(db, rice, '2026-11-09T11:00:00.000Z');
    expect((await repo.recentFoods(db)).map((f) => f.key)).toEqual(['usda:1', 'usda:2']);
    await repo.saveSearch(db, 'yogurt', ['usda:2', 'usda:missing']);
    const s = await repo.getSearch(db, 'yogurt');
    expect(await repo.getCachedFoods(db, s!.keys)).toEqual([yog]);
    expect(await repo.getCachedFoods(db, [])).toEqual([]);
    expect(await repo.getSearch(db, 'nope')).toBeNull();
  });
});

describe('search helpers', () => {
  it('offline match needs every word (name or brand), any order', () => {
    expect(matchLocal([rice, yog], 'greek chobani')).toEqual([yog]);
    expect(matchLocal([rice, yog], 'cooked rice')).toEqual([rice]);
    expect(matchLocal([rice, yog], 'x')).toEqual([]);
  });
  it('merge keeps server order, adds local extras once', () => {
    expect(mergeResults([yog], [rice, yog]).map((f) => f.key)).toEqual(['usda:2', 'usda:1']);
  });
  it('parseFoods drops malformed server items', () => {
    expect(parseFoods([yog, { ...rice, per100: { kcal: -1, protein: 1, carbs: 1, fat: 1 } }, { key: 3 }, null, { ...rice, serving: { grams: 0, label: 'x' } }]))
      .toEqual([yog, rice]);
    expect(parseFoods('nope')).toEqual([]);
  });
  it('app and server clean queries the same way', () => {
    for (const q of ['  Chicken   BREAST!! ', 'crème brûlée', 'a', '2% milk', "Ben & Jerry's"]) expect(appClean(q)).toBe(serverClean(q));
  });
});
