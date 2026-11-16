-- Shadow timeline events + the premise check. Keep in sync with src/analytics/queue.ts EVENT_NAMES (Jest checks).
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
  'onboarding_prior_lifting', 'reveal_shown', 'reveal_interacted', 'week_shadow_viewed'
));

-- Each install's FIRST reveal with a prior schedule (a changed start date can re-render it; only the first counts).
create or replace view public.reveal_first with (security_invoker = true) as
select distinct on (anon_id)
       anon_id, created_at,
       (props->>'shadowedBefore')::int as shadowed_before,
       (props->>'shadowedAfter')::int  as shadowed_after,
       (props->>'totalHard')::int      as total_hard,
       props->>'case'                  as reveal_case
from public.events
where name = 'reveal_shown' and (props->>'hadPrior')::boolean and props->>'shadowedBefore' is not null
order by anon_id, created_at;

-- Distribution of shadowedBefore: how many hard sessions athletes' CURRENT lifting shadows.
create or replace view public.reveal_shadowed_before with (security_invoker = true) as
select shadowed_before,
       count(*) as athletes,
       round(100.0 * count(*) / nullif(sum(count(*)) over (), 0), 1) as pct
from public.reveal_first
group by shadowed_before
order by shadowed_before;

-- The premise check (shadow brief §7): if most athletes arrive with ZERO conflicts, the feature's premise is wrong.
create or replace view public.reveal_premise with (security_invoker = true) as
select count(*)                                                    as athletes_with_prior,
       count(*) filter (where shadowed_before = 0)                 as arrive_clean,
       round(100.0 * count(*) filter (where shadowed_before = 0) / nullif(count(*), 0), 1) as pct_clean,
       (count(*) filter (where shadowed_before = 0)) * 2 > count(*) as premise_in_doubt
from public.reveal_first;

revoke all on public.reveal_first, public.reveal_shadowed_before, public.reveal_premise from anon, authenticated;
