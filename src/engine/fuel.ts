// Fuel ranges (Nutrition, D8–D10). Deterministic, no LLM: the day's training load → daily macro ranges scaled by
// one body-weight number. Ranges only ever scale UP with training; there is no deficit, "lose" or cut mode, and
// nothing here reads or stores a weight history. General sports-nutrition ranges, not medical advice.
import { reason } from './reasons';
import { dayIntensity } from './schedule';
import type { PlannedSession, Reason, SportSession, Weekday } from './types';

export type DayLoad = 'rest' | 'light' | 'moderate' | 'hard';

export interface Range { min: number; max: number }
export interface FuelRange { load: DayLoad; kcal: Range; protein: Range; carbs: Range; fat: Range; why: Reason }

/** g per kg body weight. Protein and fat stay put; carbs follow the training load. */
const PROTEIN: Range = { min: 1.6, max: 2.2 };
const FAT: Range = { min: 0.8, max: 1.2 };
const CARBS: Record<DayLoad, Range> = {
  rest: { min: 3, max: 5 },
  light: { min: 4, max: 6 },
  moderate: { min: 5, max: 7 },
  hard: { min: 6, max: 10 },
};
const WHY: Record<DayLoad, Reason> = {
  rest: reason('fuel_rest'),
  light: reason('fuel_light'),
  moderate: reason('fuel_moderate'),
  hard: reason('fuel_hard'),
};

/** Plausible adult/teen body weights. Anything else is treated as "not entered". */
export const BODYWEIGHT_KG: Range = { min: 30, max: 200 };

/**
 * How demanding the day is.
 * - Hard fight training, or lifting on a day with any fight training → hard.
 * - Moderate fight training → moderate; technical / "varies" → light.
 * - Lifting alone → moderate (recovery sessions → light). Nothing on → rest.
 */
export function dayLoad(weekday: Weekday, lift: PlannedSession | null, sport: readonly SportSession[]): DayLoad {
  const intensity = dayIntensity(sport, weekday);
  const lifting = lift !== null && lift.kind !== 'recovery';
  if (intensity === 'hard' || (lifting && intensity !== 'none')) return 'hard';
  if (intensity === 'moderate') return 'moderate';
  if (lifting) return 'moderate';
  if (intensity !== 'none' || lift !== null) return 'light';
  return 'rest';
}

const round5 = (n: number) => Math.round(n / 5) * 5;
const round50 = (n: number) => Math.round(n / 50) * 50;
const scale = (r: Range, kg: number): Range => ({ min: round5(r.min * kg), max: round5(r.max * kg) });

/** Daily ranges for the load, or null when no usable body weight is set (the app then shows totals only). */
export function fuelRange(bodyweightKg: number | undefined, load: DayLoad): FuelRange | null {
  if (bodyweightKg === undefined || !Number.isFinite(bodyweightKg)) return null;
  if (bodyweightKg < BODYWEIGHT_KG.min || bodyweightKg > BODYWEIGHT_KG.max) return null;
  const protein = scale(PROTEIN, bodyweightKg);
  const carbs = scale(CARBS[load], bodyweightKg);
  const fat = scale(FAT, bodyweightKg);
  const kcal = {
    min: round50(protein.min * 4 + carbs.min * 4 + fat.min * 9),
    max: round50(protein.max * 4 + carbs.max * 4 + fat.max * 9),
  };
  return { load, kcal, protein, carbs, fat, why: WHY[load] };
}

export interface Totals { kcal: number; protein: number; carbs: number; fat: number }

/** Sum logged entries (soft-deleted ones are filtered out by the caller). Rounded for display. */
export function sumTotals(entries: readonly { kcal: number; proteinG: number; carbsG: number; fatG: number }[]): Totals {
  const t = entries.reduce((a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.proteinG, carbs: a.carbs + e.carbsG, fat: a.fat + e.fatG }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat) };
}

/** Macros for a portion of a food given per 100 g. */
export function portion(per100: Totals, grams: number): Totals {
  const g = Math.max(0, grams) / 100;
  const one = (n: number) => Math.round(n * g * 10) / 10;
  return { kcal: Math.round(per100.kcal * g), protein: one(per100.protein), carbs: one(per100.carbs), fat: one(per100.fat) };
}
