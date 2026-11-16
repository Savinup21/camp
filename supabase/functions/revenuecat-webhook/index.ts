// RevenueCat webhook → public.revenue_events (feeds trial_to_paid, plan_mix, renewals and gym attribution views).
// RevenueCat sends `Authorization: <REVENUECAT_WEBHOOK_AUTH>`; anything else is rejected.
// The Fight Pass expiry step was removed with the pass (D23); this now only records events.
import { admin, json } from '../_shared/auth.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const expected = Deno.env.get('REVENUECAT_WEBHOOK_AUTH');
  if (!expected || req.headers.get('Authorization') !== expected) return json({ error: 'unauthorized' }, 401);
  const body = await req.json().catch(() => null) as {
    event?: {
      id?: string; type?: string; product_id?: string; app_user_id?: string; period_type?: string; event_timestamp_ms?: number;
      offer_code?: string | null; price?: number | null; store?: string | null;
    };
  } | null;
  const ev = body?.event;
  if (!ev?.id || !ev.type || !ev.product_id) return json({ ignored: true });
  // Anonymous RevenueCat ids ($RCAnonymousID…) map to no account.
  const userId = ev.app_user_id && UUID.test(ev.app_user_id) ? ev.app_user_id : null;
  const { error } = await admin().from('revenue_events').upsert({
    id: ev.id, user_id: userId, type: ev.type, product_id: ev.product_id, period_type: ev.period_type ?? null,
    event_at: new Date(ev.event_timestamp_ms ?? Date.now()).toISOString(),
    // Gym attribution (D28): the offer code's reference name, mapped to a gym in public.gym_offers.
    offer_code: ev.offer_code || null, price_usd: typeof ev.price === 'number' ? ev.price : null,
    store: ev.store ?? null, rc_user_id: ev.app_user_id ?? null,
  }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) return json({ error: 'store_failed' }, 500); // non-2xx → RevenueCat retries
  return json({ ok: true });
});
