-- The unit each logged load was logged in ("kg" / "lb"), so switching units later doesn't misread history.
-- Mirrors on-device migration v13. NULL = logged before this column (the app tags those with the profile unit).
alter table public.logged_sets add column if not exists units text check (units in ('kg', 'lb'));
