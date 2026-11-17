-- Fixed weekly layout: a weekday pinned to a session or to rest. Planner input (unlike prior_lifting_days).
-- JSON { "0": { "kind": "lower" } | "rest", "2": { "kind": "upper", "variant": "pull" }, ... } or NULL (Camp picks every day).
alter table public.profile add column if not exists layout text;

comment on column public.profile.layout is
  'Weekly layout: {weekday 0-6: {kind, variant?} | "rest"} as JSON, or NULL. Read by the planner; the app parses it tolerantly.';
