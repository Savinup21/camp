-- Camp MVP backend. Tables mirror the on-device SQLite schema (same snake_case columns, ISO-8601 text
-- timestamps written by the client) plus user_id + server_updated_at. Sync = upsert by id, last write wins.

-- ---------- helpers ----------
create or replace function public.lww_guard() returns trigger language plpgsql as $$
begin
  -- Last write wins: ignore an update carrying an older client updated_at.
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.server_updated_at := now();
  if tg_op = 'UPDATE' then new.user_id := old.user_id; end if; -- rows never change owner
  return new;
end $$;

-- Standard columns for every synced table.
-- id text pk, user_id uuid (defaults to the caller), created_at/updated_at/deleted_at text, server_updated_at timestamptz.

create table public.profile (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sport text not null, experience text not null, age_band text not null, bodyweight_kg real, units text not null,
  equipment text not null, lifting_days integer not null, session_minutes integer not null, plan_start_date text not null,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

create table public.sport_sessions (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  weekday integer not null, intensity text not null, time_of_day text not null,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

create table public.sport_overrides (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start text not null, sessions_json text not null,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

-- Note: no `reflection` column on purpose — "How did it go?" stays on the device.
create table public.camps (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_date text not null, event_type text not null, active integer not null,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

create table public.check_ins (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date text not null, hard_sport integer not null, soreness integer not null, energy integer not null,
  pain_region text, pain_severity text,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

create table public.workout_sessions (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date text not null, kind text not null, phase text not null, plan_json text not null,
  started_at text not null, completed_at text, duration_min integer, sets_logged integer not null default 0,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

create table public.logged_sets (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id text not null, exercise_id text not null, set_index integer not null, reps integer not null,
  load real, rir integer, completed_at text not null,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['profile','sport_sessions','sport_overrides','camps','check_ins','workout_sessions','logged_sets'] loop
    execute format('create index %1$s_user_server_updated on public.%1$s (user_id, server_updated_at)', t);
    execute format('create trigger %1$s_lww before insert or update on public.%1$s for each row execute function public.lww_guard()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('create policy "own rows: select" on public.%1$s for select to authenticated using (user_id = auth.uid())', t);
    execute format('create policy "own rows: insert" on public.%1$s for insert to authenticated with check (user_id = auth.uid())', t);
    execute format('create policy "own rows: update" on public.%1$s for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    -- No delete policy: clients soft-delete (deleted_at). Hard deletes happen only via account deletion (cascade).
  end loop;
end $$;

-- ---------- analytics ----------
-- Insert-only from clients (anonymous before sign-in, keyed by a per-install anon_id). Nobody can read via the API.
create table public.events (
  id text primary key,
  anon_id text not null,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  name text not null check (name in (
    'onboarding_step_viewed','onboarding_completed','paywall_viewed','trial_started','purchase_completed',
    'checkin_submitted','session_started','session_completed','session_adjusted','exercise_swapped',
    'camp_created','sport_session_moved')),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) < 4096),
  created_at timestamptz not null,
  received_at timestamptz not null default now()
);
create index events_name_anon on public.events (name, anon_id, created_at);
alter table public.events enable row level security;
create policy "insert events" on public.events for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

-- Key metric: week-3 retention = users who completed ≥1 session in days 14–20 after onboarding
-- ÷ users who completed onboarding. Only cohorts at least 21 days old are counted (otherwise they can't qualify yet).
create view public.week3_retention with (security_invoker = true) as
with onboarded as (
  select anon_id, min(created_at) as t0
  from public.events where name = 'onboarding_completed'
  group by anon_id
  having min(created_at) <= now() - interval '21 days'
),
retained as (
  select distinct o.anon_id
  from onboarded o
  join public.events e on e.anon_id = o.anon_id and e.name = 'session_completed'
   and e.created_at >= o.t0 + interval '14 days' and e.created_at < o.t0 + interval '21 days'
)
select
  (select count(*) from onboarded) as onboarded_users,
  (select count(*) from retained) as retained_users,
  round((select count(*) from retained)::numeric / nullif((select count(*) from onboarded), 0), 4) as week3_retention;
revoke all on public.week3_retention from anon, authenticated; -- dashboard / service role only

-- ---------- fight pass (non-renewing, 12 weeks) ----------
-- RevenueCat doesn't track expiry for non-renewing products, so the server computes it from purchase date.
-- Written only by the `sync-fight-pass` edge function (service role); users can read their own.
create table public.fight_passes (
  transaction_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  purchased_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index fight_passes_user on public.fight_passes (user_id, expires_at desc);
alter table public.fight_passes enable row level security;
create policy "read own fight passes" on public.fight_passes for select to authenticated using (user_id = auth.uid());
