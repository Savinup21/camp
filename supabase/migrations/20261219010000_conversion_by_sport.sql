-- All sports, Parts 6 and 10e: conversion events and per-sport views. Dashboard / service role only.
--
-- New events (keep in sync with src/analytics/queue.ts EVENT_NAMES; Jest checks):
--   first_plan_viewed {sport, sessions, camp}: the first generated week is on screen (onboarding).
--   plan_selected     {product, placement}: the athlete switched plan on the paywall.
--   replan_gate_hit   {where: week | today}: the free week is over and the plan is locked.
-- Every event now also carries props.sport (the config id, added by track); paywall_viewed adds `placement`
-- next to `source` (same value; `source` stays for paywall_conversion_by_source). trial_started and
-- purchase_completed add `placement`.
-- Push BEFORE shipping a build that sends these, or the local queue stalls on the first rejected event.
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
  'first_plan_viewed', 'plan_selected', 'replan_gate_hit'
));

create index if not exists events_sport on public.events ((props->>'sport'), name, created_at);

-- Definitions (define before collecting data):
--   install sport = the sport on the install's most recent event that carries one (a sport switch moves the
--                   install to the new sport; history before the switch counts under the new sport too).
--                   Installs that never sent a sport (pre-update builds before onboarding) are 'unknown'.
--   started       = sent any onboarding_step_viewed or sport_selected (the in-app stand-in for a download;
--                   true downloads are in App Store Connect).
--   onboarded     = sent onboarding_completed.   activated = onboarded + a session_completed afterwards.
--   day-N active  = sent any event on UTC calendar day (onboarded day + N), for N = 1, 7, 30. Only cohorts old
--                   enough to qualify are counted.
create or replace view public.install_sport with (security_invoker = true) as
select distinct on (anon_id) anon_id, props->>'sport' as sport
from public.events where props ? 'sport' and props->>'sport' <> ''
order by anon_id, created_at desc;

create or replace view public.funnel_by_sport with (security_invoker = true) as
with ev as (
  select e.anon_id, coalesce(s.sport, 'unknown') as sport, e.name, e.created_at
  from public.events e left join public.install_sport s using (anon_id)
), per as (
  select anon_id, sport,
    bool_or(name in ('onboarding_step_viewed', 'sport_selected')) as started,
    min(created_at) filter (where name = 'onboarding_completed') as onboarded_at,
    bool_or(name = 'first_plan_viewed') as saw_plan,
    bool_or(name = 'replan_gate_hit') as hit_gate,
    bool_or(name = 'paywall_viewed') as saw_paywall,
    bool_or(name = 'trial_started') as trial,
    bool_or(name = 'purchase_completed') as purchased
  from ev group by anon_id, sport
), act as (
  select p.anon_id, bool_or(e.name = 'session_completed' and e.created_at >= p.onboarded_at) as activated
  from per p join public.events e using (anon_id) where p.onboarded_at is not null group by p.anon_id
)
select p.sport,
  count(*) filter (where p.started) as started,
  count(*) filter (where p.onboarded_at is not null) as onboarded,
  count(*) filter (where p.saw_plan) as first_plan_viewed,
  count(*) filter (where a.activated) as activated,
  count(*) filter (where p.hit_gate) as replan_gate_hit,
  count(*) filter (where p.saw_paywall) as paywall_viewed,
  count(*) filter (where p.trial) as trials,
  count(*) filter (where p.purchased) as purchases,
  round(100.0 * count(*) filter (where p.purchased) / nullif(count(*) filter (where p.started), 0), 2) as purchase_pct_of_started
from per p left join act a using (anon_id)
group by p.sport order by started desc;

create or replace view public.active_days_by_sport with (security_invoker = true) as
with onboarded as (
  select e.anon_id, coalesce(s.sport, 'unknown') as sport, min(e.created_at)::date as day0
  from public.events e left join public.install_sport s using (anon_id)
  where e.name = 'onboarding_completed' group by e.anon_id, s.sport
), active as (
  select distinct anon_id, created_at::date as day from public.events
)
select o.sport,
  count(*) filter (where o.day0 <= current_date - 2) as cohort_d1,
  count(*) filter (where o.day0 <= current_date - 2 and exists (select 1 from active a where a.anon_id = o.anon_id and a.day = o.day0 + 1)) as active_d1,
  count(*) filter (where o.day0 <= current_date - 8) as cohort_d7,
  count(*) filter (where o.day0 <= current_date - 8 and exists (select 1 from active a where a.anon_id = o.anon_id and a.day = o.day0 + 7)) as active_d7,
  count(*) filter (where o.day0 <= current_date - 31) as cohort_d30,
  count(*) filter (where o.day0 <= current_date - 31 and exists (select 1 from active a where a.anon_id = o.anon_id and a.day = o.day0 + 30)) as active_d30
from onboarded o group by o.sport order by cohort_d1 desc;

-- Paywall by placement and sport: views → plan switches → trials / purchases started from that placement.
create or replace view public.paywall_by_placement_sport with (security_invoker = true) as
select coalesce(props->>'placement', props->>'source', 'unknown') as placement, coalesce(props->>'sport', 'unknown') as sport,
  count(*) filter (where name = 'paywall_viewed') as views,
  count(distinct anon_id) filter (where name = 'paywall_viewed') as viewers,
  count(*) filter (where name = 'plan_selected') as plan_switches,
  count(*) filter (where name = 'trial_started') as trials,
  count(*) filter (where name = 'purchase_completed') as purchases
from public.events
where name in ('paywall_viewed', 'plan_selected', 'trial_started', 'purchase_completed')
group by 1, 2 order by views desc;

-- Revenue per started install and per paying user, by sport. Revenue joins on the Supabase user id, so it
-- only counts subscribers who signed in (RevenueCat's anonymous ids don't map to an install). The per-download
-- figure therefore UNDER-counts revenue; read it next to App Store Connect's own proceeds.
create or replace view public.revenue_by_sport with (security_invoker = true) as
with started as (
  select coalesce(s.sport, 'unknown') as sport, count(distinct e.anon_id) as started
  from public.events e left join public.install_sport s using (anon_id)
  where e.name in ('onboarding_step_viewed', 'sport_selected') group by 1
), user_sport as (
  select distinct on (e.user_id) e.user_id, coalesce(s.sport, 'unknown') as sport
  from public.events e left join public.install_sport s using (anon_id)
  where e.user_id is not null order by e.user_id, e.created_at desc
), rev as (
  select us.sport, r.user_id, sum(r.price_usd) as revenue_usd
  from public.revenue_events r join user_sport us using (user_id)
  where r.price_usd is not null group by us.sport, r.user_id
)
select st.sport, st.started,
  count(r.user_id) filter (where r.revenue_usd > 0) as paying_users,
  coalesce(sum(r.revenue_usd), 0) as revenue_usd,
  round(coalesce(sum(r.revenue_usd), 0) / nullif(st.started, 0), 2) as revenue_per_started_install,
  round(coalesce(sum(r.revenue_usd), 0) / nullif(count(r.user_id) filter (where r.revenue_usd > 0), 0), 2) as revenue_per_paying_user
from started st left join rev r using (sport)
group by st.sport, st.started order by revenue_usd desc;

revoke all on public.install_sport, public.funnel_by_sport, public.active_days_by_sport,
  public.paywall_by_placement_sport, public.revenue_by_sport from anon, authenticated;
