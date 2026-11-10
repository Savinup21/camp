-- Analytics v1 (§6.2): full event list, RevenueCat lifecycle events, and the three reporting views.
-- First-party only. Events carry an anonymous install id; user_id only when signed in. Nothing is readable
-- through the API (no select policies; views revoked) — query from the SQL editor / service role.

-- 1. Accept the complete v1 event list (keep in sync with src/analytics/queue.ts EVENT_NAMES — a Jest test checks).
--    'sport_session_moved' stays accepted so queued MVP events still flush.
alter table public.events drop constraint if exists events_name_check;
alter table public.events add constraint events_name_check check (name in (
  'onboarding_step_viewed', 'onboarding_completed', 'paywall_viewed', 'trial_started', 'purchase_completed', 'restore_completed',
  'checkin_submitted', 'session_started', 'session_completed', 'session_adjusted', 'session_override_red', 'exercise_swapped',
  'set_undone', 'week_changed', 'camp_created', 'camp_edited', 'camp_ended', 'deload_started', 'account_deleted',
  'sport_session_moved'
));
create index if not exists events_name_created on public.events (name, created_at);
create index if not exists events_anon_created on public.events (anon_id, created_at);

-- 2. RevenueCat lifecycle (written only by the revenuecat-webhook function with the service role).
--    Needed for trial-to-paid: a trial converting is a RENEWAL the app never sees.
create table if not exists public.revenue_events (
  id text primary key,                  -- RevenueCat event id (webhook retries are idempotent)
  user_id uuid references auth.users(id) on delete set null,
  type text not null,                   -- INITIAL_PURCHASE, RENEWAL, CANCELLATION, EXPIRATION, NON_RENEWING_PURCHASE, …
  product_id text not null,
  period_type text,                     -- TRIAL, INTRO, NORMAL
  event_at timestamptz not null,
  received_at timestamptz not null default now()
);
alter table public.revenue_events enable row level security; -- no policies: service role only
create index if not exists revenue_events_user on public.revenue_events (user_id, event_at);

-- 3a. Week-3 retention by weekly onboarding cohort:
--     users with ≥ 1 completed session in days 14–20 after onboarding ÷ users who completed onboarding.
create or replace view public.retention_week3 with (security_invoker = true) as
with onboarded as (
  select anon_id, min(created_at) as at from public.events where name = 'onboarding_completed' group by anon_id
), retained as (
  select distinct o.anon_id
  from onboarded o
  join public.events e on e.anon_id = o.anon_id and e.name = 'session_completed'
   and e.created_at >= o.at + interval '14 days' and e.created_at < o.at + interval '21 days'
)
, cohorts as (
  select date_trunc('week', o.at) as wk, o.anon_id, r.anon_id as retained
  from onboarded o left join retained r using (anon_id)
)
select wk::date as cohort_week,
       count(*) as onboarded,
       count(retained) as retained_week3,
       round(count(retained)::numeric / nullif(count(*), 0), 3) as retention_week3,
       -- Cohorts younger than 3 weeks can't be judged yet.
       (wk + interval '21 days' <= now()) as complete
from cohorts
group by wk order by wk;

-- 3b. Trial-to-paid by trial-start week: trials (INITIAL_PURCHASE with period_type TRIAL) that later renewed
--     into a paid period (RENEWAL, period_type NORMAL) for the same product.
create or replace view public.trial_to_paid with (security_invoker = true) as
with trials as (
  select user_id, product_id, min(event_at) as at
  from public.revenue_events where type = 'INITIAL_PURCHASE' and period_type = 'TRIAL' and user_id is not null
  group by user_id, product_id
), paid as (
  select distinct t.user_id, t.product_id
  from trials t join public.revenue_events r
    on r.user_id = t.user_id and r.product_id = t.product_id and r.type = 'RENEWAL'
   and coalesce(r.period_type, 'NORMAL') = 'NORMAL' and r.event_at > t.at
)
, weeks as (
  select date_trunc('week', t.at) as wk, t.product_id, t.user_id, p.user_id as paid_user
  from trials t left join paid p using (user_id, product_id)
)
select wk::date as trial_week, product_id,
       count(*) as trials, count(paid_user) as converted,
       round(count(paid_user)::numeric / nullif(count(*), 0), 3) as trial_to_paid,
       (wk + interval '14 days' <= now()) as complete
from weeks
group by wk, product_id order by wk, product_id;

-- 3c. Sessions per active user per week (active = completed ≥ 1 session that week). Event-based, so it also
--     counts athletes who never signed in.
create or replace view public.sessions_per_active_user with (security_invoker = true) as
select date_trunc('week', created_at)::date as week,
       count(*) as sessions,
       count(distinct anon_id) as active_users,
       round(count(*)::numeric / nullif(count(distinct anon_id), 0), 2) as sessions_per_active_user
from public.events where name = 'session_completed'
group by 1 order by 1;

revoke all on public.retention_week3, public.trial_to_paid, public.sessions_per_active_user from anon, authenticated;
