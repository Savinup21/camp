// USDA FoodData Central search → app Food items. Pure (no Deno/npm imports) so Jest tests it directly.
// FDC search results report nutrients per 100 g (per 100 ml for some liquids).

export interface FdcNutrient { nutrientId?: number; nutrientNumber?: string; value?: number; unitName?: string }
export interface FdcFood {
  fdcId: number; description?: string; dataType?: string; brandOwner?: string; brandName?: string;
  servingSize?: number; servingSizeUnit?: string; householdServingFullText?: string; foodNutrients?: FdcNutrient[];
}
export interface Per100 { kcal: number; protein: number; carbs: number; fat: number }
export interface FoodItem {
  key: string; source: 'usda'; sourceId: string; name: string; brand?: string; per100: Per100;
  serving?: { grams: number; label: string };
}

const ID = { kcal: 1008, kcalAtwaterSpecific: 2048, kcalAtwaterGeneral: 2047, protein: 1003, fat: 1004, carbs: 1005 } as const;
const NUM: Record<number, string> = { 1008: '208', 1003: '203', 1004: '204', 1005: '205' };
/** Generic foods first: they're what most people mean by "chicken breast" or "rice". */
const RANK: Record<string, number> = { Foundation: 0, 'SR Legacy': 1, 'Survey (FNDDS)': 2, Branded: 3 };

function nutrient(f: FdcFood, id: number): number | undefined {
  const n = (f.foodNutrients ?? []).find((x) => x.nutrientId === id || (NUM[id] !== undefined && x.nutrientNumber === NUM[id]));
  if (!n || typeof n.value !== 'number' || !Number.isFinite(n.value) || n.value < 0) return undefined;
  if (id !== ID.protein && id !== ID.fat && id !== ID.carbs && (n.unitName ?? 'KCAL').toUpperCase() === 'KJ') return n.value / 4.184;
  return n.value;
}

/** ALL-CAPS branded names → "Chicken Breast"; generic names keep their case. */
export function tidyName(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ');
  if (t !== t.toUpperCase()) return t;
  return t.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function normalizeFood(f: FdcFood): FoodItem | null {
  if (!Number.isFinite(f.fdcId) || !f.description) return null;
  const protein = nutrient(f, ID.protein);
  const fat = nutrient(f, ID.fat);
  const carbs = nutrient(f, ID.carbs);
  if (protein === undefined && fat === undefined && carbs === undefined) return null;
  const p = protein ?? 0;
  const fa = fat ?? 0;
  const c = carbs ?? 0;
  const kcal = nutrient(f, ID.kcal) ?? nutrient(f, ID.kcalAtwaterSpecific) ?? nutrient(f, ID.kcalAtwaterGeneral) ?? p * 4 + c * 4 + fa * 9;
  // Per-100 g sanity: nothing is denser than pure fat (~900 kcal) or has > 100 g of a macro.
  if (kcal > 950 || p > 100 || fa > 100 || c > 100) return null;
  const unit = (f.servingSizeUnit ?? '').toLowerCase();
  const size = f.servingSize;
  const serving = typeof size === 'number' && size > 0 && size <= 2000 && (unit === 'g' || unit === 'grm' || unit === 'ml' || unit === 'mlt')
    ? { grams: r1(size), label: tidyName(f.householdServingFullText?.trim() || `${r1(size)} ${unit.startsWith('m') ? 'ml' : 'g'}`) }
    : undefined;
  const brand = (f.brandName || f.brandOwner || '').trim();
  return {
    key: `usda:${f.fdcId}`, source: 'usda', sourceId: String(f.fdcId), name: tidyName(f.description),
    ...(brand ? { brand: tidyName(brand) } : {}),
    per100: { kcal: Math.round(kcal), protein: r1(p), carbs: r1(c), fat: r1(fa) },
    ...(serving ? { serving } : {}),
  };
}

/** Normalise, drop junk and duplicates, generic foods first (stable within each group). */
export function normalizeSearch(foods: readonly FdcFood[], limit = 25): FoodItem[] {
  const seen = new Set<string>();
  return foods
    .map((f, i) => ({ f, i, item: normalizeFood(f) }))
    .filter((x): x is { f: FdcFood; i: number; item: FoodItem } => x.item !== null)
    .sort((a, b) => (RANK[a.f.dataType ?? ''] ?? 4) - (RANK[b.f.dataType ?? ''] ?? 4) || a.i - b.i)
    .map((x) => x.item)
    .filter((item) => {
      const k = `${item.name.toLowerCase()}|${(item.brand ?? '').toLowerCase()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, limit);
}

/** Query hygiene shared by the server and the app's offline cache key. */
export function cleanQuery(q: string): string | null {
  const t = q.toLowerCase().replace(/[^\p{L}\p{N}\s'%-]/gu, ' ').replace(/\s+/g, ' ').trim();
  return t.length >= 2 && t.length <= 80 ? t : null;
}
