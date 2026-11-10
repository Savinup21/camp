// Pro status from RevenueCat + the server-computed Fight Pass (§6.1). Pure → tested.
import { PRODUCTS } from '../config';

/** The slice of RevenueCat's EntitlementInfo we use. */
export interface EntitlementLike {
  productIdentifier: string;
  expirationDate: string | null;
  willRenew: boolean;
  periodType: string; // 'NORMAL' | 'TRIAL' | 'INTRO'
}

export type ProPlan = 'monthly' | 'yearly' | 'fight_pass' | 'unlocked' | null;

export interface ProDetails {
  pro: boolean;
  plan: ProPlan;
  /** Subscription: next renewal (willRenew) or end date. Fight pass: expiry. */
  until: string | null;
  willRenew: boolean;
  trial: boolean;
  fightPassDaysLeft: number | null;
}

const PLAN: Record<string, ProPlan> = { [PRODUCTS.monthly]: 'monthly', [PRODUCTS.yearly]: 'yearly' };

export function proDetails(sub: EntitlementLike | null, fightPassUntil: string | null, unlocked: boolean, now: number = Date.now()): ProDetails {
  const pass = fightPassUntil && Date.parse(fightPassUntil) > now ? fightPassUntil : null;
  const daysLeft = pass ? Math.ceil((Date.parse(pass) - now) / 86_400_000) : null;
  if (sub) {
    return {
      pro: true, plan: PLAN[sub.productIdentifier] ?? 'monthly', until: sub.expirationDate, willRenew: sub.willRenew,
      trial: sub.periodType === 'TRIAL', fightPassDaysLeft: daysLeft,
    };
  }
  if (pass) return { pro: true, plan: 'fight_pass', until: pass, willRenew: false, trial: false, fightPassDaysLeft: daysLeft };
  if (unlocked) return { pro: true, plan: 'unlocked', until: null, willRenew: false, trial: false, fightPassDaysLeft: null };
  return { pro: false, plan: null, until: null, willRenew: false, trial: false, fightPassDaysLeft: null };
}

/** Settings copy for the current plan. */
export function describePlan(d: ProDetails, fmt: (iso: string) => string): string {
  switch (d.plan) {
    case 'unlocked': return 'Pro unlocked for testing.';
    case 'fight_pass': return `Fight Pass — ${d.fightPassDaysLeft} day${d.fightPassDaysLeft === 1 ? '' : 's'} left (until ${fmt(d.until!)}).`;
    case 'monthly':
    case 'yearly': {
      const name = d.plan === 'monthly' ? 'Monthly' : 'Yearly';
      const when = d.until ? fmt(d.until) : null;
      if (d.trial) return `${name} — free trial${when ? `, ${d.willRenew ? 'first payment' : 'ends'} ${when}` : ''}.`;
      if (!when) return `${name}.`;
      return d.willRenew ? `${name} — renews ${when}.` : `${name} — ends ${when}. It won’t renew.`;
    }
    default: return 'Free — your first week, check-ins, the logger and your history.';
  }
}
