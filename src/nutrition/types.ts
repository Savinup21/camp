// Nutrition data types (D8–D10). Kept out of src/engine: the plan engine never reads food.
import type { Totals } from '../engine/fuel';

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const MEALS: readonly Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type FoodSource = 'usda' | 'barcode' | 'photo' | 'custom';

/** A searchable food: macros per 100 g, plus an optional household serving. */
export interface Food {
  /** Stable key, e.g. "usda:2187885". */
  key: string;
  source: FoodSource;
  sourceId: string;
  name: string;
  brand?: string;
  per100: Totals;
  serving?: { grams: number; label: string };
}

/** One logged item. A full snapshot of what was eaten: later edits to the food never change history. */
export interface FoodEntry {
  id: string;
  date: string;
  meal: Meal;
  name: string;
  source: FoodSource;
  sourceId?: string;
  grams: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  note?: string;
  loggedAt: string;
  /** Foods logged together as one meal (a plate) share this id. Absent on single foods. */
  plateId?: string;
  /** The plate's name ("Chicken burrito bowl"), on every entry of the plate. */
  plateName?: string;
}
