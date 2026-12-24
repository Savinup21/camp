-- Fuel plates (FormX port): foods logged together as one meal share plate_id and carry the meal's name.
-- Both nullable: single foods and every entry logged before this stay as they are.
-- Push BEFORE shipping an app build that syncs these columns, or food_entries sync stalls on the unknown columns.
alter table public.food_entries add column if not exists plate_id text;
alter table public.food_entries add column if not exists plate_name text;

alter table public.food_entries drop constraint if exists food_entries_plate_name_len;
alter table public.food_entries add constraint food_entries_plate_name_len check (plate_name is null or char_length(plate_name) <= 80);

create index if not exists food_entries_plate on public.food_entries (user_id, plate_id) where plate_id is not null;
