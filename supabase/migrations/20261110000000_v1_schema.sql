-- v1.0 schema (mirrors on-device migration v4). camp_notes is deliberately NOT here: it never leaves the phone.

-- Newest edit wins. An exact tie keeps what the server already has (deterministic; re-pushing an identical
-- row is then a no-op). Rows never change owner.
create or replace function public.lww_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;
  end if;
  new.server_updated_at := now();
  if tg_op = 'UPDATE' then new.user_id := old.user_id; end if;
  return new;
end $$;

alter table public.camps add column ended_at text;
alter table public.check_ins add column hard_soon integer;
alter table public.check_ins add column override_red integer not null default 0;

create table public.week_overrides (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start text not null, op text not null check (op in ('move', 'add', 'drop', 'replace_week')),
  sport_session_id text, weekday integer, intensity text, time_of_day text, sessions_json text,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

create table public.planned_sessions (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date text not null, kind text not null, variant text, phase text not null,
  status text not null check (status in ('planned', 'started', 'done', 'skipped')),
  reasons_json text not null, adjusted_by_json text not null, warmup_json text not null, minutes integer not null, deload text,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

create table public.planned_exercises (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  planned_session_id text not null, position integer not null, exercise_id text not null, sets integer not null,
  reps text not null, target_rir integer not null, suggested_load real, rest_sec integer not null, note_json text,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

create table public.session_runs (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  planned_session_id text not null, date text not null, kind text not null, phase text not null,
  status text not null check (status in ('started', 'finished', 'skipped')),
  override_red integer not null default 0, started_at text not null, finished_at text,
  duration_min integer, sets_logged integer not null default 0,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['week_overrides','planned_sessions','planned_exercises','session_runs'] loop
    execute format('create index %1$s_user_server_updated on public.%1$s (user_id, server_updated_at)', t);
    execute format('create trigger %1$s_lww before insert or update on public.%1$s for each row execute function public.lww_guard()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('create policy "own rows: select" on public.%1$s for select to authenticated using (user_id = auth.uid())', t);
    execute format('create policy "own rows: insert" on public.%1$s for insert to authenticated with check (user_id = auth.uid())', t);
    execute format('create policy "own rows: update" on public.%1$s for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
  -- §5.2: index (user_id, updated_at) on every synced table.
  foreach t in array array['profile','sport_sessions','week_overrides','camps','check_ins','planned_sessions','planned_exercises','session_runs','logged_sets'] loop
    execute format('create index if not exists %1$s_user_updated on public.%1$s (user_id, updated_at)', t);
  end loop;
end $$;

-- Carry existing server data across. Devices also re-push these tables after their own v4 migration
-- (their cursors for renamed tables start fresh), which fills in planned_sessions/planned_exercises.
insert into public.week_overrides (id, user_id, week_start, op, sessions_json, created_at, updated_at, deleted_at)
  select id, user_id, week_start, 'replace_week', sessions_json, created_at, updated_at, deleted_at from public.sport_overrides
  on conflict (id) do nothing;
insert into public.session_runs (id, user_id, planned_session_id, date, kind, phase, status, started_at, finished_at, duration_min, sets_logged, created_at, updated_at, deleted_at)
  select id, user_id, id, date, kind, phase, case when completed_at is null then 'started' else 'finished' end,
         started_at, completed_at, duration_min, sets_logged, created_at, updated_at, deleted_at
  from public.workout_sessions
  on conflict (id) do nothing;

-- sport_overrides and workout_sessions stay (read-only, no new writes) for one release, then get dropped.
comment on table public.sport_overrides is 'Deprecated in v1.0 — replaced by week_overrides. Drop after v1.1.';
comment on table public.workout_sessions is 'Deprecated in v1.0 — replaced by session_runs + planned_sessions. Drop after v1.1.';

-- Activity view used by analytics later (§6.2): finished sessions per user per week.
create or replace view public.sessions_per_user_week with (security_invoker = true) as
  select user_id, date_trunc('week', finished_at::timestamptz) as week, count(*) as sessions
  from public.session_runs where status = 'finished' and deleted_at is null
  group by user_id, date_trunc('week', finished_at::timestamptz);
revoke all on public.sessions_per_user_week from anon, authenticated;
