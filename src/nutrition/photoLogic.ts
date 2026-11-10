// Pure photo-estimate helpers (no native modules) — tested.
export interface PhotoItem { name: string; grams: number; kcal: number; proteinG: number; carbsG: number; fatG: number; confidence: 'low' | 'medium' | 'high' }

/** Scale an estimate to a new portion (the athlete corrects grams; macros follow). */
export function rescale(item: PhotoItem, grams: number): PhotoItem {
  const k = item.grams > 0 ? Math.max(0, grams) / item.grams : 0;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return { ...item, grams: Math.round(Math.max(0, grams)), kcal: Math.round(item.kcal * k), proteinG: r1(item.proteinG * k), carbsG: r1(item.carbsG * k), fatG: r1(item.fatG * k) };
}
