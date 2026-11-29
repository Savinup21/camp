// Single source of truth for "is this athlete pro?" (§6.1):
// PRO_UNLOCKED build flag (TestFlight), or the RevenueCat `pro` entitlement (monthly / yearly).
// Cached locally so Pro works offline; re-validated on foreground.
import type { CustomerInfo } from 'react-native-purchases';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { ENTITLEMENT_PRO, FEATURES } from '../config';
import { useAuth } from '../auth/AuthProvider';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import { proDetails, type EntitlementLike, type ProDetails } from './entitlement';
import { currentInfo, onInfoChange, takeCodeRedemption } from './index';
import { track } from '../analytics/track';

export type ProSource = 'tester' | 'subscription' | null;

interface ProState extends ProDetails {
  source: ProSource;
  /** The cached entitlement has been read (before that, `pro` is false only because nothing is known yet). */
  ready: boolean;
  /** Re-read entitlements (after purchase / restore). */
  refresh(info?: CustomerInfo | null): Promise<void>;
}

const CACHE_KEY = 'pro_cache';
interface Cache { sub: EntitlementLike | null }

const Ctx = createContext<ProState | null>(null);

function entitlementOf(info: CustomerInfo | null): EntitlementLike | null {
  const e = info?.entitlements.active[ENTITLEMENT_PRO];
  return e ? { productIdentifier: e.productIdentifier, expirationDate: e.expirationDate, willRenew: e.willRenew, periodType: e.periodType } : null;
}

export function ProProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const [cache, setCache] = useState<Cache>({ sub: null });
  const [ready, setReady] = useState(false);

  const hadSub = useRef(false);
  const store = useCallback((next: Cache) => {
    // Pro just turned on right after the offer-code sheet → count a redemption (the code itself is never seen).
    if (!hadSub.current && next.sub && takeCodeRedemption()) track('offer_code_redeemed', { product: next.sub.productIdentifier });
    hadSub.current = !!next.sub;
    setCache(next);
    void getDb().then((db) => kvSet(db, CACHE_KEY, JSON.stringify(next))).catch(() => undefined);
  }, []);

  const refresh = useCallback(async (info?: CustomerInfo | null) => {
    const live = info === undefined ? await currentInfo() : info;
    // No answer from RevenueCat (offline / not configured) → keep the cached entitlement until it expires.
    if (live) store({ sub: entitlementOf(live) });
  }, [store]);

  useEffect(() => {
    void getDb().then((db) => kvGet(db, CACHE_KEY)).then((raw) => {
      if (raw) { const c = JSON.parse(raw) as Partial<Cache>; hadSub.current = !!c.sub; setCache({ sub: c.sub ?? null }); }
    }).catch(() => undefined).finally(() => setReady(true));
  }, []);
  useEffect(() => { void refresh(); }, [refresh, userId]);
  useEffect(() => onInfoChange((info) => store({ sub: entitlementOf(info) })), [store]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const value = useMemo<ProState>(() => {
    // A cached subscription only counts until its expiry date (offline grace never outlives the period).
    const sub = cache.sub && (!cache.sub.expirationDate || Date.parse(cache.sub.expirationDate) > Date.now()) ? cache.sub : null;
    const d = proDetails(sub, FEATURES.PRO_UNLOCKED);
    const source: ProSource = d.plan === 'unlocked' ? 'tester' : d.plan ? 'subscription' : null;
    return { ...d, source, ready, refresh };
  }, [cache, ready, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePro(): ProState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePro must be used inside ProProvider');
  return ctx;
}
