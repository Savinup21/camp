// Runs sync in the background: on sign-in, on app foreground, and a few seconds after local writes.
// Never blocks the UI; failures just wait for the next trigger (data is safe locally).
import { AppState } from 'react-native';
import { getDb } from '../db/client';
import { syncAll } from './engine';
import { supabase, supabaseRemote } from './supabase';

type Listener = () => void;
const listeners = new Set<Listener>();
let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;
let again = false;

/** Called after a sync pulled changes, so the app can reload from SQLite. */
export function onSynced(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function signedIn(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}

export async function syncNow(): Promise<void> {
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      if (!supabase || !(await signedIn())) return;
      const result = await syncAll(await getDb(), supabaseRemote(supabase));
      if (result.pulled > 0) listeners.forEach((l) => l());
    } catch {
      // offline or server error — try again on the next trigger
    } finally {
      running = null;
      if (again) { again = false; void syncNow(); }
    }
  })();
  return running;
}

/** Debounced sync after local writes. */
export function requestSync(delayMs = 3000): void {
  if (!supabase) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; void syncNow(); }, delayMs);
}

if (supabase) {
  AppState.addEventListener('change', (s) => { if (s === 'active') void syncNow(); });
}
