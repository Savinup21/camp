// Minimal analytics: track() writes to a local queue; flushes to the Supabase `events` table when online.
// No third-party SDK. Fire-and-forget — analytics must never break the app.
import { AppState } from 'react-native';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import { newId } from '../lib/ids';
import { supabase } from '../sync/supabase';
import { enqueue, flush, type EventName, type Props } from './queue';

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

export function track(name: EventName, props: Props = {}): void {
  void (async () => {
    try {
      await enqueue(await getDb(), newId(), name, props);
      if (!flushTimer) flushTimer = setTimeout(() => { flushTimer = null; void flushEvents(); }, 5000);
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
