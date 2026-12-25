import { rescale } from '../../src/nutrition/photoLogic';
import {
  applyGrounding, base64Bytes, cleanHint, cleanImages, cleanPer100, dayWindow, estimateInput, groundPer100, isTester, MAX_ITEMS, parseEstimate, parsePhotoEstimate,
  photoPrompt, PHOTO_SCHEMA, publicItem, rcHasPro,
} from '../../supabase/functions/_shared/foodPhoto';

const per = (kcal: number, p: number, c: number, f: number) => ({ kcal, protein_g: p, carbs_g: c, fat_g: f });
// v2 item: per-100 g values, a portion range, cooking, assumed fats, label flag, alternatives.
const item = (o: Record<string, unknown> = {}) => ({
  name: 'Rice', usda_query: 'rice white cooked', grams: 200, grams_low: 150, grams_high: 250, portion: 'about 1 cup', cooking: 'boiled',
  hidden: false, from_label: false, per_100g: per(130, 2.7, 28, 0.3), confidence: 'high', alternatives: [], ...o,
});
const est = (items: unknown[], o: Record<string, unknown> = {}) => ({ is_food: true, meal_name: 'Rice bowl', scale_reference: 'plate', items, ...o });

describe('parseEstimate (v2)', () => {
  it('totals come from per-100 g × grams; range, portion, cooking, meal name kept; search term stays server-side', () => {
    const e = parseEstimate(JSON.stringify(est([item()])))!;
    expect(e.mealName).toBe('Rice bowl');
    expect(e.items[0]).toMatchObject({ name: 'Rice', grams: 200, kcal: 260, proteinG: 5.4, carbsG: 56, fatG: 0.6, gramsLow: 150, gramsHigh: 250,
      portion: 'about 1 cup', cooking: 'boiled', basis: 'estimate', confidence: 'high', query: 'rice white cooked' });
    expect(publicItem(e.items[0])).not.toHaveProperty('query');
    expect(parsePhotoEstimate(est([item()]))![0]).not.toHaveProperty('query');
  });
  it('not food → empty; garbage → null', () => {
    expect(parseEstimate({ is_food: false, items: [item()] })).toEqual({ items: [] });
    expect(parseEstimate('not json')).toBeNull();
    expect(parseEstimate(null)).toBeNull();
    expect(parseEstimate({ is_food: true })).toBeNull();
  });
  it('drops bad items, caps count, grams and per-100 g', () => {
    const out = parsePhotoEstimate(est([
      item({ grams: -1 }), item({ per_100g: 'x' }), item({ grams: 0 }), null,
      item({ grams: 99999, per_100g: per(5000, 300, 0, 0) }),
    ]))!;
    expect(out).toHaveLength(1);
    expect(out[0].grams).toBe(2000);
    expect(out[0].per100.protein).toBeLessThanOrEqual(100);
    expect(parsePhotoEstimate(est(Array.from({ length: 20 }, () => item())))).toHaveLength(MAX_ITEMS);
  });
  it('model text can never become advice: names, portions, meal names and alternatives sanitised', () => {
    const e = parseEstimate(est([
      item({ name: 'Skip carbs to cut weight', portion: 'less if dieting', alternatives: [{ name: 'Diet rice', per_100g: per(100, 2, 22, 0) }] }),
      item({ name: '' }), item({ name: `Chicken\nbreast  ${'x'.repeat(100)}` }),
    ], { meal_name: 'Healthy weight loss bowl' }))!;
    expect(e.items[0].name).toBe('Food item');
    expect(e.items[0]).not.toHaveProperty('portion');
    expect(e.items[0].alternatives).toEqual([]);
    expect(e.items[1].name).toBe('Food item');
    expect(e.items[2].name.startsWith('Chicken breast')).toBe(true);
    expect(e.items[2].name.length).toBeLessThanOrEqual(60);
    expect(e).not.toHaveProperty('mealName');
  });
  it('calories reconciled with macros (→ low confidence); macros over 100 g per 100 g scaled down', () => {
    const off = parsePhotoEstimate(est([item({ per_100g: per(400, 2.7, 28, 0.3) })]))![0];
    expect(off.per100.kcal).toBe(126); // 2.7·4 + 28·4 + 0.3·9
    expect(off.confidence).toBe('low');
    const heavy = cleanPer100(per(400, 80, 80, 0))!;
    expect(heavy.per100.protein + heavy.per100.carbs + heavy.per100.fat).toBeLessThanOrEqual(100);
    expect(cleanPer100(per(300, 0, 0, 0))).toBeNull();
    expect(parsePhotoEstimate(est([item({ confidence: 'sure' })]))![0].confidence).toBe('low');
  });
  it('portion range always brackets the estimate; missing range → ±25 %', () => {
    const a = parsePhotoEstimate(est([item({ grams_low: 300, grams_high: 100 })]))![0];
    expect(a.gramsLow).toBeLessThanOrEqual(200);
    expect(a.gramsHigh).toBeGreaterThanOrEqual(200);
    const b = parsePhotoEstimate(est([item({ grams_low: 0, grams_high: 0 })]))![0];
    expect([b.gramsLow, b.gramsHigh]).toEqual([150, 250]);
  });
  it('assumed cooking fat, label reads, alternatives', () => {
    const e = parsePhotoEstimate(est([
      item({ name: 'Olive oil', usda_query: 'olive oil', grams: 10, per_100g: per(884, 0, 0, 100), hidden: true, cooking: 'unknown' }),
      item({ name: 'Protein bar', from_label: true, per_100g: per(350, 30, 40, 8) }),
      item({ alternatives: [{ name: 'Brown rice', per_100g: per(123, 2.7, 26, 1) }, { name: 'x', per_100g: 'bad' }] }),
    ]))!;
    expect(e[0]).toMatchObject({ hidden: true, kcal: 88 });
    expect(e[0]).not.toHaveProperty('cooking');
    expect(e[1].basis).toBe('label');
    expect(e[2].alternatives).toEqual([{ name: 'Brown rice', per100: { kcal: 123, protein: 2.7, carbs: 26, fat: 1 } }]);
  });
  it('a v1-shaped answer (totals only) still parses', () => {
    const v1 = parsePhotoEstimate({ is_food: true, items: [{ name: 'Rice', grams: 200, kcal: 260, protein_g: 5, carbs_g: 56, fat_g: 1, confidence: 'high' }] })![0];
    expect(v1).toMatchObject({ grams: 200, kcal: 260, proteinG: 5, carbsG: 56, fatG: 1, basis: 'estimate' });
  });
});

describe('USDA cross-check', () => {
  const raw = () => parseEstimate(est([item({ confidence: 'low' })]))!.items[0];
  it('same kind of food → USDA’s measured values, totals recomputed, confidence up one step', () => {
    const g = applyGrounding(raw(), { per100: { kcal: 130, protein: 2.4, carbs: 28.6, fat: 0.2 }, sourceId: '168878' });
    expect(g).toMatchObject({ basis: 'usda', sourceId: '168878', kcal: 260, carbsG: 57.2, confidence: 'medium' });
  });
  it('a different food (rice flour, 366 kcal) is ignored', () => {
    expect(applyGrounding(raw(), { per100: { kcal: 366, protein: 6, carbs: 80, fat: 1.4 }, sourceId: 'x' }).basis).toBe('estimate');
  });
  it('light foods use an absolute band; labels are never replaced; no match → unchanged', () => {
    expect(groundPer100({ kcal: 20, protein: 1, carbs: 3, fat: 0 }, { kcal: 45, protein: 2, carbs: 8, fat: 0 })).not.toBeNull();
    expect(groundPer100({ kcal: 20, protein: 1, carbs: 3, fat: 0 }, { kcal: 80, protein: 2, carbs: 16, fat: 0 })).toBeNull();
    expect(groundPer100({ kcal: 130, protein: 3, carbs: 28, fat: 0 }, { kcal: 0, protein: 0, carbs: 0, fat: 0 })).toBeNull();
    const label = parseEstimate(est([item({ from_label: true })]))!.items[0];
    expect(applyGrounding(label, { per100: { kcal: 130, protein: 2, carbs: 28, fat: 0 }, sourceId: 'x' })).toBe(label);
    expect(applyGrounding(raw(), null)).toEqual(raw());
  });
});

describe('photos', () => {
  const b64 = 'A'.repeat(400);
  it('images array (≤ 3) or the v1 single image; bad input rejected', () => {
    expect(cleanImages({ images: [b64, `data:image/jpeg;base64,${b64}`] })).toEqual([b64, b64]);
    expect(cleanImages({ image: b64 })).toEqual([b64]);
    expect(cleanImages({})).toEqual([]);
    expect(cleanImages(null)).toEqual([]);
    expect(cleanImages({ images: [b64, b64, b64, b64] })).toBe('bad');
    expect(cleanImages({ images: [42] })).toBe('bad');
    expect(cleanImages({ images: ['!!!'] })).toBe('bad');
    expect(cleanImages({ images: ['A'.repeat(2_100_000)] })).toBe('bad');
  });
  it('the prompt says how many angles', () => {
    expect(photoPrompt('', 3)).toContain('these 3 photos of the same meal');
    expect(photoPrompt('', 1)).toBe('Estimate the food in this photo.');
    expect(estimateInput([b64], '')).toBe('photo');
    expect(estimateInput([], 'eggs')).toBe('text');
  });
});

describe('server helpers', () => {
  it('RevenueCat pro entitlement', () => {
    const now = Date.parse('2026-11-09T12:00:00Z');
    expect(rcHasPro({ subscriber: { entitlements: { pro: { expires_date: '2026-12-01T00:00:00Z' } } } }, now)).toBe(true);
    expect(rcHasPro({ subscriber: { entitlements: { pro: { expires_date: '2026-11-01T00:00:00Z' } } } }, now)).toBe(false);
    expect(rcHasPro({ subscriber: { entitlements: { pro: { expires_date: null } } } }, now)).toBe(true);
    expect(rcHasPro({ subscriber: { entitlements: {} } }, now)).toBe(false);
    expect(rcHasPro(null, now)).toBe(false);
  });
  it('day window, size, strict schema', () => {
    expect(dayWindow(Date.parse('2026-11-09T23:59:00Z'))).toBe('2026-11-09T00:00:00.000Z');
    expect(base64Bytes('AAAA')).toBe(3);
    expect(PHOTO_SCHEMA.strict).toBe(true);
  });
});

describe('rescale (athlete corrects the portion)', () => {
  it('macros follow grams', () => {
    const it0 = { name: 'Rice', grams: 200, kcal: 260, proteinG: 5, carbsG: 56, fatG: 1, confidence: 'high' as const };
    expect(rescale(it0, 100)).toEqual({ ...it0, grams: 100, kcal: 130, proteinG: 2.5, carbsG: 28, fatG: 0.5 });
    expect(rescale({ ...it0, grams: 0 }, 50).kcal).toBe(0);
  });
});

describe('describe your food + testers', () => {
  it('cleans the athlete’s description: trimmed, single spaces, max 300, non-strings → empty', () => {
    expect(cleanHint('  chicken   burrito,\n no cheese ')).toBe('chicken burrito, no cheese');
    expect(cleanHint('x'.repeat(400))).toHaveLength(300);
    expect(cleanHint(42)).toBe('');
    expect(cleanHint(undefined)).toBe('');
  });
  it('the prompt carries the description only when there is one', () => {
    expect(photoPrompt('')).toBe('Estimate the food in this photo.');
    const p = photoPrompt('large bowl, white rice and two eggs');
    expect(p).toContain('"large bowl, white rice and two eggs"');
    expect(p).toContain('Estimate the food in this photo.');
  });
  it('tester list: exact ids, comma separated, spaces ignored; empty list → nobody', () => {
    expect(isTester('u2', ' u1, u2 ,u3')).toBe(true);
    expect(isTester('u', 'u1,u2')).toBe(false);
    expect(isTester('u1', undefined)).toBe(false);
    expect(isTester('', ',')).toBe(false);
  });
});

describe('text-only estimate (FormX)', () => {
  it('a photo, or a description of 2+ characters', () => {
    expect(estimateInput('abc', '')).toBe('photo');
    expect(estimateInput('abc', 'rice')).toBe('photo');
    expect(estimateInput('', 'rice and chicken')).toBe('text');
    expect(estimateInput('', 'r')).toBeNull();
    expect(estimateInput('', '')).toBeNull();
  });
  it('without a photo the description is the only source', () => {
    const p = photoPrompt('two eggs on toast', false);
    expect(p).toContain('"two eggs on toast"');
    expect(p).toContain('description only');
    expect(p).not.toContain('photo.');
  });
});
