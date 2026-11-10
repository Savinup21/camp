// Fight Pass expiry, computed server-side from RevenueCat's validated purchase history (§6.1).
// Passes stack: each adds 12 weeks from max(purchase date, current expiry) — buying a second pass extends.
import { admin } from './auth.ts';

import { FIGHT_PASS_PRODUCT, stackPasses } from './stack.ts';

export { FIGHT_PASS_PRODUCT };

/** Fetch the user's purchases from RevenueCat (the RC app user id IS the Supabase user id) and store expiries. */
export async function recomputeFightPass(userId: string): Promise<{ ok: true; expiresAt: string | null } | { ok: false; error: string }> {
  const rc = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${Deno.env.get('REVENUECAT_SECRET_KEY')}` },
  });
  if (!rc.ok) return { ok: false, error: 'revenuecat_unavailable' };
  const body = await rc.json();
  const { rows, expiresAt } = stackPasses(body?.subscriber?.non_subscriptions?.[FIGHT_PASS_PRODUCT] ?? [], userId);
  if (rows.length > 0) {
    const { error } = await admin().from('fight_passes').upsert(rows, { onConflict: 'transaction_id' });
    if (error) return { ok: false, error: 'store_failed' };
  }
  return { ok: true, expiresAt };
}
