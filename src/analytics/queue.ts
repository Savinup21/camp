// Analytics queue over SQLite: events are stored locally, then flushed in batches when online.
import { nowIso, type Db } from '../db/driver';

/** §6.2 — the complete list. Adding an event means adding it here (and to docs/ANALYTICS.md). */
export const EVENT_NAMES = [
  'onboarding_step_viewed', 'onboarding_completed', 'paywall_viewed', 'trial_started', 'purchase_completed', 'restore_completed',
  'checkin_submitted', 'session_started', 'session_completed', 'session_adjusted', 'session_override_red', 'exercise_swapped',
  'set_undone', 'week_changed', 'camp_created', 'camp_edited', 'camp_ended', 'deload_started', 'account_deleted',
  // Nutrition (D9)
  'nutrition_viewed', 'food_logged', 'food_photo_estimated',
  // Log overhaul (D14)
  'workout_custom_started', 'session_edited', 'training_logged',
  // Today as hub (D17)
  'training_marked', 'day_choice', 'plan_settings_saved',
  // Onboarding 2.0 (D21)
  'onboarding_pains', 'onboarding_source', 'reminder_permission', 'onboarding_committed', 'review_prompted',
  // Pricing + retention (D24)
  'offer_code_redeemed', 'weekly_recap_viewed', 'weekly_recap_dismissed',
  // Colour palettes (D30)
  'palette_chosen',
  // Shadow timeline
  'onboarding_prior_lifting', 'reveal_shown', 'reveal_interacted', 'week_shadow_viewed',
  // Launch metrics
  'free_week_ended',
  // All sports (sport picker first, change sport in Settings)
  'sport_selected',
  // Conversion (all-sports Part 10e)
  'first_plan_viewed', 'plan_selected', 'replan_gate_hit',
  // Camp 2.0 §11 lifecycle + §13 gym attribution
  'onboarding_started', 'first_workout_started', 'first_workout_completed', 'first_week_completed', 'week3_active',
  'gym_referral_opened',
] as const;
export type EventName = (typeof EVENT_NAMES)[number];

export type Props = Record<string, string | number | boolean | null>;

export interface QueuedEvent { id: string; name: EventName; props: Props; createdAt: string }

export async function enqueue(db: Db, id: string, name: EventName, props: Props = {}, at = nowIso()): Promise<void> {
  await db.runAsync('INSERT INTO events_queue (id, name, props_json, created_at) VALUES (?, ?, ?, ?)', [id, name, JSON.stringify(props), at]);
}

export async function peek(db: Db, limit = 50): Promise<QueuedEvent[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; props_json: string; created_at: string }>(
    'SELECT * FROM events_queue ORDER BY created_at LIMIT ?', [limit],
  );
  return rows.map((r) => ({ id: r.id, name: r.name as EventName, props: JSON.parse(r.props_json) as Props, createdAt: r.created_at }));
}

export async function remove(db: Db, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  await db.runAsync(`DELETE FROM events_queue WHERE id IN (${ids.map(() => '?').join(', ')})`, [...ids]);
}

/** Send queued events in order; stop at the first failure (they stay queued). Returns how many were sent. */
export async function flush(db: Db, send: (batch: QueuedEvent[]) => Promise<void>, max = 500): Promise<number> {
  let sent = 0;
  while (sent < max) {
    const batch = await peek(db);
    if (batch.length === 0) break;
    await send(batch);
    await remove(db, batch.map((e) => e.id));
    sent += batch.length;
  }
  return sent;
}

/** Adds the athlete's sport to an event's props (all-sports Part 6). An explicit `sport` prop wins. */
export const withSport = (props: Props, sport: string | null): Props => (sport && props.sport === undefined ? { ...props, sport } : props);
