-- Workouts tab: the split day a saved workout is assigned to. NULL = none (the plan may still fill by kind).
-- Mirrors on-device migration v19. Push BEFORE shipping an app build that syncs it, or saved_workouts sync stalls.
alter table public.saved_workouts add column if not exists split_day text;
alter table public.saved_workouts drop constraint if exists saved_workouts_split_day_check;
alter table public.saved_workouts add constraint saved_workouts_split_day_check check (
  split_day is null or split_day in ('fb_a', 'fb_b', 'fb_c', 'ul_upper', 'ul_lower', 'ppl_push', 'ppl_pull', 'ppl_legs')
);
