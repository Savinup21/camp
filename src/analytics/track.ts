// Minimal analytics: track() writes to a local queue; flushes to the Supabase `events` table when online.
// No third-party SDK. Fire-and-forget — analytics must never break the app.
import { AppState } from 'react-native';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import { newId } from '../lib/ids';
import { supabase } from '../sync/supabase';
import { enqueue, flush, withSport, type EventName, type Props } from './queue';

export type { EventName, Props } from './queue';

let anonId: string | null = null;
async function getAnonId(): Promise<string> {
  if (anonId) return anonId;
  const db = await getDb();
  anonId = (await kvGet(db, 'anon_id')) ?? newId();
  await kvSet(db, 'anon_id', anonId);
  return anonId;
}

let flushTimer: ReturnType<typeof setTimeout> | null = null;

// All-sports Part 6: every event carries the athlete's sport (config id), so funnels split by sport.
// First-party only; set from the onboarding pick and from the profile. An explicit `sport` prop wins.
let currentSport: string | null = null;
export function setAnalyticsSport(sport: string | null): void { currentSport = sport; }

export function track(name: EventName, props: Props = {}): void {
  const p = withSport(props, currentSport);
  void (async () => {
    try {
      await enqueue(await getDb(), newId(), name, p);
      if (!flushTimer) flushTimer = setTimeout(() => { flushTimer = null; void flushEvents(); }, 5000);
    } catch {
      // ignore
    }
  })();
}

/** Track an event at most once per install (a kv flag). Lifecycle milestones: onboarding_started, first_workout_*… */
const once = new Set<EventName>();
export function trackOnce(name: EventName, props: Props = {}): void {
  if (once.has(name)) return; // also guards repeat renders racing the kv read
  once.add(name);
  void (async () => {
    try {
      const db = await getDb();
      const key = `tracked_once:${name}`;
      if (await kvGet(db, key)) return;
      await kvSet(db, key, '1');
      track(name, props);
    } catch {
      // ignore
    }
  })();
}

export async function flushEvents(): Promise<void> {
  if (!supabase) return;
  try {
    const db = await getDb();
    const anon = await getAnonId();
    await flush(db, async (batch) => {
      const rows = batch.map((e) => ({ id: e.id, anon_id: anon, name: e.name, props: e.props, created_at: e.createdAt }));
      // ignoreDuplicates → safe to retry a batch that partly landed before a disconnect.
      const { error } = await supabase!.from('events').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    });
  } catch {
    // offline — events stay queued
  }
}

/** The per-install anonymous id (for the "delete my data" flow and support). */
export const analyticsId = getAnonId;

AppState.addEventListener('change', (s) => { if (s === 'active') void flushEvents(); });
