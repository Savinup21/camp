// App-wide config. The app name lives in app-identity.json (read here and by app.config.ts).
import identity from './app-identity.json';

/** Single source: src/app-identity.json (also read by app.config.ts). */
export const APP_NAME: string = identity.name;
export const APP_PROMISE = 'Your lifting knows what you did in the ring.';

export const FEATURES = {
  /**
   * Pro unlocked without a purchase — TestFlight only (§6.6). The production EAS profile sets it to false and
   * scripts/check-release-env.js fails the build if it's ever true there.
   */
  PRO_UNLOCKED: process.env.EXPO_PUBLIC_PRO_UNLOCKED === 'true',
} as const;

export const PRODUCTS = {
  monthly: 'camp_monthly',
  yearly: 'camp_yearly',
  fightPass: 'camp_fight_pass_12w',
} as const;
export const ENTITLEMENT_PRO = 'pro';
export const FIGHT_PASS_WEEKS = 12;

export const LINKS = {
  privacy: 'https://savinup21.github.io/camp-legal/privacy.html',
  terms: 'https://savinup21.github.io/camp-legal/terms.html',
  support: 'mailto:savinu083@gmail.com',
  manageSubscriptions: 'https://apps.apple.com/account/subscriptions',
} as const;

export { DISCLAIMER, WEIGHT_CUT_MESSAGE } from './engine/safety';
