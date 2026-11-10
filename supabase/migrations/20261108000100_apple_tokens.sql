-- Apple refresh tokens, kept ONLY so account deletion can revoke Sign in with Apple
-- (App Store Review Guideline 5.1.1(v)). Service role only: RLS on, no policies → no client access at all.
create table public.apple_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);
alter table public.apple_tokens enable row level security;
