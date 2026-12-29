// Paywall offer wording (A2/A4). Pure → tested. Every number comes from the store offer, never hard-coded.
// Apple guideline 3.1.2: price, period, offer terms and the auto-renew disclosure on every option.

export type Intro =
  | { kind: 'free_trial'; days: number; label: string }
  | { kind: 'pay_up_front'; priceString: string; periodLabel: string };

/** The slice of RevenueCat's introPrice we read. */
export interface IntroLike { price: number; priceString: string; periodUnit: string; periodNumberOfUnits: number; cycles?: number }

const DAYS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };
const unitOf = (u: string) => u.toLowerCase().replace(/s$/, '');

/** "year", "3 months", "month", "7 days". */
function span(unit: string, n: number): string {
  const u = unitOf(unit);
  return n === 1 ? u : `${n} ${u}s`;
}

export function introFrom(intro: IntroLike | null | undefined): Intro | null {
  if (!intro) return null;
  const u = unitOf(intro.periodUnit);
  const units = intro.periodNumberOfUnits * Math.max(1, intro.cycles ?? 1);
  if (intro.price === 0) {
    const days = (DAYS[u] ?? 0) * units;
    if (!days) return null;
    return { kind: 'free_trial', days, label: days % 7 === 0 && days < 30 ? `${days} days free` : `${units} ${u}${units === 1 ? '' : 's'} free` };
  }
  return { kind: 'pay_up_front', priceString: intro.priceString, periodLabel: `first ${span(u, units)}` };
}

const DISCLOSURE = 'Auto-renews. Cancel anytime in Settings.';
const LEGAL = 'Cancel at least 24 hours before the end of the current period to avoid being charged again. Payment is charged to your Apple ID. Manage or cancel in Settings › Apple ID › Subscriptions.';

/** One-line offer summary under the price. */
export function offerLine(o: { priceString: string; period: string; intro: Intro | null }): string {
  if (o.intro?.kind === 'free_trial') return `${o.intro.label}, then ${o.priceString}/${o.period}. ${DISCLOSURE}`;
  if (o.intro?.kind === 'pay_up_front') return `${o.intro.priceString} for the ${o.intro.periodLabel}, then ${o.priceString}/${o.period}. ${DISCLOSURE}`;
  return `${o.priceString}/${o.period}. ${DISCLOSURE}`;
}

/** Full terms block (offer line + the legal detail). */
export function offerTerms(o: { priceString: string; period: string; intro: Intro | null }): string {
  return `${offerLine(o)} ${LEGAL}`;
}

/** Buy button label (Camp 2.0: "Continue with Pro"; a free trial says so, so the terms are never hidden). */
export function offerCta(o: { priceString: string; period: string; intro: Intro | null }): string {
  if (o.intro?.kind === 'free_trial') return `Start ${o.intro.label}`;
  return 'Continue with Pro';
}

/**
 * "Save 49%" on the yearly plan vs 12 months of monthly, from the store's own prices (rounded DOWN, never up).
 * No tag under 10% or when a price is missing — no invented savings.
 */
export function savingsLabel(yearly: number | null | undefined, monthly: number | null | undefined): string | null {
  if (!yearly || !monthly || monthly <= 0) return null;
  const pct = Math.floor((1 - yearly / (monthly * 12)) * 100);
  return pct >= 10 ? `Save ${pct}%` : null;
}

/** Part 10c trust line: every claim is true of the build (no ad or tracking SDKs, offline-first, Apple-managed billing). */
export const TRUST_LINE = 'No ads. No tracking. Works offline. Cancel anytime in iOS Settings.';

/**
 * Sign-in to subscribe: true when the buy button must be replaced by the sign-in buttons. A build where sign-in
 * isn't configured never blocks a purchase (the athlete would have no way through).
 */
export function mustSignInToBuy(o: { gate: boolean; signInAvailable: boolean; userId: string | null }): boolean {
  return o.gate && o.signInAvailable && !o.userId;
}

export const SIGN_IN_TO_BUY_LINE = 'Sign in to subscribe. Pro stays with your account, so it follows you to a new phone and your plan is backed up.';
