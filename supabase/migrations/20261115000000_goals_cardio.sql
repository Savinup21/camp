-- Nutrition goal + cardio log (D12, ported from FormX). Mirrors on-device migration v7.
create table public.nutrition_goal (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal text not null check (goal in ('lose_fat', 'gain_muscle', 'maintain', 'recomp')),
  sex text not null check (sex in ('male', 'female')),
  age_years integer not null check (age_years between 13 and 100),
  height_cm real not null check (height_cm between 100 and 250),
  activity text not null check (activity in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  target_weight_kg real, timeline_weeks integer,
  custom_kcal real, custom_protein_g real, custom_carbs_g real, custom_fat_g real,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);
create table public.cardio_entries (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date text not null,
  type text not null check (type in ('boxing_bag','boxing_sparring','kickboxing','grappling','wrestling','mma',
    'run','cycle','row','swim','walk','hiit','jump_rope','stair','elliptical','other')),
  custom_name text check (char_length(custom_name) <= 40),
  duration_min real not null check (duration_min > 0 and duration_min <= 1440),
  intensity text not null check (intensity in ('light', 'moderate', 'vigorous')),
  kcal real not null check (kcal >= 0 and kcal <= 20000),
  manual integer not null default 0,
  logged_at text not null,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);
-- One live goal per user: the phone reuses its row id; a restore pulls it back by id.

do $$
declare t text;
begin
  foreach t in array array['nutrition_goal', 'cardio_entries'] loop
    execute format('create index %1$s_user_server_updated on public.%1$s (user_id, server_updated_at)', t);
    execute format('create index %1$s_user_updated on public.%1$s (user_id, updated_at)', t);
    execute format('create trigger %1$s_lww before insert or update on public.%1$s for each row execute function public.lww_guard()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('create policy "own rows: select" on public.%1$s for select to authenticated using (user_id = auth.uid())', t);
    execute format('create policy "own rows: insert" on public.%1$s for insert to authenticated with check (user_id = auth.uid())', t);
    execute format('create policy "own rows: update" on public.%1$s for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
