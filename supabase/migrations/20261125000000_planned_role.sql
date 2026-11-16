-- Fatigue groups: how each planned exercise was prescribed (main / secondary / endurance / accessory / ...).
-- Only main and secondary strength work casts a heavy shadow. NULL on rows saved before this column.
alter table public.planned_exercises add column if not exists role text;

comment on column public.planned_exercises.role is
  'Prescription role (main, secondary, accessory, power, speed, endurance, mobility). NULL = saved before roles existed.';
