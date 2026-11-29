-- Training preferences (Pro): intensity, Every week (favourites) and Never lists. Planner input.
-- favourites / never: JSON arrays of exercise ids, or NULL. Mirrors on-device migration v14.
alter table public.profile add column if not exists intensity text;
alter table public.profile add column if not exists favourites text;
alter table public.profile add column if not exists never text;

alter table public.profile drop constraint if exists profile_intensity_check;
alter table public.profile add constraint profile_intensity_check check (intensity in ('normal', 'hard'));

comment on column public.profile.favourites is
  'Every week: JSON array of exercise ids, or NULL. The app drops unknown ids when it reads.';
comment on column public.profile.never is
  'Never: JSON array of exercise ids, or NULL. The app drops unknown ids when it reads.';
