// Barcode → Food via Open Food Facts (no key). Mapping is FormX's barcodeLookup (D11): missing macros stay
// missing (never a fabricated 0) and the confirm step says so.
import { isValidBarcode, mapOffProduct } from './barcodeLookup';
import type { Food } from './types';

export type BarcodeResult = { food: Food; complete: boolean } | { error: 'invalid' | 'not_found' | 'offline' };

export async function lookupBarcode(code: string): Promise<BarcodeResult> {
  if (!isValidBarcode(code)) return { error: 'invalid' };
  let body: unknown;
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,nutriments,serving_quantity,serving_quantity_unit,product_quantity,product_quantity_unit`, {
      headers: { 'User-Agent': 'Camp/1.0 (iOS)' },
    });
    body = await res.json();
  } catch {
    return { error: 'offline' };
  }
  const p = mapOffProduct(body);
  if (!p.found || p.caloriesPer100g === null) return { error: 'not_found' };
  const brand = (body as { product?: { brands?: unknown } }).product?.brands;
  return {
    complete: p.macrosComplete,
    food: {
      key: `off:${code}`, source: 'barcode', sourceId: `off:${code}`, name: p.name ?? `Product ${code}`,
      ...(typeof brand === 'string' && brand.trim() ? { brand: brand.split(',')[0].trim() } : {}),
      per100: { kcal: Math.round(p.caloriesPer100g), protein: p.proteinPer100g ?? 0, carbs: p.carbsPer100g ?? 0, fat: p.fatPer100g ?? 0 },
      ...(p.servingSizeG ? { serving: { grams: p.servingSizeG, label: '1 serving' } } : p.packageSizeG ? { serving: { grams: p.packageSizeG, label: 'Whole pack' } } : {}),
    },
  };
}
