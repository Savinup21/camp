-- All sports, Part 4: season mode. Mirrors on-device migration v16 (seasons) and the new cardio types.
-- Push BEFORE shipping a build with season sports, or the first season / new-sport cardio row stalls sync.

create table public.seasons (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  start_date text not null, end_date text not null, active integer not null check (active in (0, 1)),
  ended_at text,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index seasons_user_server_updated on public.seasons (user_id, server_updated_at);
create index seasons_user_updated on public.seasons (user_id, updated_at);
create trigger seasons_lww before insert or update on public.seasons for each row execute function public.lww_guard();
alter table public.seasons enable row level security;
create policy "own rows: select" on public.seasons for select to authenticated using (user_id = auth.uid());
create policy "own rows: insert" on public.seasons for insert to authenticated with check (user_id = auth.uid());
create policy "own rows: update" on public.seasons for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Cardio types for the new sports. Keep in sync with src/nutrition/goals.ts CardioType (Jest checks).
alter table public.cardio_entries drop constraint if exists cardio_entries_type_check;
alter table public.cardio_entries add constraint cardio_entries_type_check check (type in (
  'boxing_bag', 'boxing_sparring', 'kickboxing', 'grappling', 'wrestling', 'mma', 'martial_arts', 'basketball', 'american_football', 'soccer', 'baseball', 'softball', 'volleyball', 'ice_hockey', 'lacrosse', 'rugby', 'field_hockey', 'handball', 'water_polo', 'cricket', 'tennis', 'badminton', 'squash', 'golf', 'gymnastics', 'climbing', 'skiing', 'run', 'cycle', 'row', 'swim', 'walk', 'hiit', 'jump_rope', 'stair', 'elliptical', 'other'
));
