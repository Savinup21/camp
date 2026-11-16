-- Gym attribution (spec §5) and the spec §8 metrics (D28). Everything here is dashboard / service role only.
--
-- Definitions used below (spec §8: define before collecting data):
--   onboarded  = sent onboarding_completed (the plan is generated in that same step).
--   activated  = onboarded AND at least one session_completed afterwards.
--   active     = sent any event that day / week.
--   retained in week N = completed ≥ 1 session in days 7N–7N+6 after onboarding (week 1 = days 7–13).
--   free-to-paid = activated users with a purchase_completed within 30 days of activation.
-- Event-based views count athletes who never signed in (anon_id). Revenue views need an account (user_id),
-- because RevenueCat only knows the Supabase user id.

-- Event names: adds palette_chosen (D30). Keep in sync with src/analytics/queue.ts EVENT_NAMES (Jest checks).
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
  'palette_chosen'
));

-- ---------- gym attribution ----------
alter table public.revenue_events add column if not exists offer_code text;   -- RevenueCat `offer_code` (App Store offer code reference name)
alter table public.revenue_events add column if not exists price_usd numeric(10, 2); -- RevenueCat `price` (USD, after refunds negative)
alter table public.revenue_events add column if not exists store text;
alter table public.revenue_events add column if not exists rc_user_id text;  -- raw app_user_id, also for anonymous buyers

-- One row per gym offer, filled by hand: the offer code's reference name in App Store Connect → the gym.
create table if not exists public.gym_offers (
  offer_code text primary key,
  gym text not null,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.gym_offers enable row level security; -- no policies: service role only

-- Each subscriber's acquisition channel: the first offer code they ever used, mapped to a gym; else organic.
create or replace view public.subscriber_channel with (security_invoker = true) as
with subs as (
  select coalesce(user_id::text, rc_user_id) as subscriber, user_id,
         min(event_at) filter (where type = 'INITIAL_PURCHASE') as first_purchase,
         (array_agg(offer_code order by event_at) filter (where offer_code is not null))[1] as offer_code,
         (array_agg(product_id order by event_at) filter (where type = 'INITIAL_PURCHASE'))[1] as first_product,
         coalesce(sum(price_usd), 0) as revenue_usd
  from public.revenue_events
  where coalesce(user_id::text, rc_user_id) is not null
  group by 1, 2
)
select s.subscriber, s.user_id, s.first_purchase, s.first_product, s.offer_code,
       case when s.offer_code is null then 'organic' when g.gym is not null then 'gym' else 'code (unmapped)' end as channel,
       coalesce(g.gym, s.offer_code) as gym,
       s.revenue_usd
from subs s left join public.gym_offers g on g.offer_code = s.offer_code;

-- Subscriptions per gym vs organic.
create or replace view public.subscriptions_by_gym with (security_invoker = true) as
select channel, gym, count(*) as subscribers, sum(revenue_usd) as revenue_usd
from public.subscriber_channel
group by channel, gym order by subscribers desc;

-- Revenue by acquisition source: the onboarding "How did you hear about Camp?" answer + the gym/organic channel.
create or replace view public.revenue_by_source with (security_invoker = true) as
with answered as (
  select distinct on (user_id) user_id, props->>'source' as source
  from public.events where name = 'onboarding_source' and user_id is not null
  order by user_id, created_at
)
select coalesce(a.source, 'unknown') as heard_from, c.channel, count(*) as subscribers, sum(c.revenue_usd) as revenue_usd
from public.subscriber_channel c left join answered a on a.user_id = c.user_id
group by 1, 2 order by revenue_usd desc;

-- ---------- product metrics ----------
-- Onboarding completion: people who saw the first onboarding step vs finished, by week.
create or replace view public.onboarding_completion with (security_invoker = true) as
with started as (
  select anon_id, min(created_at) as at from public.events where name = 'onboarding_step_viewed' group by anon_id
), done as (
  select distinct anon_id from public.events where name = 'onboarding_completed'
)
select date_trunc('week', s.at)::date as week, count(*) as started, count(d.anon_id) as completed,
       round(count(d.anon_id)::numeric / nullif(count(*), 0), 3) as completion
from started s left join done d using (anon_id)
group by 1 order by 1;

-- Activation by onboarding cohort week; "first week" = first session within 7 days of onboarding.
create or replace view public.activation with (security_invoker = true) as
with onboarded as (
  select anon_id, min(created_at) as at from public.events where name = 'onboarding_completed' group by anon_id
), first_session as (
  select o.anon_id, min(e.created_at) as at
  from onboarded o join public.events e on e.anon_id = o.anon_id and e.name = 'session_completed' and e.created_at >= o.at
  group by o.anon_id
)
select date_trunc('week', o.at)::date as cohort_week, count(*) as onboarded,
       count(f.anon_id) as activated,
       count(f.anon_id) filter (where f.at < o.at + interval '7 days') as activated_first_week,
       round(count(f.anon_id)::numeric / nullif(count(*), 0), 3) as activation_rate
from onboarded o left join first_session f using (anon_id)
group by 1 order by 1;

-- Week-1 retention (companion to retention_week3): ≥ 1 session in days 7–13 after onboarding.
create or replace view public.retention_week1 with (security_invoker = true) as
with onboarded as (
  select anon_id, min(created_at) as at from public.events where name = 'onboarding_completed' group by anon_id
), retained as (
  select distinct o.anon_id from onboarded o
  join public.events e on e.anon_id = o.anon_id and e.name = 'session_completed'
   and e.created_at >= o.at + interval '7 days' and e.created_at < o.at + interval '14 days'
)
select date_trunc('week', o.at)::date as cohort_week, count(*) as onboarded, count(r.anon_id) as retained_week1,
       round(count(r.anon_id)::numeric / nullif(count(*), 0), 3) as retention_week1,
       (date_trunc('week', o.at) + interval '14 days' <= now()) as complete
from onboarded o left join retained r using (anon_id)
group by 1, date_trunc('week', o.at) order by 1;

-- Weekly active users: any event, and the stricter "completed a session".
create or replace view public.weekly_active_users with (security_invoker = true) as
select date_trunc('week', created_at)::date as week,
       count(distinct anon_id) as active_users,
       count(distinct anon_id) filter (where name = 'session_completed') as training_users
from public.events group by 1 order by 1;

-- Daily check-in completion: share of active days (any event) with a check-in, per week.
create or replace view public.checkin_completion with (security_invoker = true) as
with days as (
  select anon_id, created_at::date as day, bool_or(name = 'checkin_submitted') as checked_in
  from public.events group by 1, 2
)
select date_trunc('week', day)::date as week, count(*) as active_days, count(*) filter (where checked_in) as checkin_days,
       round(count(*) filter (where checked_in)::numeric / nullif(count(*), 0), 3) as checkin_rate
from days group by 1 order by 1;

-- Free-to-paid: activated users who bought within 30 days of activation, by activation week.
create or replace view public.free_to_paid with (security_invoker = true) as
with onboarded as (
  select anon_id, min(created_at) as at from public.events where name = 'onboarding_completed' group by anon_id
), activated as (
  select o.anon_id, min(e.created_at) as at
  from onboarded o join public.events e on e.anon_id = o.anon_id and e.name = 'session_completed' and e.created_at >= o.at
  group by o.anon_id
), paid as (
  select distinct a.anon_id from activated a
  join public.events e on e.anon_id = a.anon_id and e.name = 'purchase_completed'
   and e.created_at < a.at + interval '30 days'
)
select date_trunc('week', a.at)::date as activation_week, count(*) as activated, count(p.anon_id) as paid,
       round(count(p.anon_id)::numeric / nullif(count(*), 0), 3) as free_to_paid,
       (date_trunc('week', a.at) + interval '37 days' <= now()) as complete
from activated a left join paid p using (anon_id)
group by 1, date_trunc('week', a.at) order by 1;

-- Monthly vs annual: new subscriptions per week by product and how they started (trial / intro / full price).
create or replace view public.plan_mix with (security_invoker = true) as
select date_trunc('week', event_at)::date as week, product_id, coalesce(period_type, 'NORMAL') as period_type,
       count(*) as new_subscriptions
from public.revenue_events where type = 'INITIAL_PURCHASE'
group by 1, 2, 3 order by 1, 2, 3;

-- Renewals and cancellations per month by product.
create or replace view public.renewals_cancellations with (security_invoker = true) as
select date_trunc('month', event_at)::date as month, product_id,
       count(*) filter (where type = 'RENEWAL') as renewals,
       count(*) filter (where type = 'CANCELLATION') as cancellations,
       count(*) filter (where type = 'UNCANCELLATION') as uncancellations,
       count(*) filter (where type = 'EXPIRATION') as expirations,
       sum(price_usd) as revenue_usd
from public.revenue_events group by 1, 2 order by 1, 2;

revoke all on public.gym_offers, public.subscriber_channel, public.subscriptions_by_gym, public.revenue_by_source,
  public.onboarding_completion, public.activation, public.retention_week1, public.weekly_active_users,
  public.checkin_completion, public.free_to_paid, public.plan_mix, public.renewals_cancellations
  from anon, authenticated;
