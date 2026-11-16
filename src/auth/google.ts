// Google sign-in (D20): native Google sheet → ID token → Supabase. Email only — no name, no contacts.
// Shown only when both client ids are configured AND the native module is in this binary.
// Expo Go doesn't ship RNGoogleSignin, so the library is required lazily — importing it eagerly crashes there.
import { TurboModuleRegistry } from 'react-native';
import { ENV, hasGoogle } from '../lib/env';

type GoogleLib = typeof import('@react-native-google-signin/google-signin');

let lib: GoogleLib | null | undefined;
function load(): GoogleLib | null {
  if (lib !== undefined) return lib;
  lib = null;
  if (!hasGoogle || !TurboModuleRegistry.get('RNGoogleSignin')) return lib;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const l = require('@react-native-google-signin/google-signin') as GoogleLib;
    // webClientId makes the ID token's audience the web client that Supabase verifies against.
    l.GoogleSignin.configure({ iosClientId: ENV.googleIosClientId, webClientId: ENV.googleWebClientId, scopes: ['email'] });
    lib = l;
  } catch {
    lib = null;
  }
  return lib;
}

/** Client ids set and the native module present (false in Expo Go). */
export const googleReady = (): boolean => load() !== null;

export type GoogleResult = { idToken: string } | { cancelled: true } | { error: string };

export async function googleIdToken(): Promise<GoogleResult> {
  const l = load();
  if (!l) return { error: 'Google sign-in isn’t available in this build.' };
  try {
    const res = await l.GoogleSignin.signIn();
    if (l.isCancelledResponse(res)) return { cancelled: true };
    if (!l.isSuccessResponse(res) || !res.data.idToken) return { error: 'Google didn’t return a sign-in token. Try again.' };
    return { idToken: res.data.idToken };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Google sign-in failed.' };
  }
}

/** Forget the Google session on this phone (sign-out / account deletion). Never throws. */
export async function googleSignOut(revoke = false): Promise<void> {
  const l = load();
  if (!l) return;
  try {
    if (revoke) await l.GoogleSignin.revokeAccess();
    await l.GoogleSignin.signOut();
  } catch {
    // not signed in with Google — fine
  }
}
