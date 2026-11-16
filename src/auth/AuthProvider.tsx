// Sign in with Apple or Google (D20) → Supabase. Optional; needed so data + purchases survive a reinstall / new phone.
// Email only (no name). Apple is always offered next to Google (App Store guideline 4.8).
import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getDb } from '../db/client';
import { newId } from '../lib/ids';
import { configurePurchases, identifyPurchases } from '../purchases';

import { googleIdToken, googleReady, googleSignOut } from './google';
import { resetSyncCursors } from '../sync/engine';
import { syncNow } from '../sync/runner';
import { supabase } from '../sync/supabase';

interface AuthState {
  /** Availability checks finished — don't act on `available` before this. */
  ready: boolean;
  /** Supabase configured and at least one sign-in method available on this device. */
  available: boolean;
  /** Sign in with Apple available (always offered when Google is). */
  appleAvailable: boolean;
  /** Google sign-in configured in this build. */
  googleAvailable: boolean;
  /** How the current account signed in. */
  provider: 'apple' | 'google' | null;
  session: Session | null;
  userId: string | null;
  /** Account email (Apple: often a private relay address). */
  email: string | null;
  /** Sign in with Apple. */
  signIn(): Promise<{ ok: boolean; error?: string }>;
  signInWithGoogle(): Promise<{ ok: boolean; error?: string }>;
  signOut(): Promise<void>;
  /** Server-side account deletion (cascade). Caller wipes local data. */
  deleteRemoteAccount(): Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

const providerOf = (s: Session | null): AuthState['provider'] => {
  const p = s?.user.app_metadata?.provider;
  return p === 'apple' || p === 'google' ? p : null;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [appleOk, setAppleOk] = useState(false);
  const [appleChecked, setAppleChecked] = useState(false);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    AppleAuthentication.isAvailableAsync().then(setAppleOk).catch(() => setAppleOk(false)).finally(() => setAppleChecked(true));
    if (!supabase) { configurePurchases(null); setBooted(true); return undefined; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      configurePurchases(data.session?.user.id ?? null);
      setBooted(true);
      if (data.session) void syncNow();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async () => {
    if (!supabase) return { ok: false, error: 'Sign-in isn’t set up in this build.' };
    try {
      const rawNonce = newId();
      const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const cred = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL], nonce: hashed });
      if (!cred.identityToken) return { ok: false, error: 'Apple didn’t return a sign-in token. Try again.' };
      const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken, nonce: rawNonce });
      if (error || !data.user) return { ok: false, error: error?.message ?? 'Sign-in failed.' };
      // Let the server keep Apple's refresh token so account deletion can revoke it (guideline 5.1.1(v)).
      if (cred.authorizationCode) {
        void supabase.functions.invoke('apple-link', { method: 'POST', body: { code: cred.authorizationCode } }).catch(() => undefined);
      }
      await identifyPurchases(data.user.id);
      await syncNow();
      return { ok: true };
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'ERR_REQUEST_CANCELED') return { ok: false };
      return { ok: false, error: e instanceof Error ? e.message : 'Sign-in failed.' };
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { ok: false, error: 'Sign-in isn’t set up in this build.' };
    const g = await googleIdToken();
    if ('cancelled' in g) return { ok: false };
    if ('error' in g) return { ok: false, error: g.error };
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: g.idToken });
    if (error || !data.user) return { ok: false, error: error?.message ?? 'Sign-in failed.' };
    await identifyPurchases(data.user.id);
    await syncNow();
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await syncNow(); // push anything pending first
    await supabase.auth.signOut();
    await googleSignOut();
    await identifyPurchases(null);
    await resetSyncCursors(await getDb());
  }, []);

  const deleteRemoteAccount = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error) throw new Error('Couldn’t reach the server to delete your account. Check your connection and try again.');
    await supabase.auth.signOut();
    await googleSignOut(true); // also revoke Camp's Google access
    await identifyPurchases(null);
  }, []);

  const value = useMemo<AuthState>(() => ({
    ready: appleChecked,
    available: !!supabase && (appleOk || googleReady()),
    appleAvailable: !!supabase && appleOk,
    googleAvailable: !!supabase && googleReady(),
    provider: providerOf(session),
    session,
    userId: session?.user.id ?? null,
    email: session?.user.email ?? null,
    signIn, signInWithGoogle, signOut, deleteRemoteAccount,
  }), [appleOk, appleChecked, session, signIn, signInWithGoogle, signOut, deleteRemoteAccount]);

  if (!booted) return null;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
