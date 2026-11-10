// Recompute the caller's Fight Pass expiry (called by the app after a purchase / restore).
// A caller can only ever look up their own purchases: the RevenueCat app user id is their Supabase user id.
// Env: REVENUECAT_SECRET_KEY (v1 secret API key), SUPABASE_* (provided by the platform).
import { callerId, cors, json } from '../_shared/auth.ts';
import { recomputeFightPass } from '../_shared/fightPass.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const userId = await callerId(req);
  if (!userId) return json({ error: 'unauthorized' }, 401);
  const r = await recomputeFightPass(userId);
  return r.ok ? json({ expiresAt: r.expiresAt }) : json({ error: r.error }, r.error === 'revenuecat_unavailable' ? 502 : 500);
});
