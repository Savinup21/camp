// Pro status from RevenueCat (§6.1): monthly or yearly subscription. Pure → tested.
// The 12-week Fight Pass was removed (D23) — monthly and yearly only.
import { PRODUCTS } from '../config';

/** The slice of RevenueCat's EntitlementInfo we use. */
export interface EntitlementLike {
  productIdentifier: string;
  expirationDate: string | null;
  willRenew: boolean;
  periodType: string; // 'NORMAL' | 'TRIAL' | 'INTRO'
}

export type ProPlan = 'monthly' | 'yearly' | 'unlocked' | null;

export interface ProDetails {
  pro: boolean;
  plan: ProPlan;
  /** Next renewal (willRenew) or end date. */
  until: string | null;
  willRenew: boolean;
  trial: boolean;
}

const PLAN: Record<string, ProPlan> = { [PRODUCTS.monthly]: 'monthly', [PRODUCTS.yearly]: 'yearly' };

export function proDetails(sub: EntitlementLike | null, unlocked: boolean): ProDetails {
  if (sub) {
    return { pro: true, plan: PLAN[sub.productIdentifier] ?? 'monthly', until: sub.expirationDate, willRenew: sub.willRenew, trial: sub.periodType === 'TRIAL' };
  }
  if (unlocked) return { pro: true, plan: 'unlocked', until: null, willRenew: false, trial: false };
  return { pro: false, plan: null, until: null, willRenew: false, trial: false };
}

/** Settings copy for the current plan. */
export function describePlan(d: ProDetails, fmt: (iso: string) => string): string {
  switch (d.plan) {
    case 'unlocked': return 'Pro unlocked for testing.';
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
