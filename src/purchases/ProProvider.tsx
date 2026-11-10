// Single source of truth for "is this athlete pro?" (§6.1):
// PRO_UNLOCKED build flag (TestFlight), or RevenueCat `pro` entitlement (monthly/yearly), or an unexpired
// server-computed Fight Pass. Cached locally so Pro works offline; re-validated on foreground.
import type { CustomerInfo } from 'react-native-purchases';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { ENTITLEMENT_PRO, FEATURES } from '../config';
import { useAuth } from '../auth/AuthProvider';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import { supabase } from '../sync/supabase';
import { proDetails, type EntitlementLike, type ProDetails } from './entitlement';
import { currentInfo, onInfoChange } from './index';

export type ProSource = 'tester' | 'subscription' | 'fight_pass' | null;

interface ProState extends ProDetails {
  source: ProSource;
  fightPassUntil: string | null;
  /** Re-read entitlements + fight pass (after purchase / restore). */
  refresh(info?: CustomerInfo | null): Promise<void>;
}

const CACHE_KEY = 'pro_cache';
interface Cache { sub: EntitlementLike | null; fightPassUntil: string | null }

const Ctx = createContext<ProState | null>(null);

function entitlementOf(info: CustomerInfo | null): EntitlementLike | null {
  const e = info?.entitlements.active[ENTITLEMENT_PRO];
  return e ? { productIdentifier: e.productIdentifier, expirationDate: e.expirationDate, willRenew: e.willRenew, periodType: e.periodType } : null;
}

async function fetchFightPass(sync: boolean): Promise<string | null | undefined> {
  if (!supabase) return null;
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return null;
  if (sync) await supabase.functions.invoke('sync-fight-pass', { method: 'POST' }).catch(() => undefined);
  const { data, error } = await supabase.from('fight_passes').select('expires_at').order('expires_at', { ascending: false }).limit(1);
  if (error) return undefined; // offline → keep the cached value
  return (data?.[0] as { expires_at?: string } | undefined)?.expires_at ?? null;
}

export function ProProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const [cache, setCache] = useState<Cache>({ sub: null, fightPassUntil: null });

  const store = useCallback((next: Cache) => {
    setCache(next);
    void getDb().then((db) => kvSet(db, CACHE_KEY, JSON.stringify(next))).catch(() => undefined);
  }, []);

  const refresh = useCallback(async (info?: CustomerInfo | null) => {
    const live = info === undefined ? await currentInfo() : info;
    const pass = await fetchFightPass(info !== undefined);
    setCache((prev) => {
      // No answer from RevenueCat (offline / not configured) → keep the cached entitlement until it expires.
      const sub = live ? entitlementOf(live) : prev.sub;
      const next = { sub, fightPassUntil: pass === undefined ? prev.fightPassUntil : pass };
      void getDb().then((db) => kvSet(db, CACHE_KEY, JSON.stringify(next))).catch(() => undefined);
      return next;
    });
  }, []);

  useEffect(() => {
    void getDb().then((db) => kvGet(db, CACHE_KEY)).then((raw) => { if (raw) setCache(JSON.parse(raw) as Cache); }).catch(() => undefined);
  }, []);
  useEffect(() => { void refresh(); }, [refresh, userId]);
  useEffect(() => onInfoChange((info) => setCache((prev) => { const next = { ...prev, sub: entitlementOf(info) }; store(next); return next; })), [store]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const value = useMemo<ProState>(() => {
    // A cached subscription only counts until its expiry date (offline grace never outlives the period).
    const sub = cache.sub && (!cache.sub.expirationDate || Date.parse(cache.sub.expirationDate) > Date.now()) ? cache.sub : null;
    const d = proDetails(sub, cache.fightPassUntil, FEATURES.PRO_UNLOCKED);
    const source: ProSource = d.plan === 'unlocked' ? 'tester' : d.plan === 'fight_pass' ? 'fight_pass' : d.plan ? 'subscription' : null;
    return { ...d, source, fightPassUntil: d.plan === 'fight_pass' || d.fightPassDaysLeft !== null ? cache.fightPassUntil : null, refresh };
  }, [cache, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePro(): ProState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePro must be used inside ProProvider');
  return ctx;
}
