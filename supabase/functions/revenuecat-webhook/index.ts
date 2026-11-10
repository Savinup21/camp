// RevenueCat webhook (§6.1, §6.2):
// • records lifecycle events in revenue_events (trial-to-paid needs renewals the app never sees),
// • recomputes the Fight Pass expiry server-side, so a pass is credited even if the app closes right after buying. RevenueCat sends `Authorization: <REVENUECAT_WEBHOOK_AUTH>` (set in the
// RevenueCat dashboard); anything else is rejected. The event is only a trigger: the expiry is computed from
// RevenueCat's own validated purchase history, never from the webhook body.
import { admin, json } from '../_shared/auth.ts';
import { FIGHT_PASS_PRODUCT, recomputeFightPass } from '../_shared/fightPass.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const expected = Deno.env.get('REVENUECAT_WEBHOOK_AUTH');
  if (!expected || req.headers.get('Authorization') !== expected) return json({ error: 'unauthorized' }, 401);
  const body = await req.json().catch(() => null) as {
    event?: { id?: string; type?: string; product_id?: string; app_user_id?: string; period_type?: string; event_timestamp_ms?: number };
  } | null;
  const ev = body?.event;
  if (!ev?.id || !ev.type || !ev.product_id) return json({ ignored: true });
  // Anonymous RevenueCat ids ($RCAnonymousID…) map to no account.
  const userId = ev.app_user_id && UUID.test(ev.app_user_id) ? ev.app_user_id : null;
  const { error } = await admin().from('revenue_events').upsert({
    id: ev.id, user_id: userId, type: ev.type, product_id: ev.product_id, period_type: ev.period_type ?? null,
    event_at: new Date(ev.event_timestamp_ms ?? Date.now()).toISOString(),
  }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) return json({ error: 'store_failed' }, 500);
  if (ev.product_id !== FIGHT_PASS_PRODUCT || !userId) return json({ ok: true });
  const r = await recomputeFightPass(userId);
  return r.ok ? json({ ok: true }) : json({ error: r.error }, 502); // non-2xx → RevenueCat retries
});
