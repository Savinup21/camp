import { rescale } from '../../src/nutrition/photoLogic';
import { base64Bytes, cleanHint, dayWindow, estimateInput, isTester, MAX_ITEMS, parsePhotoEstimate, photoPrompt, PHOTO_SCHEMA, rcHasPro } from '../../supabase/functions/_shared/foodPhoto';

const item = (o: Record<string, unknown> = {}) => ({ name: 'Rice', grams: 200, kcal: 260, protein_g: 5, carbs_g: 56, fat_g: 1, confidence: 'high', ...o });

describe('parsePhotoEstimate', () => {
  it('accepts valid JSON (string or object), rounds', () => {
    expect(parsePhotoEstimate(JSON.stringify({ is_food: true, items: [item()] })))
      .toEqual([{ name: 'Rice', grams: 200, kcal: 260, proteinG: 5, carbsG: 56, fatG: 1, confidence: 'high' }]);
    expect(parsePhotoEstimate({ is_food: true, items: [item({ grams: 150.4 })] })![0].grams).toBe(150);
  });
  it('not food → empty; garbage → null', () => {
    expect(parsePhotoEstimate({ is_food: false, items: [item()] })).toEqual([]);
    expect(parsePhotoEstimate('not json')).toBeNull();
    expect(parsePhotoEstimate(null)).toBeNull();
    expect(parsePhotoEstimate({ is_food: true })).toBeNull();
  });
  it('drops bad items, caps count and sizes', () => {
    const out = parsePhotoEstimate({ is_food: true, items: [
      item({ grams: -1 }), item({ kcal: 'x' }), item({ grams: 0 }), null,
      item({ grams: 99999, kcal: 99999, protein_g: 0, carbs_g: 0, fat_g: 0 }),
    ] })!;
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ grams: 2000, kcal: 3000 });
    expect(parsePhotoEstimate({ is_food: true, items: Array.from({ length: 20 }, () => item()) })).toHaveLength(MAX_ITEMS);
  });
  it('model text can never become advice: names sanitised', () => {
    const out = parsePhotoEstimate({ is_food: true, items: [
      item({ name: 'Skip carbs to cut weight' }), item({ name: '' }), item({ name: `Chicken\nbreast  ${'x'.repeat(100)}` }),
    ] })!;
    expect(out[0].name).toBe('Food item');
    expect(out[1].name).toBe('Food item');
    expect(out[2].name.startsWith('Chicken breast')).toBe(true);
    expect(out[2].name.length).toBeLessThanOrEqual(60);
  });
  it('calories reconciled with macros; impossible macros scaled to the portion', () => {
    const off = parsePhotoEstimate({ is_food: true, items: [item({ kcal: 900 })] })![0];
    expect(off.kcal).toBe(253); // 5·4 + 56·4 + 1·9
    expect(off.confidence).toBe('low');
    const heavy = parsePhotoEstimate({ is_food: true, items: [item({ grams: 50, protein_g: 50, carbs_g: 50, fat_g: 0, kcal: 400 })] })![0];
    expect(heavy.proteinG + heavy.carbsG + heavy.fatG).toBeLessThanOrEqual(50);
    expect(parsePhotoEstimate({ is_food: true, items: [item({ confidence: 'sure' })] })![0].confidence).toBe('low');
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
