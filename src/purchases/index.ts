// RevenueCat wrapper. Everything is a no-op when no API key is configured.
import Constants from 'expo-constants';
import Purchases, { type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { ENTITLEMENT_PRO, PRODUCTS } from '../config';
import { ENV, hasRevenueCat } from '../lib/env';
import { introFrom, type Intro } from './offerCopy';

let configured = false;

/** Expo Go has no native App Store: RevenueCat rejects any real key there. Purchases stay off (paywall says so). */
const inExpoGo = (): boolean => Constants.executionEnvironment === 'storeClient';

export function configurePurchases(userId: string | null): void {
  if (!hasRevenueCat || configured || inExpoGo()) return;
  try {
    // The SDK can throw, or return a rejected promise (its normalizing proxy) — catch both, never crash.
    const r = Purchases.configure({ apiKey: ENV.revenueCatIosKey, appUserID: userId }) as unknown;
    configured = true;
    if (r && typeof (r as Promise<unknown>).catch === 'function') (r as Promise<unknown>).catch(() => { configured = false; });
  } catch {
    configured = false;
  }
}

export const purchasesReady = () => configured;

export async function identifyPurchases(userId: string | null): Promise<void> {
  if (!configured) return;
  try {
    if (userId) await Purchases.logIn(userId);
    else await Purchases.logOut();
  } catch {
    // logOut throws when already anonymous — fine
  }
}

export type ProductId = (typeof PRODUCTS)[keyof typeof PRODUCTS];

export interface PaywallOption {
  productId: ProductId;
  priceString: string;
  /** Numeric store price (for the savings tag only — every price shown is the store's own string). */
  price: number;
  /** "month" | "year" */
  period: string;
  /** Whatever introductory offer the store returns right now (free trial, pay up front, or none). */
  intro: Intro | null;
  perMonth: string | null;
  pkg: PurchasesPackage;
}

const ORDER: ProductId[] = [PRODUCTS.yearly, PRODUCTS.monthly];
const PERIOD: Record<ProductId, string> = { [PRODUCTS.monthly]: 'month', [PRODUCTS.yearly]: 'year' };

/**
 * Store products in display order. Prices only ever come from RevenueCat offerings (§6.1) — when the store
 * can't be reached the paywall says so and offers a retry; nothing is hard-coded.
 */
export async function loadOptions(): Promise<{ options: PaywallOption[]; live: boolean }> {
  if (!configured) return { options: [], live: false };
  try {
    const offerings = await Purchases.getOfferings();
    const pkgs = offerings.current?.availablePackages ?? [];
    const options = ORDER.flatMap((id): PaywallOption[] => {
      const pkg = pkgs.find((x) => x.product.identifier === id);
      if (!pkg) return [];
      return [{
        productId: id, priceString: pkg.product.priceString, price: pkg.product.price, period: PERIOD[id], intro: introFrom(pkg.product.introPrice),
        perMonth: id === PRODUCTS.yearly ? pkg.product.pricePerMonthString : null,
        pkg,
      }];
    });
    return { options, live: options.length > 0 };
  } catch {
    return { options: [], live: false };
  }
}

export type BuyResult = { ok: true; info: CustomerInfo } | { ok: false; cancelled: boolean; message: string };

export async function buy(pkg: PurchasesPackage): Promise<BuyResult> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { ok: true, info: customerInfo };
  } catch (e) {
    const err = e as { userCancelled?: boolean | null; message?: string };
    return { ok: false, cancelled: !!err.userCancelled, message: err.message ?? 'Purchase didn’t go through.' };
  }
}

export async function restore(): Promise<CustomerInfo | null> {
  if (!configured) return null;
  return Purchases.restorePurchases();
}

export function hasProEntitlement(info: CustomerInfo | null): boolean {
  return !!info?.entitlements.active[ENTITLEMENT_PRO];
}

export async function currentInfo(): Promise<CustomerInfo | null> {
  if (!configured) return null;
  try { return await Purchases.getCustomerInfo(); } catch { return null; }
}

export function onInfoChange(fn: (info: CustomerInfo) => void): () => void {
  if (!configured) return () => undefined;
  Purchases.addCustomerInfoUpdateListener(fn);
  return () => { Purchases.removeCustomerInfoUpdateListener(fn); };
}

/**
 * A3: Apple's offer-code sheet (iOS 14+). Apple doesn't say whether a code was redeemed, so we remember when the
 * sheet opened; ProProvider tracks `offer_code_redeemed` if Pro turns on shortly after. The code is never seen.
 */
let codeSheetAt = 0;
export async function presentCodeSheet(): Promise<boolean> {
  if (!configured) return false;
  try { codeSheetAt = Date.now(); await Purchases.presentCodeRedemptionSheet(); return true; } catch { return false; }
}
/** True (once) if Pro arrived within 15 minutes of opening the code sheet. */
export function takeCodeRedemption(nowMs = Date.now()): boolean {
  const hit = codeSheetAt > 0 && nowMs - codeSheetAt < 15 * 60_000;
  if (hit) codeSheetAt = 0;
  return hit;
}
