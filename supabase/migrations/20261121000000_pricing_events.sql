-- Pricing + retention events (D24) and paywall conversion by source. Keep in sync with src/analytics/queue.ts EVENT_NAMES (Jest checks).
alter table public.events drop constraint if exists events_name_check;
alter table public.events add constraint events_name_check check (name in (
  'onboarding_step_viewed', 'onboarding_completed', 'paywall_viewed', 'trial_started', 'purchase_completed', 'restore_completed',
  'checkin_submitted', 'session_started', 'session_completed', 'session_adjusted', 'session_override_red', 'exercise_swapped',
  'set_undone', 'week_changed', 'camp_created', 'camp_edited', 'camp_ended', 'deload_started', 'account_deleted',
  'nutrition_viewed', 'food_logged', 'food_photo_estimated',
  'workout_custom_started', 'session_edited', 'training_logged',
  'training_marked', 'day_choice', 'plan_settings_saved',
  'sport_session_moved',
  'onboarding_pains', 'onboarding_source', 'reminder_permission', 'onboarding_committed', 'review_prompted',
  'offer_code_redeemed', 'weekly_recap_viewed', 'weekly_recap_dismissed'
));

-- Paywall conversion by source: viewers (anon) per source, and purchases that followed a view from that source
-- within 30 minutes. Sources: onboarding, camp, settings, feature_gate (+ any others the app sends).
create or replace view public.paywall_conversion_by_source with (security_invoker = true) as
with views as (
  select anon_id, props->>'source' as source, created_at from public.events where name = 'paywall_viewed'
), buys as (
  select anon_id, created_at from public.events where name = 'purchase_completed'
)
select v.source,
       count(distinct v.anon_id) as viewers,
       count(distinct b.anon_id) as buyers,
       round(100.0 * count(distinct b.anon_id) / nullif(count(distinct v.anon_id), 0), 1) as conversion_pct
from views v
left join buys b on b.anon_id = v.anon_id and b.created_at >= v.created_at and b.created_at < v.created_at + interval '30 minutes'
group by v.source;
