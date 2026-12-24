// Food-photo estimate (D8): request schema, response validation, and the server-side Pro check.
// Pure (no Deno/npm imports) so Jest tests it. The model's output is DATA, never shown as prose:
// only clamped, structured items reach the app, so the model can't slip diet or weight-cut advice to a user.

export interface PhotoItem {
  name: string; grams: number; kcal: number; proteinG: number; carbsG: number; fatG: number;
  confidence: 'low' | 'medium' | 'high';
}

export const MAX_ITEMS = 8;
export const PHOTOS_PER_DAY = 30;

/** Strict JSON schema for structured output: no free-text fields except short item names. */
export const PHOTO_SCHEMA = {
  name: 'food_estimate',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['is_food', 'items'],
    properties: {
      is_food: { type: 'boolean' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'confidence'],
          properties: {
            name: { type: 'string' },
            grams: { type: 'number' },
            kcal: { type: 'number' },
            protein_g: { type: 'number' },
            carbs_g: { type: 'number' },
            fat_g: { type: 'number' },
            confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
          },
        },
      },
    },
  },
} as const;

export const PHOTO_INSTRUCTIONS = [
  'You estimate the food in a photo (or, with no photo, in a short description) for a sports logging app.',
  'List each distinct food or drink you can see with an estimated portion in grams and its calories, protein, carbs and fat for that portion.',
  'Use short plain food names (max 6 words). No advice, no comments, no health or diet statements.',
  'If the photo or description is not food or drink, set is_food to false and return an empty items list.',
  'Use confidence low when the portion or the food is hard to judge.',
].join(' ');

const BANNED_NAME = /\b(cut|cutting|weigh|weight|diet|lose|losing|deficit|dehydrat|sauna|fast(ing)?|starv|purge|advice|should)\b/i;

const num = (v: unknown, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : null;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Model output → safe items, or null when unusable. Empty list = "no food seen". */
export function parsePhotoEstimate(raw: unknown): PhotoItem[] | null {
  let o: unknown = raw;
  if (typeof raw === 'string') {
    try { o = JSON.parse(raw); } catch { return null; }
  }
  if (typeof o !== 'object' || o === null) return null;
  const { is_food: isFood, items } = o as { is_food?: unknown; items?: unknown };
  if (isFood === false) return [];
  if (!Array.isArray(items)) return null;
  const out: PhotoItem[] = [];
  for (const it of items.slice(0, MAX_ITEMS)) {
    if (typeof it !== 'object' || it === null) continue;
    const x = it as Record<string, unknown>;
    const grams = num(x.grams, 2000);
    let kcal = num(x.kcal, 3000);
    const protein = num(x.protein_g, 500);
    const carbs = num(x.carbs_g, 500);
    const fat = num(x.fat_g, 300);
    if (grams === null || kcal === null || protein === null || carbs === null || fat === null || grams === 0) continue;
    const rawName = typeof x.name === 'string' ? x.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    const name = !rawName || BANNED_NAME.test(rawName) ? 'Food item' : rawName.slice(0, 60);
    // Macros can't outweigh the food; and calories must roughly agree with the macros (4/4/9), else trust the macros.
    const scale = protein + carbs + fat > grams ? grams / (protein + carbs + fat) : 1;
    const p = protein * scale; const c = carbs * scale; const f = fat * scale;
    const fromMacros = p * 4 + c * 4 + f * 9;
    let confidence: PhotoItem['confidence'] = x.confidence === 'high' || x.confidence === 'medium' ? x.confidence : 'low';
    if (fromMacros > 0 && Math.abs(kcal - fromMacros) / fromMacros > 0.25) {
      kcal = fromMacros;
      confidence = 'low';
    }
    out.push({ name, grams: Math.round(grams), kcal: Math.round(kcal), proteinG: r1(p), carbsG: r1(c), fatG: r1(f), confidence });
  }
  return out;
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

/** The text sent with the photo. A description helps name foods and size portions; the photo stays the source. */
export function photoPrompt(hint: string, hasImage = true): string {
  // No photo (FormX's text-only estimate): the description is the only source.
  if (!hasImage) return `Estimate this food from the athlete's description only: "${hint}". List each food in it with a typical portion unless the description gives one.`;
  if (!hint) return 'Estimate the food in this photo.';
  return `Estimate the food in this photo. The athlete describes it as: "${hint}". Use that to name the foods and size the portions, but only list what the photo and description support.`;
}

/** A request needs a photo, or a description of at least 2 characters (text-only estimate). */
export function estimateInput(image: string, hint: string): 'photo' | 'text' | null {
  if (image) return 'photo';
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
