-- Mirrors on-device migration v5: "finish early" marks untouched exercises skipped.
alter table public.planned_exercises add column if not exists skipped integer not null default 0;
