// App-wide config. The app name lives in app-identity.json (read here and by app.config.ts).
import identity from './app-identity.json';

/** Single source: src/app-identity.json (also read by app.config.ts). */
export const APP_NAME: string = identity.name;
/** Sport-neutral promise (B5). Per-sport version: welcomePromise(sport) in src/ui/sportCopy.ts. */
export const APP_PROMISE = 'Plans your lifting around your fight training.';

export const FEATURES = {
  /**
   * Pro unlocked without a purchase — TestFlight only (§6.6). The production EAS profile sets it to false and
   * scripts/check-release-env.js fails the build if it's ever true there.
   */
  PRO_UNLOCKED: process.env.EXPO_PUBLIC_PRO_UNLOCKED === 'true',
  /**
   * "Redeem a code" (Apple's offer-code sheet) on the paywall and in Settings. Off unless set: v1.0 releases without
   * offer codes, and the release guard fails a production build that turns it on.
   */
  OFFER_CODES: process.env.EXPO_PUBLIC_OFFER_CODES === 'true',
} as const;

export const PRODUCTS = {
  monthly: 'camp_pro_monthly',
  yearly: 'camp_pro_yearly',
} as const;
export const ENTITLEMENT_PRO = 'pro';

/** A4: founding (pay-up-front) yearly price runs through this date, America/New_York. The 7-day trial returns the day after. */
export const LAUNCH_OFFER_END = '2027-01-07';

/**
 * FALLBACK COPY ONLY — marketing text when the store can't be reached. Real prices come only from RevenueCat
 * offerings; the paywall never shows these as a price to buy at. Keep in step with App Store Connect.
 */
export const FALLBACK_PRICE_COPY = { monthly: '$4.99/month', yearly: '$29.99/year' } as const;

export const LINKS = {
  privacy: 'https://savinup21.github.io/camp-legal/privacy.html',
  terms: 'https://savinup21.github.io/camp-legal/terms.html',
  support: 'mailto:savinu083@gmail.com',
  manageSubscriptions: 'https://apps.apple.com/account/subscriptions',
  /** Public feedback board (Canny / UserJot free tier). Link only: no SDK, no user id passed. Empty = row hidden. */
  feedbackBoard: '',
} as const;

export { DISCLAIMER, WEIGHT_CUT_MESSAGE } from './engine/safety';
