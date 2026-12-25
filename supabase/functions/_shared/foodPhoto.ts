// Food-photo estimate (D8): request schema, response validation, USDA grounding and the server-side Pro check.
// Pure (no Deno/npm imports) so Jest tests it. The model's output is DATA, never shown as prose: only clamped,
// structured items reach the app, so the model can't slip diet or weight-cut advice to a user.
//
// v2 (2026-12-26, "as advanced as possible"):
// - up to 3 photos of one meal (angles), sent at high detail;
// - the model works like a dietitian: each component separately, portion from scale cues (plate, cutlery, hand,
//   packaging) with a low–high range, cooking method, cooking fat / sauce it can't see listed as "assumed" items,
//   nutrition labels read when visible, per-100 g values for the food as served, and its likeliest confusions;
// - the server computes totals from per-100 g × grams (so portions scale exactly), then cross-checks every
//   non-label item against USDA FoodData Central and uses USDA's measured values when they agree in kind.

export type Confidence = 'low' | 'medium' | 'high';
export type Cooking = 'raw' | 'boiled' | 'steamed' | 'grilled' | 'baked' | 'roasted' | 'fried' | 'deep_fried' | 'sauteed' | 'unknown';
/** Where an item's per-100 g values came from: a visible nutrition label, USDA (cross-checked), or the model. */
export type Basis = 'label' | 'usda' | 'estimate';
export interface Per100 { kcal: number; protein: number; carbs: number; fat: number }
export interface Alternative { name: string; per100: Per100 }

export interface PhotoItem {
  name: string; grams: number; kcal: number; proteinG: number; carbsG: number; fatG: number;
  confidence: Confidence;
  /** Portion uncertainty, grams. */
  gramsLow: number; gramsHigh: number;
  per100: Per100;
  /** "about 1 cup", "2 slices". */
  portion?: string;
  cooking?: Cooking;
  /** Not clearly visible — assumed from how it was cooked or served (oil, butter, dressing). */
  hidden?: boolean;
  basis: Basis;
  /** USDA FDC id when basis is 'usda'. */
  sourceId?: string;
  /** What else it might be, likeliest first (≤ 3), each with its own per-100 g. */
  alternatives: Alternative[];
}

/** Parsed model item before grounding: carries the USDA search term the model suggested. */
export interface RawItem extends PhotoItem { query: string }

export interface Estimate { items: RawItem[]; mealName?: string }

export const MAX_ITEMS = 10;
export const MAX_PHOTOS = 3;
export const PHOTOS_PER_DAY = 30;
const COOKING: readonly Cooking[] = ['raw', 'boiled', 'steamed', 'grilled', 'baked', 'roasted', 'fried', 'deep_fried', 'sauteed', 'unknown'];

const PER100_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['kcal', 'protein_g', 'carbs_g', 'fat_g'],
  properties: { kcal: { type: 'number' }, protein_g: { type: 'number' }, carbs_g: { type: 'number' }, fat_g: { type: 'number' } },
} as const;

/** Strict JSON schema for structured output: numbers, enums and short names only. */
export const PHOTO_SCHEMA = {
  name: 'food_estimate',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['is_food', 'meal_name', 'scale_reference', 'items'],
    properties: {
      is_food: { type: 'boolean' },
      meal_name: { type: 'string' },
      scale_reference: { type: 'string', enum: ['plate', 'bowl', 'cutlery', 'hand', 'packaging', 'cup_or_glass', 'none'] },
      items: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'usda_query', 'grams', 'grams_low', 'grams_high', 'portion', 'cooking', 'hidden', 'from_label', 'per_100g', 'confidence', 'alternatives'],
          properties: {
            name: { type: 'string' },
            usda_query: { type: 'string' },
            grams: { type: 'number' },
            grams_low: { type: 'number' },
            grams_high: { type: 'number' },
            portion: { type: 'string' },
            cooking: { type: 'string', enum: COOKING },
            hidden: { type: 'boolean' },
            from_label: { type: 'boolean' },
            per_100g: PER100_SCHEMA,
            confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
            alternatives: {
              type: 'array',
              items: {
                type: 'object', additionalProperties: false, required: ['name', 'per_100g'],
                properties: { name: { type: 'string' }, per_100g: PER100_SCHEMA },
              },
            },
          },
        },
      },
    },
  },
} as const;

export const PHOTO_INSTRUCTIONS = [
  'You are a registered-dietitian-grade food estimator for a sports logging app. Output data only.',
  'Method: (1) Identify every separate component — protein, starch, vegetables, sauces, toppings, drinks — as its own item; split mixed dishes into components when they are visibly separable, otherwise keep the dish as one item.',
  '(2) Size each portion from scale cues: a dinner plate is about 26 cm, a side plate 20 cm, a fork about 19 cm, a can 12 cm tall, an adult palm about 9 cm; estimate volume, convert with the food\'s density, and give grams as served (cooked weight for cooked food). grams_low and grams_high bound a realistic range; widen it when depth or hidden layers are unclear.',
  '(3) Note the cooking method. When food is fried, sautéed, roasted with oil or dressed, add the likely cooking fat, butter or dressing as its own item with hidden=true and a modest typical amount.',
  '(4) per_100g: calories, protein, carbs and fat per 100 g of that food as served. If a nutrition label or packaging is legible, use its values, set from_label=true and confidence high.',
  '(5) usda_query: a short generic USDA FoodData Central style search term for the food as prepared, e.g. "rice white cooked", "chicken breast roasted", "olive oil".',
  '(6) alternatives: up to 3 foods it could easily be instead (e.g. brown vs white rice, thigh vs breast), likeliest first, each with per_100g; empty when you are sure.',
  'If several photos are given, they show the SAME meal from different angles: use them together for size and depth, and never count a food twice.',
  'A description from the athlete names foods and portions; trust it for things the photo cannot show (fillings, how it was cooked) but list only what the photo and description support.',
  'portion: a short household measure, e.g. "about 1 cup", "2 slices". meal_name: 2–5 plain words naming the meal.',
  'Names: short plain food names (max 6 words). No advice, comments, health, diet or weight statements anywhere.',
  'If the input is not food or drink, set is_food to false and return an empty items list.',
  'confidence: high only for clearly identified foods with a clear scale cue or label; low when the food or portion is hard to judge.',
].join(' ');

const BANNED = /\b(cut|cutting|weigh|weight|diet(s|ing)?|lose|losing|deficit|dehydrat|sauna|fast(ing)?|starv|purge|advice|should|healthy|unhealthy|bad|good)\b/i;

const num = (v: unknown, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : null;
const r1 = (n: number) => Math.round(n * 10) / 10;
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const safeName = (v: unknown, fallback: string): string => { const n = text(v, 60); return n && !BANNED.test(n) ? n : fallback; };

/**
 * Model per-100 g → plausible values, or null. Macros can't exceed 100 g per 100 g; calories must roughly agree with
 * 4/4/9 (alcohol aside, which we don't model) — otherwise the macros win. `agreed` = calories were consistent.
 */
export function cleanPer100(v: unknown): { per100: Per100; agreed: boolean } | null {
  if (typeof v !== 'object' || v === null) return null;
  const x = v as Record<string, unknown>;
  const kcal = num(x.kcal, 900); const p = num(x.protein_g, 100); const c = num(x.carbs_g, 100); const f = num(x.fat_g, 100);
  if (kcal === null || p === null || c === null || f === null) return null;
  const sum = p + c + f;
  const k = sum > 100 ? 100 / sum : 1;
  const per100: Per100 = { kcal, protein: r1(p * k), carbs: r1(c * k), fat: r1(f * k) };
  const fromMacros = per100.protein * 4 + per100.carbs * 4 + per100.fat * 9;
  if (fromMacros > 0 && Math.abs(kcal - fromMacros) / fromMacros > 0.25 && Math.abs(kcal - fromMacros) > 15) {
    return { per100: { ...per100, kcal: Math.round(fromMacros) }, agreed: false };
  }
  if (fromMacros === 0 && kcal > 15) return null; // calories with no macros: nonsense
  return { per100: { ...per100, kcal: Math.round(kcal) }, agreed: true };
}

/** Totals for a portion from per-100 g. */
export function amountsFor(per100: Per100, grams: number): Pick<PhotoItem, 'kcal' | 'proteinG' | 'carbsG' | 'fatG'> {
  const k = grams / 100;
  return { kcal: Math.round(per100.kcal * k), proteinG: r1(per100.protein * k), carbsG: r1(per100.carbs * k), fatG: r1(per100.fat * k) };
}

function parseItem(it: unknown): RawItem | null {
  if (typeof it !== 'object' || it === null) return null;
  const x = it as Record<string, unknown>;
  const grams = num(x.grams, 2000);
  if (grams === null || grams < 1) return null;
  // v1-shaped item (totals, no per-100 g) still parses: per-100 g is derived from the totals.
  const per = x.per_100g !== undefined ? cleanPer100(x.per_100g) : cleanPer100({
    kcal: (num(x.kcal, 3000) ?? 0) * (100 / grams), protein_g: (num(x.protein_g, 500) ?? 0) * (100 / grams),
    carbs_g: (num(x.carbs_g, 500) ?? 0) * (100 / grams), fat_g: (num(x.fat_g, 300) ?? 0) * (100 / grams),
  });
  if (!per) return null;
  const lo = num(x.grams_low, 2000); const hi = num(x.grams_high, 2000);
  const gramsLow = Math.round(Math.min(grams, lo !== null && lo > 0 ? lo : grams * 0.75));
  const gramsHigh = Math.round(Math.max(grams, hi !== null && hi > 0 ? Math.min(hi, grams * 4) : grams * 1.25));
  const fromLabel = x.from_label === true;
  let confidence: Confidence = x.confidence === 'high' || x.confidence === 'medium' ? x.confidence : 'low';
  if (!per.agreed) confidence = 'low';
  const cooking = typeof x.cooking === 'string' && (COOKING as readonly string[]).includes(x.cooking) && x.cooking !== 'unknown' ? x.cooking as Cooking : undefined;
  const portion = text(x.portion, 40);
  const alternatives: Alternative[] = [];
  for (const a of Array.isArray(x.alternatives) ? x.alternatives.slice(0, 3) : []) {
    const ap = typeof a === 'object' && a !== null ? cleanPer100((a as Record<string, unknown>).per_100g) : null;
    const an = typeof a === 'object' && a !== null ? safeName((a as Record<string, unknown>).name, '') : '';
    if (ap && an) alternatives.push({ name: an, per100: ap.per100 });
  }
  return {
    name: safeName(x.name, 'Food item'), grams: Math.round(grams), ...amountsFor(per.per100, grams), confidence,
    gramsLow, gramsHigh, per100: per.per100,
    ...(portion && !BANNED.test(portion) ? { portion } : {}), ...(cooking ? { cooking } : {}), ...(x.hidden === true ? { hidden: true } : {}),
    basis: fromLabel && per.agreed ? 'label' : 'estimate', alternatives,
    query: text(x.usda_query, 60) || text(x.name, 60),
  };
}

/** Model output → safe items (+ a meal name), or null when unusable. Empty items = "no food seen". */
export function parseEstimate(raw: unknown): Estimate | null {
  let o: unknown = raw;
  if (typeof raw === 'string') {
    try { o = JSON.parse(raw); } catch { return null; }
  }
  if (typeof o !== 'object' || o === null) return null;
  const { is_food: isFood, items, meal_name: mealName } = o as { is_food?: unknown; items?: unknown; meal_name?: unknown };
  if (isFood === false) return { items: [] };
  if (!Array.isArray(items)) return null;
  const out = items.slice(0, MAX_ITEMS).map(parseItem).filter((i): i is RawItem => i !== null);
  const name = text(mealName, 40);
  return { items: out, ...(name && !BANNED.test(name) && out.length > 0 ? { mealName: name } : {}) };
}

/** v1 API kept for callers/tests: items only, without the grounding fields' internals. */
export function parsePhotoEstimate(raw: unknown): PhotoItem[] | null {
  const e = parseEstimate(raw);
  return e ? e.items.map(publicItem) : null;
}

/**
 * USDA cross-check. USDA's values are measured, the model's are recalled — so when USDA's best generic match is
 * the same kind of food (calories per 100 g within ×0.6–×1.6, or within 30 kcal for very light foods), use it.
 * Otherwise the match is probably a different food ("rice" → rice flour) and the model's values stay.
 */
export function groundPer100(model: Per100, usda: Per100 | null | undefined): Per100 | null {
  if (!usda || usda.kcal <= 0 || (usda.protein + usda.carbs + usda.fat) <= 0) return null;
  const close = model.kcal < 50 ? Math.abs(usda.kcal - model.kcal) <= 30 : usda.kcal / model.kcal >= 0.6 && usda.kcal / model.kcal <= 1.6;
  return close ? { kcal: Math.round(usda.kcal), protein: r1(usda.protein), carbs: r1(usda.carbs), fat: r1(usda.fat) } : null;
}

/** Apply a USDA match to an item (label items are never replaced). Confidence goes up one step: it's now checked. */
export function applyGrounding(item: RawItem, usda: { per100: Per100; sourceId: string } | null): RawItem {
  if (item.basis === 'label' || !usda) return item;
  const per100 = groundPer100(item.per100, usda.per100);
  if (!per100) return item;
  const confidence: Confidence = item.confidence === 'low' ? 'medium' : 'high';
  return { ...item, per100, ...amountsFor(per100, item.grams), basis: 'usda', sourceId: usda.sourceId, confidence: item.hidden ? item.confidence : confidence };
}

/** What the app receives: the USDA search term stays on the server. */
export function publicItem({ query: _q, ...rest }: RawItem): PhotoItem {
  return rest;
}

/** RevenueCat v1 subscriber → has an active `pro` entitlement (null expiry = lifetime). */
export function rcHasPro(body: unknown, now: number = Date.now()): boolean {
  const ent = (body as { subscriber?: { entitlements?: Record<string, { expires_date?: string | null }> } } | null)
    ?.subscriber?.entitlements?.pro;
  if (!ent) return false;
  if (ent.expires_date === null || ent.expires_date === undefined) return true;
  return Date.parse(ent.expires_date) > now;
}

/** Start of the current UTC day — the window for the daily photo limit. */
export const dayWindow = (now: number = Date.now()): string => new Date(Math.floor(now / 86_400_000) * 86_400_000).toISOString();

/** Rough base64 → bytes; rejects oversize uploads before they reach OpenAI. */
export const base64Bytes = (b64: string): number => Math.floor((b64.length * 3) / 4);
export const MAX_IMAGE_BYTES = 1_500_000;

/** The athlete's optional "describe your food" text: a string, single-spaced, at most 300 characters. */
export function cleanHint(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, 300) : '';
}

/** Request body → the photos to send (`images` array, or the v1 single `image`), data-URL prefixes removed. */
export function cleanImages(body: { image?: unknown; images?: unknown } | null): string[] | 'bad' {
  const list = Array.isArray(body?.images) ? body.images : typeof body?.image === 'string' ? [body.image] : [];
  if (list.length > MAX_PHOTOS) return 'bad';
  const out: string[] = [];
  for (const v of list) {
    if (typeof v !== 'string') return 'bad';
    const b = v.replace(/^data:image\/\w+;base64,/, '');
    if (!b || !/^[A-Za-z0-9+/=]+$/.test(b.slice(0, 200)) || base64Bytes(b) > MAX_IMAGE_BYTES) return 'bad';
    out.push(b);
  }
  return out;
}

/** The text sent with the photo(s). A description helps name foods and size portions; the photos stay the source. */
export function photoPrompt(hint: string, photos: number | boolean = 1): string {
  const n = typeof photos === 'boolean' ? (photos ? 1 : 0) : photos;
  // No photo (FormX's text-only estimate): the description is the only source.
  if (n === 0) return `Estimate this food from the athlete's description only: "${hint}". List each food in it with a typical portion unless the description gives one, and give a realistic grams range.`;
  const what = n > 1 ? `these ${n} photos of the same meal (different angles)` : 'this photo';
  if (!hint) return `Estimate the food in ${what}.`;
  return `Estimate the food in ${what}. The athlete describes it as: "${hint}". Use that to name the foods and size the portions, but only list what the photos and description support.`;
}

/** A request needs a photo, or a description of at least 2 characters (text-only estimate). */
export function estimateInput(image: string | readonly string[], hint: string): 'photo' | 'text' | null {
  if (typeof image === 'string' ? image : image.length > 0) return 'photo';
  return hint.length >= 2 ? 'text' : null;
}

/**
 * TestFlight builds unlock Pro in the app only; the server checks the real subscription. PHOTO_TESTER_IDS
 * (comma-separated Supabase user ids) lets named testers use photo estimates without a subscription.
 */
export function isTester(userId: string, list: string | undefined): boolean {
  if (!userId || !list) return false;
  return list.split(',').map((s) => s.trim()).filter(Boolean).includes(userId);
}
