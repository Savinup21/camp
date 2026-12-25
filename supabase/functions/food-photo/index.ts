// Food-photo estimate (D8): the ONLY LLM call in the app. Signed-in Pro users, 30 estimates/day.
// POST { images?: <base64 JPEG ≤ ~1.5 MB>[] (≤ 3, one meal from different angles), image?: <v1 single photo>,
//        hint?: string } → { items: PhotoItem[], mealName?: string }.
// A photo, several, a description, or both (text-only estimate, from FormX). Every request counts toward the
// same daily limit. Photos are never stored or logged.
// v2 pipeline: high-detail vision estimate (per-100 g, portion range, cooking, assumed fats, label reading,
// alternatives) → per item, a USDA FoodData Central cross-check (generic foods; cached 30 days) → totals.
// Env: OPENAI_API_KEY, OPENAI_MODEL (default gpt-5.6-terra), OPENAI_FALLBACK_MODEL (default gpt-5.6-luna),
//      FDC_API_KEY (optional: no key → no cross-check), REVENUECAT_SECRET_KEY, PHOTO_PRO_BYPASS=true on a
//      staging project only, PHOTO_TESTER_IDS (comma-separated Supabase user ids) for TestFlight testers.
// gpt-5.6 models reject max_tokens/temperature → max_completion_tokens, default temperature.
import { admin, callerId, cors, json } from '../_shared/auth.ts';
import { normalizeSearch, type FdcFood, type FoodItem } from '../_shared/fdc.ts';
import {
  applyGrounding, cleanHint, cleanImages, dayWindow, estimateInput, isTester, parseEstimate, photoPrompt, PHOTO_INSTRUCTIONS, PHOTO_SCHEMA,
  PHOTOS_PER_DAY, publicItem, rcHasPro, type RawItem,
} from '../_shared/foodPhoto.ts';

async function isPro(userId: string): Promise<boolean> {
  if (Deno.env.get('PHOTO_PRO_BYPASS') === 'true') return true;
  if (isTester(userId, Deno.env.get('PHOTO_TESTER_IDS'))) return true;
  const rc = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${Deno.env.get('REVENUECAT_SECRET_KEY')}` }, signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return !!rc?.ok && rcHasPro(await rc.json());
}

async function estimate(model: string, images: string[], hint: string, timeoutMs: number): Promise<unknown> {
  const content = [
    // High detail: portion size depends on seeing edges, depth and the cutlery/plate used as scale.
    ...images.map((b) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b}`, detail: 'high' } })),
    { type: 'text', text: photoPrompt(hint, images.length) },
  ];
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: PHOTO_INSTRUCTIONS },
        { role: 'user', content },
      ],
      response_format: { type: 'json_schema', json_schema: PHOTO_SCHEMA },
      // Reasoning models spend tokens thinking before the JSON; leave room for both.
      max_completion_tokens: 6000,
    }),
  });
  if (!res.ok) throw new Error(`openai_${res.status}`);
  const body = await res.json() as { choices?: { message?: { content?: string } }[] };
  return body.choices?.[0]?.message?.content ?? null;
}

const USDA_CACHE_DAYS = 30;

/** Best generic USDA match for a search term (Foundation / SR Legacy / FNDDS dishes), cached. Null on any failure. */
async function usdaMatch(query: string): Promise<{ per100: FoodItem['per100']; sourceId: string } | null> {
  const key = Deno.env.get('FDC_API_KEY');
  const q = query.toLowerCase().replace(/[^a-z0-9 ,'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!key || q.length < 2) return null;
  const db = admin();
  const cacheKey = `photo:${q}`;
  const { data: hit } = await db.from('food_search_cache').select('items, fetched_at').eq('query', cacheKey).maybeSingle();
  let items: FoodItem[] | null = hit && Date.now() - Date.parse(hit.fetched_at) < USDA_CACHE_DAYS * 86_400_000 ? hit.items as FoodItem[] : null;
  if (!items) {
    const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
    url.searchParams.set('api_key', key);
    url.searchParams.set('query', q);
    url.searchParams.set('dataType', 'Foundation,SR Legacy,Survey (FNDDS)');
    url.searchParams.set('pageSize', '5');
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) }).catch(() => null);
    if (!res?.ok) return null;
    const body = await res.json().catch(() => null) as { foods?: FdcFood[] } | null;
    items = normalizeSearch(body?.foods ?? [], 3);
    await db.from('food_search_cache').upsert({ query: cacheKey, items, fetched_at: new Date().toISOString() });
  }
  const top = items[0];
  return top ? { per100: top.per100, sourceId: top.sourceId } : null;
}

async function ground(items: RawItem[]): Promise<RawItem[]> {
  return Promise.all(items.map(async (it) => (it.basis === 'label' ? it : applyGrounding(it, await usdaMatch(it.query).catch(() => null)))));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!Deno.env.get('OPENAI_API_KEY')) return json({ error: 'not_configured' }, 503);
  const userId = await callerId(req);
  if (!userId) return json({ error: 'sign_in_required' }, 401);

  const body = await req.json().catch(() => null) as { image?: unknown; images?: unknown; hint?: unknown } | null;
  const hint = cleanHint(body?.hint);
  const images = cleanImages(body);
  if (images === 'bad') return json({ error: 'bad_image' }, 400);
  if (!estimateInput(images, hint)) return json({ error: 'bad_image' }, 400);

  if (!(await isPro(userId))) return json({ error: 'pro_required' }, 403);
  const { data: allowed } = await admin().rpc('bump_rate', { p_bucket: `photo:${userId}`, p_window_start: dayWindow(), p_max: PHOTOS_PER_DAY });
  if (allowed === false) return json({ error: 'daily_limit' }, 429);

  const primary = Deno.env.get('OPENAI_MODEL') || 'gpt-5.6-terra';
  const fallback = Deno.env.get('OPENAI_FALLBACK_MODEL') || 'gpt-5.6-luna';
  let raw: unknown;
  try {
    raw = await estimate(primary, images, hint, 40_000);
  } catch {
    try { raw = await estimate(fallback, images, hint, 25_000); } catch { return json({ error: 'estimate_failed' }, 502); }
  }
  const parsed = parseEstimate(raw);
  if (parsed === null) return json({ error: 'estimate_failed' }, 502);
  // The cross-check never blocks the answer: past 5 s the model's own values go out.
  const grounded = await Promise.race([
    ground(parsed.items),
    new Promise<RawItem[]>((resolve) => setTimeout(() => resolve(parsed.items), 5000)),
  ]);
  return json({ items: grounded.map(publicItem), ...(parsed.mealName ? { mealName: parsed.mealName } : {}) });
});
