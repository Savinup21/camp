// RevenueCat wrapper. Everything is a no-op when no API key is configured.
import Purchases, { type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { ENTITLEMENT_PRO, PRODUCTS } from '../config';
import { ENV, hasRevenueCat } from '../lib/env';

let configured = false;

export function configurePurchases(userId: string | null): void {
  if (!hasRevenueCat || configured) return;
  Purchases.configure({ apiKey: ENV.revenueCatIosKey, appUserID: userId });
  configured = true;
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
  /** "month" | "year" | "12 weeks" */
  period: string;
  /** e.g. "7-day free trial" */
  trial: string | null;
  perMonth: string | null;
  renews: boolean;
  pkg: PurchasesPackage;
}

const ORDER: ProductId[] = [PRODUCTS.yearly, PRODUCTS.monthly, PRODUCTS.fightPass];
const PERIOD: Record<ProductId, string> = { [PRODUCTS.monthly]: 'month', [PRODUCTS.yearly]: 'year', [PRODUCTS.fightPass]: '12 weeks' };

function trialLabel(pkg: PurchasesPackage): string | null {
  const intro = pkg.product.introPrice;
  if (!intro || intro.price !== 0) return null;
  const unit = intro.periodUnit.toLowerCase().replace(/s$/, '');
  const n = intro.periodNumberOfUnits;
  return unit === 'week' && n === 1 ? '7-day free trial' : `${n}-${unit} free trial`;
}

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
        productId: id, priceString: pkg.product.priceString, period: PERIOD[id], trial: trialLabel(pkg),
        perMonth: id === PRODUCTS.yearly ? pkg.product.pricePerMonthString : null,
        renews: id !== PRODUCTS.fightPass, pkg,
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
