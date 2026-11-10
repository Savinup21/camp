-- Mirrors on-device migration v3: lifting goal + split; check-in training timing.
alter table public.profile add column goal text not null default 'fight';
alter table public.profile add column split text not null default 'full';
alter table public.check_ins add column training text;
alter table public.check_ins add column training_intensity text;
