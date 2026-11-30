-- Saved workouts (My workouts). Mirrors on-device migration v15. exercises: JSON PlannedExercise[].
create table public.saved_workouts (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  exercises text not null,
  plan_use integer not null default 1 check (plan_use in (0, 1)),
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);
create index saved_workouts_user_server_updated on public.saved_workouts (user_id, server_updated_at);
create index saved_workouts_user_updated on public.saved_workouts (user_id, updated_at);
create trigger saved_workouts_lww before insert or update on public.saved_workouts for each row execute function public.lww_guard();
alter table public.saved_workouts enable row level security;
create policy "own rows: select" on public.saved_workouts for select to authenticated using (user_id = auth.uid());
create policy "own rows: insert" on public.saved_workouts for insert to authenticated with check (user_id = auth.uid());
create policy "own rows: update" on public.saved_workouts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
