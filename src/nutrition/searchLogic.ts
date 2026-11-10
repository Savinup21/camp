// Pure food-search helpers (offline matching, merging). Tested; no I/O.
import type { Food } from './types';

/** App-side copy of the server's query hygiene (supabase/functions/_shared/fdc.ts → cleanQuery). Same rules. */
export function cleanQuery(q: string): string | null {
  const t = q.toLowerCase().replace(/[^\p{L}\p{N}\s'%-]/gu, ' ').replace(/\s+/g, ' ').trim();
  return t.length >= 2 && t.length <= 80 ? t : null;
}

/** Offline match: every query word appears in the name or brand (any order, prefix-friendly). */
export function matchLocal(foods: readonly Food[], query: string, limit = 25): Food[] {
  const words = (cleanQuery(query) ?? '').split(' ').filter(Boolean);
  if (words.length === 0) return [];
  return foods.filter((f) => {
    const hay = `${f.name} ${f.brand ?? ''}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  }).slice(0, limit);
}

/** Server results first, then anything cached locally that matches and wasn't returned. No duplicates. */
export function mergeResults(remote: readonly Food[], local: readonly Food[], limit = 30): Food[] {
  const seen = new Set(remote.map((f) => f.key));
  return [...remote, ...local.filter((f) => !seen.has(f.key))].slice(0, limit);
}

/** Server payload → Food (drops anything malformed). */
export function parseFoods(items: unknown): Food[] {
  if (!Array.isArray(items)) return [];
  return items.flatMap((x): Food[] => {
    if (typeof x !== 'object' || x === null) return [];
    const f = x as Partial<Food>;
    const p = f.per100;
    const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    if (typeof f.key !== 'string' || typeof f.name !== 'string' || typeof f.sourceId !== 'string') return [];
    if (!p || !num(p.kcal) || !num(p.protein) || !num(p.carbs) || !num(p.fat)) return [];
    const serving = f.serving && num(f.serving.grams) && f.serving.grams > 0 && typeof f.serving.label === 'string' ? f.serving : undefined;
    return [{
      key: f.key, source: f.source === 'barcode' ? 'barcode' : 'usda', sourceId: f.sourceId, name: f.name, ...(typeof f.brand === 'string' && f.brand ? { brand: f.brand } : {}),
      per100: { kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat }, ...(serving ? { serving } : {}),
    }];
  });
}
