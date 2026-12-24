// In-app account deletion (§6.4, App Store guideline 5.1.1(v)):
// 1. revoke Sign in with Apple (refresh token stored by `apple-link`; client secret JWT built server-side),
// 2. delete every row the user owns (explicitly — not relying on cascades alone),
// 3. delete the auth user. Analytics + purchase events lose their user link (user_id → null); only anonymous data stays.
// Logs nothing personal: no ids, emails or tokens are written to the function log.
import { revoke } from '../_shared/apple.ts';
import { admin, callerId, cors, json } from '../_shared/auth.ts';

/** Every user-owned table (v1 + deprecated MVP / retired tables). camp_notes never exist server-side. */
const USER_TABLES = [
  'seasons', 'saved_workouts', 'food_entries', 'nutrition_goal', 'cardio_entries', 'day_choices', 'logged_sets', 'planned_exercises', 'planned_sessions', 'session_runs', 'week_overrides', 'check_ins', 'camps',
  'sport_sessions', 'profile', 'fight_passes', 'apple_tokens', 'sport_overrides', 'workout_sessions',
] as const;

/** "Table doesn't exist" (Postgres / PostgREST): a retired table (e.g. fight_passes) was dropped — nothing to delete. */
const MISSING_TABLE = new Set(['42P01', 'PGRST205']);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const userId = await callerId(req);
  if (!userId) return json({ error: 'unauthorized' }, 401);

  const db = admin();
  const { data: tok } = await db.from('apple_tokens').select('refresh_token').eq('user_id', userId).maybeSingle();
  // Revocation failing must not block deletion — the user asked for their data to go. Report it instead.
  const revoked = tok?.refresh_token ? await revoke(tok.refresh_token).catch(() => false) : false;

  for (const t of USER_TABLES) {
    const { error } = await db.from(t).delete().eq('user_id', userId);
    if (error && !MISSING_TABLE.has(error.code ?? '')) return json({ error: 'delete_failed', step: t }, 500);
  }
  for (const t of ['events', 'revenue_events'] as const) {
    const { error: e } = await db.from(t).update({ user_id: null }).eq('user_id', userId);
    if (e) return json({ error: 'delete_failed', step: t }, 500);
  }

  await db.from('rate_limits').delete().eq('bucket', `photo:${userId}`);

  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) return json({ error: 'delete_failed', step: 'auth' }, 500);
  return json({ deleted: true, appleRevoked: revoked });
});
