-- Launch metrics: adds free_week_ended and one daily view for the launch report (docs/LAUNCH_METRICS.md,
-- scripts/launch-report.ts). Keep the constraint in sync with src/analytics/queue.ts EVENT_NAMES (Jest checks).
-- Dashboard / service role only, like every other metrics view. Days are UTC.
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
  'offer_code_redeemed', 'weekly_recap_viewed', 'weekly_recap_dismissed',
  'palette_chosen',
  'onboarding_prior_lifting', 'reveal_shown', 'reveal_interacted', 'week_shadow_viewed',
  'free_week_ended'
));

-- One row per UTC day. "Firsts" (onboarding started/completed, activation, free week ended) count each install once,
-- on the day it first happened; the rest are plain event counts.
create or replace view public.launch_daily with (security_invoker = true) as
with firsts as (
  select anon_id, name, min(created_at) as at from public.events
  where name in ('onboarding_step_viewed', 'onboarding_completed', 'free_week_ended')
  group by anon_id, name
), onboarded as (
  select anon_id, at from firsts where name = 'onboarding_completed'
), activated as (
  select o.anon_id, min(e.created_at) as at
  from onboarded o join public.events e on e.anon_id = o.anon_id and e.name = 'session_completed' and e.created_at >= o.at
  group by o.anon_id
), days as (
  select distinct created_at::date as day from public.events
), counts as (
  select created_at::date as day,
    count(*) filter (where name = 'checkin_submitted') as checkins,
    count(*) filter (where name = 'session_completed') as sessions_completed,
    count(*) filter (where name = 'paywall_viewed') as paywall_views,
    count(*) filter (where name = 'trial_started') as trials_started,
    count(*) filter (where name = 'purchase_completed' and props->>'product' ilike '%monthly%') as purchases_monthly,
    count(*) filter (where name = 'purchase_completed' and props->>'product' ilike '%yearly%') as purchases_yearly,
    count(*) filter (where name = 'offer_code_redeemed') as offer_codes_redeemed,
    count(distinct anon_id) as active_installs
  from public.events group by 1
)
select d.day,
  (select count(*) from firsts f where f.name = 'onboarding_step_viewed' and f.at::date = d.day) as onboarding_started,
  (select count(*) from firsts f where f.name = 'onboarding_completed' and f.at::date = d.day) as onboarding_completed,
  (select count(*) from activated a where a.at::date = d.day) as activated,
  c.active_installs, c.checkins, c.sessions_completed,
  (select count(*) from firsts f where f.name = 'free_week_ended' and f.at::date = d.day) as free_week_ended,
  c.paywall_views, c.trials_started, c.purchases_monthly, c.purchases_yearly, c.offer_codes_redeemed
from days d join counts c using (day)
order by d.day desc;

revoke all on public.launch_daily from anon, authenticated;
