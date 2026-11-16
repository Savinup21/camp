-- Shadow timeline: the lifting an athlete did BEFORE Camp (onboarding "Do you lift already?").
-- JSON array of { "day": 0-6, "heavyLegs": boolean }, or NULL (skipped / doesn't lift / signed up before this column).
-- DIAGNOSTIC ONLY: read by the reveal and the Week shadow comparison. Never an input to plan generation.
alter table public.profile add column if not exists prior_lifting_days text;

comment on column public.profile.prior_lifting_days is
  'Diagnostic only: pre-Camp weekly lifting [{day:0-6, heavyLegs:bool}] or NULL. Never read by the planner.';
