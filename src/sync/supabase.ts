// Supabase client (null when not configured) + the sync Remote adapter.
import 'expo-sqlite/localStorage/install';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { ENV, hasSupabase } from '../lib/env';
import type { Remote, Row } from './engine';

export const supabase: SupabaseClient | null = hasSupabase
  ? createClient(ENV.supabaseUrl, ENV.supabaseAnonKey, {
      auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    })
  : null;

// Only refresh tokens while the app is in the foreground (Supabase RN guidance).
if (supabase) {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

const PAGE = 1000;

export function supabaseRemote(client: SupabaseClient): Remote {
  return {
    async upsert(table, rows) {
      const { error } = await client.from(table).upsert(rows, { onConflict: 'id' });
      if (error) throw new Error(`push ${table}: ${error.message}`);
    },
    async pullSince(table, cursor) {
      const out: Row[] = [];
      let from = 0;
      for (;;) {
        let q = client.from(table).select('*').order('server_updated_at', { ascending: true }).range(from, from + PAGE - 1);
        if (cursor) q = q.gt('server_updated_at', cursor);
        const { data, error } = await q;
        if (error) throw new Error(`pull ${table}: ${error.message}`);
        const page = (data ?? []) as Row[];
        out.push(...page.map(({ user_id: _u, ...rest }) => rest as Row));
        if (page.length < PAGE) break;
        from += PAGE;
      }
      return out;
    },
  };
}
