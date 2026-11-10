// Pure Fight Pass stacking — no Deno/npm imports, so Jest tests it directly.
export const FIGHT_PASS_PRODUCT = 'camp_fight_pass_12w';
const PASS_MS = 12 * 7 * 24 * 60 * 60 * 1000;

interface NonSub { id: string; purchase_date: string; store_transaction_id?: string }

/** Stacks passes in purchase order. Exported for the pure test in __tests__. */
export function stackPasses(purchases: readonly NonSub[], userId: string) {
  let expiry = 0;
  const rows = [...purchases]
    .sort((a, b) => Date.parse(a.purchase_date) - Date.parse(b.purchase_date))
    .map((p) => {
      const start = Math.max(Date.parse(p.purchase_date), expiry);
      expiry = start + PASS_MS;
      return {
        transaction_id: p.store_transaction_id ?? p.id, user_id: userId, product_id: FIGHT_PASS_PRODUCT,
        purchased_at: p.purchase_date, expires_at: new Date(expiry).toISOString(),
      };
    });
  return { rows, expiresAt: rows.length ? new Date(expiry).toISOString() : null };
}

