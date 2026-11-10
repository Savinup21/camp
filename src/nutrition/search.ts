// Food search: online through the `food-search` Edge Function (USDA FoodData Central, key stays server-side),
// offline from foods searched or logged before. Results are cached locally as they arrive.
import { analyticsId } from '../analytics/track';
import { getDb } from '../db/client';
import { cacheFoods, getCachedFoods, getSearch, recentFoods, saveSearch } from '../db/repos';
import { supabase } from '../sync/supabase';
import { cleanQuery, matchLocal, mergeResults, parseFoods } from './searchLogic';
import type { Food } from './types';

export interface SearchResult { foods: Food[]; offline: boolean }

async function local(query: string): Promise<Food[]> {
  const db = await getDb();
  const saved = await getSearch(db, query);
  const fromSaved = saved ? await getCachedFoods(db, saved.keys) : [];
  return mergeResults(fromSaved, matchLocal(await recentFoods(db, 500), query));
}

export async function searchFoods(raw: string): Promise<SearchResult> {
  const query = cleanQuery(raw);
  if (!query) return { foods: [], offline: false };
  if (!supabase) return { foods: await local(query), offline: true };
  try {
    const { data, error } = await supabase.functions.invoke('food-search', {
      method: 'POST', body: { q: query }, headers: { 'x-install-id': await analyticsId() },
    });
    if (error) throw error;
    const foods = parseFoods((data as { items?: unknown } | null)?.items);
    const db = await getDb();
    await cacheFoods(db, foods);
    await saveSearch(db, query, foods.map((f) => f.key));
    return { foods: mergeResults(foods, matchLocal(await recentFoods(db, 500), query)), offline: false };
  } catch {
    return { foods: await local(query), offline: true };
  }
}
