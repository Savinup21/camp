-- Log overhaul (D14). Mirrors on-device migration v8.
alter table public.planned_sessions add column if not exists origin text not null default 'plan' check (origin in ('plan', 'custom'));
alter table public.session_runs add column if not exists extra integer not null default 0;
alter table public.session_runs add column if not exists note text check (char_length(note) <= 1000);
alter table public.cardio_entries add column if not exists rounds integer check (rounds between 1 and 60);
alter table public.cardio_entries add column if not exists round_min real check (round_min > 0 and round_min <= 30);
alter table public.cardio_entries add column if not exists notes text check (char_length(notes) <= 1000);
alter table public.cardio_entries add column if not exists sport_session_id text;
alter table public.cardio_entries add column if not exists burn integer not null default 1;
