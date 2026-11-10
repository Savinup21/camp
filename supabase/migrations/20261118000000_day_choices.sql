-- Per-day choices (D17): "short on time" + "swap today's session". Mirrors on-device migration v9.
create table public.day_choices (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date text not null,
  minutes integer check (minutes between 10 and 120),
  kind text check (kind in ('full_body', 'upper', 'lower', 'lower_light', 'power', 'strength_endurance', 'recovery')),
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);
create index day_choices_user_server_updated on public.day_choices (user_id, server_updated_at);
create index day_choices_user_updated on public.day_choices (user_id, updated_at);
create trigger day_choices_lww before insert or update on public.day_choices for each row execute function public.lww_guard();
alter table public.day_choices enable row level security;
create policy "own rows: select" on public.day_choices for select to authenticated using (user_id = auth.uid());
create policy "own rows: insert" on public.day_choices for insert to authenticated with check (user_id = auth.uid());
create policy "own rows: update" on public.day_choices for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
