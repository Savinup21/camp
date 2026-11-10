-- Log overhaul events (D14). Keep in sync with src/analytics/queue.ts EVENT_NAMES (Jest checks).
alter table public.events drop constraint if exists events_name_check;
alter table public.events add constraint events_name_check check (name in (
  'onboarding_step_viewed', 'onboarding_completed', 'paywall_viewed', 'trial_started', 'purchase_completed', 'restore_completed',
  'checkin_submitted', 'session_started', 'session_completed', 'session_adjusted', 'session_override_red', 'exercise_swapped',
  'set_undone', 'week_changed', 'camp_created', 'camp_edited', 'camp_ended', 'deload_started', 'account_deleted',
  'nutrition_viewed', 'food_logged', 'food_photo_estimated',
  'workout_custom_started', 'session_edited', 'training_logged',
  'sport_session_moved'
));
