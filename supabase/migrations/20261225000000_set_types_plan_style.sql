-- Set types (session screen, from FormX): 'warmup' | 'drop' | 'fail'. NULL = a working set (every set logged before this).
-- Mirrors on-device migration v18. Push BEFORE shipping an app build that syncs it, or logged_sets sync stalls.
alter table public.logged_sets add column if not exists set_type text;
alter table public.logged_sets drop constraint if exists logged_sets_set_type_check;
alter table public.logged_sets add constraint logged_sets_set_type_check check (set_type is null or set_type in ('warmup', 'drop', 'fail'));

-- Plan style (onboarding "How do you want to lift?"): 'own' = the athlete builds the sessions; NULL = Camp does.
alter table public.profile add column if not exists plan_style text;
alter table public.profile drop constraint if exists profile_plan_style_check;
alter table public.profile add constraint profile_plan_style_check check (plan_style is null or plan_style in ('camp', 'own'));
