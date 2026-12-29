-- Camp 2.0 §11 lifecycle events + §13 gym attribution. Keep the constraint in sync with src/analytics/queue.ts
-- EVENT_NAMES (Jest checks). Push BEFORE shipping a build that sends these, or the local queue stalls.
--   onboarding_started        first onboarding screen (once per install)
--   first_workout_started     first lifting session opened (once)
--   first_workout_completed   first lifting session finished (once)
--   first_week_completed      plan week 1 over with ≥1 finished lift (once)
--   week3_active              a lift finished in plan week 3 (once)
--   gym_referral_opened {gym} a gym referral link (camp://gym/<id>) opened the app
-- Subscription renewed / cancelled come from RevenueCat webhooks (public.revenue_events: RENEWAL, CANCELLATION):
-- see subscription_lifecycle below. Nothing is deleted; old nutrition events stay accepted for history.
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
  'free_week_ended',
  'sport_selected',
  'first_plan_viewed', 'plan_selected', 'replan_gate_hit',
  'onboarding_started', 'first_workout_started', 'first_workout_completed', 'first_week_completed', 'week3_active',
  'gym_referral_opened'
));

-- Monthly subscription lifecycle (dashboard / service role only).
create or replace view public.subscription_lifecycle
with (security_invoker = true) as
select date_trunc('month', event_at) as month,
       count(*) filter (where type = 'INITIAL_PURCHASE' and period_type = 'TRIAL') as trials_started,
       count(*) filter (where type = 'INITIAL_PURCHASE' and coalesce(period_type, '') <> 'TRIAL') as purchased,
       count(*) filter (where type = 'RENEWAL') as renewed,
       count(*) filter (where type = 'CANCELLATION') as cancelled
from public.revenue_events
group by 1;
revoke all on public.subscription_lifecycle from anon, authenticated;

-- Onboarding → first workout → week 3, per gym referral (props.gym on onboarding_completed).
create or replace view public.gym_referral_funnel
with (security_invoker = true) as
select coalesce(e.props->>'gym', 'none') as gym,
       count(distinct e.anon_id) filter (where e.name = 'gym_referral_opened') as opened,
       count(distinct e.anon_id) filter (where e.name = 'onboarding_completed') as onboarded,
       count(distinct e.anon_id) filter (where e.name = 'first_workout_completed') as first_workout,
       count(distinct e.anon_id) filter (where e.name = 'week3_active') as week3
from public.events e
group by 1;
revoke all on public.gym_referral_funnel from anon, authenticated;
