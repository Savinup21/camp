// Pure photo-estimate helpers (no native modules) — tested. Mirrors the server's v2 item
// (supabase/functions/_shared/foodPhoto.ts): keep the two in step.
export type Confidence = 'low' | 'medium' | 'high';
export type Cooking = 'raw' | 'boiled' | 'steamed' | 'grilled' | 'baked' | 'roasted' | 'fried' | 'deep_fried' | 'sauteed';
/** label: read off visible packaging · usda: cross-checked against USDA's measured values · estimate: the model's. */
export type Basis = 'label' | 'usda' | 'estimate';
export interface Per100 { kcal: number; protein: number; carbs: number; fat: number }
export interface Alternative { name: string; per100: Per100 }

export interface PhotoItem {
  name: string; grams: number; kcal: number; proteinG: number; carbsG: number; fatG: number; confidence: Confidence;
  /** v2 fields — absent from an older server's answer. */
  gramsLow?: number; gramsHigh?: number; per100?: Per100; portion?: string; cooking?: Cooking; hidden?: boolean;
  basis?: Basis; sourceId?: string; alternatives?: Alternative[];
}

export interface PhotoEstimate { items: PhotoItem[]; mealName?: string }

const COOKING: readonly string[] = ['raw', 'boiled', 'steamed', 'grilled', 'baked', 'roasted', 'fried', 'deep_fried', 'sauteed'];
const r1 = (n: number) => Math.round(n * 10) / 10;
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isPer100 = (v: unknown): v is Per100 => typeof v === 'object' && v !== null && ['kcal', 'protein', 'carbs', 'fat'].every((k) => fin((v as Record<string, unknown>)[k]));

/** Server JSON → items the app trusts (the server already cleaned them; this guards against an old or odd reply). */
export function readEstimate(data: unknown): PhotoEstimate | null {
  const o = data as { items?: unknown; mealName?: unknown } | null;
  if (!o || !Array.isArray(o.items)) return null;
  const items: PhotoItem[] = [];
  for (const raw of o.items) {
    const x = raw as Record<string, unknown>;
    if (!x || typeof x.name !== 'string' || !fin(x.grams) || !fin(x.kcal) || !fin(x.proteinG) || !fin(x.carbsG) || !fin(x.fatG)) continue;
    const alts = Array.isArray(x.alternatives) ? x.alternatives.filter((a): a is Alternative => !!a && typeof (a as Alternative).name === 'string' && isPer100((a as Alternative).per100)).slice(0, 3) : [];
    items.push({
      name: x.name.slice(0, 60), grams: x.grams, kcal: x.kcal, proteinG: x.proteinG, carbsG: x.carbsG, fatG: x.fatG,
      confidence: x.confidence === 'high' || x.confidence === 'medium' ? x.confidence : 'low',
      ...(fin(x.gramsLow) && fin(x.gramsHigh) && x.gramsLow <= x.grams && x.gramsHigh >= x.grams ? { gramsLow: x.gramsLow, gramsHigh: x.gramsHigh } : {}),
      ...(isPer100(x.per100) ? { per100: x.per100 } : {}),
      ...(typeof x.portion === 'string' && x.portion ? { portion: x.portion.slice(0, 40) } : {}),
      ...(typeof x.cooking === 'string' && COOKING.includes(x.cooking) ? { cooking: x.cooking as Cooking } : {}),
      ...(x.hidden === true ? { hidden: true } : {}),
      ...(x.basis === 'label' || x.basis === 'usda' ? { basis: x.basis } : { basis: 'estimate' as const }),
      ...(typeof x.sourceId === 'string' ? { sourceId: x.sourceId } : {}),
      ...(alts.length ? { alternatives: alts } : {}),
    });
  }
  const mealName = typeof o.mealName === 'string' && o.mealName.trim() ? o.mealName.trim().slice(0, 40) : undefined;
  return { items, ...(mealName ? { mealName } : {}) };
}

/** Scale an estimate to a new portion (the athlete corrects grams; macros follow). */
export function rescale(item: PhotoItem, grams: number): PhotoItem {
  const k = item.grams > 0 ? Math.max(0, grams) / item.grams : 0;
  return { ...item, grams: Math.round(Math.max(0, grams)), kcal: Math.round(item.kcal * k), proteinG: r1(item.proteinG * k), carbsG: r1(item.carbsG * k), fatG: r1(item.fatG * k) };
}

export const COOKING_LABEL: Record<Cooking, string> = {
  raw: 'Raw', boiled: 'Boiled', steamed: 'Steamed', grilled: 'Grilled', baked: 'Baked', roasted: 'Roasted', fried: 'Fried', deep_fried: 'Deep-fried', sauteed: 'Sautéed',
};
