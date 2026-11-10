-- Nutrition (D8–D10). Mirrors on-device migration v6. food_cache / food_search_cache are local only.

-- 1. Logged food: a full nutrient snapshot per entry. Synced like every v1 table (newest edit wins, soft deletes).
create table public.food_entries (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date text not null,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null check (char_length(name) <= 200),
  source text not null check (source in ('usda', 'barcode', 'photo', 'custom')),
  source_id text,
  grams real not null check (grams >= 0 and grams <= 5000),
  kcal real not null check (kcal >= 0 and kcal <= 10000),
  protein_g real not null check (protein_g >= 0),
  carbs_g real not null check (carbs_g >= 0),
  fat_g real not null check (fat_g >= 0),
  note text check (char_length(note) <= 500),
  logged_at text not null,
  created_at text not null, updated_at text not null, deleted_at text,
  server_updated_at timestamptz not null default now()
);
create index food_entries_user_server_updated on public.food_entries (user_id, server_updated_at);
create index food_entries_user_updated on public.food_entries (user_id, updated_at);
create trigger food_entries_lww before insert or update on public.food_entries for each row execute function public.lww_guard();
alter table public.food_entries enable row level security;
create policy "own rows: select" on public.food_entries for select to authenticated using (user_id = auth.uid());
create policy "own rows: insert" on public.food_entries for insert to authenticated with check (user_id = auth.uid());
create policy "own rows: update" on public.food_entries for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2. Server cache of normalised food-search results (no user data). Service role only.
create table public.food_search_cache (
  query text primary key,
  items jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.food_search_cache enable row level security;

-- 3. Fixed-window rate limits for Edge Functions (food search per install, photo estimates per user per day).
--    bump_rate() increments atomically and says whether the call is allowed. Service role only.
create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (bucket, window_start)
);
alter table public.rate_limits enable row level security;
create index rate_limits_window on public.rate_limits (window_start);

create or replace function public.bump_rate(p_bucket text, p_window_start timestamptz, p_max integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into public.rate_limits (bucket, window_start, count) values (p_bucket, p_window_start, 1)
  on conflict (bucket, window_start) do update set count = public.rate_limits.count + 1
  returning count into n;
  return n <= p_max;
end $$;
revoke all on function public.bump_rate(text, timestamptz, integer) from public, anon, authenticated;

-- Old windows are useless after a day; clear them opportunistically (also safe to run from a cron).
create or replace function public.prune_rate_limits() returns void language sql security definer set search_path = public as $$
  delete from public.rate_limits where window_start < now() - interval '2 days';
$$;
revoke all on function public.prune_rate_limits() from public, anon, authenticated;
