// Food-photo estimate (D8): the ONLY LLM call in the app. Signed-in Pro users, 30 photos/day.
// POST { image?: <base64 JPEG ≤ ~1.5 MB>, hint?: string } → { items: PhotoItem[] }. A photo, a description, or both
// (text-only estimate, from FormX). Text-only counts toward the same daily limit. The photo is never stored or logged.
// Env: OPENAI_API_KEY, OPENAI_MODEL (default gpt-5.6-terra), OPENAI_FALLBACK_MODEL (default gpt-5.6-luna),
//      REVENUECAT_SECRET_KEY, PHOTO_PRO_BYPASS=true on a staging project only. TestFlight uses production, so
//      testers are listed in PHOTO_TESTER_IDS (comma-separated Supabase user ids) instead.
// gpt-5.6 models reject max_tokens/temperature → max_completion_tokens, default temperature.
import { admin, callerId, cors, json } from '../_shared/auth.ts';
import {
  base64Bytes, cleanHint, dayWindow, estimateInput, isTester, MAX_IMAGE_BYTES, parsePhotoEstimate, photoPrompt, PHOTO_INSTRUCTIONS, PHOTO_SCHEMA, PHOTOS_PER_DAY, rcHasPro,
} from '../_shared/foodPhoto.ts';

async function isPro(userId: string): Promise<boolean> {
  if (Deno.env.get('PHOTO_PRO_BYPASS') === 'true') return true;
  if (isTester(userId, Deno.env.get('PHOTO_TESTER_IDS'))) return true;
  const rc = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${Deno.env.get('REVENUECAT_SECRET_KEY')}` }, signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return !!rc?.ok && rcHasPro(await rc.json());
}

async function estimate(model: string, image: string, hint: string, timeoutMs: number): Promise<unknown> {
  const content = image
    ? [
      { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, detail: 'low' } },
      { type: 'text', text: photoPrompt(hint) },
    ]
    : [{ type: 'text', text: photoPrompt(hint, false) }];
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
      max_completion_tokens: 1200,
    }),
  });
  if (!res.ok) throw new Error(`openai_${res.status}`);
  const body = await res.json() as { choices?: { message?: { content?: string } }[] };
  return body.choices?.[0]?.message?.content ?? null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!Deno.env.get('OPENAI_API_KEY')) return json({ error: 'not_configured' }, 503);
  const userId = await callerId(req);
  if (!userId) return json({ error: 'sign_in_required' }, 401);

  const body = await req.json().catch(() => null) as { image?: unknown; hint?: unknown } | null;
  const hint = cleanHint(body?.hint);
  const image = typeof body?.image === 'string' ? body.image.replace(/^data:image\/\w+;base64,/, '') : '';
  if (!estimateInput(image, hint)) return json({ error: 'bad_image' }, 400);
  if (image && !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) return json({ error: 'bad_image' }, 400);
  if (base64Bytes(image) > MAX_IMAGE_BYTES) return json({ error: 'image_too_large' }, 413);

  if (!(await isPro(userId))) return json({ error: 'pro_required' }, 403);
  const { data: allowed } = await admin().rpc('bump_rate', { p_bucket: `photo:${userId}`, p_window_start: dayWindow(), p_max: PHOTOS_PER_DAY });
  if (allowed === false) return json({ error: 'daily_limit' }, 429);

  const primary = Deno.env.get('OPENAI_MODEL') || 'gpt-5.6-terra';
  const fallback = Deno.env.get('OPENAI_FALLBACK_MODEL') || 'gpt-5.6-luna';
  let raw: unknown;
  try {
    raw = await estimate(primary, image, hint, 25_000);
  } catch {
    try { raw = await estimate(fallback, image, hint, 15_000); } catch { return json({ error: 'estimate_failed' }, 502); }
  }
  const items = parsePhotoEstimate(raw);
  if (items === null) return json({ error: 'estimate_failed' }, 502);
  return json({ items });
});
