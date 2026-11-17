-- Server limits that the app could exceed (sync stops at the first rejected row, so one would fail every backup).
-- 1. Push/pull swaps store the variant with the kind ("upper:push" / "upper:pull").
alter table public.day_choices drop constraint if exists day_choices_kind_check;
alter table public.day_choices add constraint day_choices_kind_check check (kind in (
  'full_body', 'upper', 'lower', 'lower_light', 'power', 'strength_endurance', 'recovery', 'upper:push', 'upper:pull'
));

-- 2. A portion can be up to 2000 g; 2000 g of a 900 kcal/100 g food is 18,000 kcal.
alter table public.food_entries drop constraint if exists food_entries_kcal_check;
alter table public.food_entries add constraint food_entries_kcal_check check (kcal >= 0 and kcal <= 20000);
