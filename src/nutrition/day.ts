// One day of Nutrition: entries by meal, totals, and the training-based range. Pure → tested.
// The range comes from the engine (fuel.ts) and the same week plan the athlete sees, so the "why" always
// matches the day on the Week tab.
import { dayLoad, fuelRange, startOfWeek, sumTotals, weekdayOf, type DayLoad, type FuelRange, type Totals } from '../engine';
import { planWeek, type PlanData } from '../state/planCore';
import { burnAdjusted, CUT_LOCK_DAYS, goalTargets, isGoalMet, type NutritionGoal } from './goals';
import { daysBetween, type Camp } from '../engine';
import { MEALS, type FoodEntry, type Meal } from './types';

export interface NutritionDay {
  date: string;
  load: DayLoad;
  /** null → no usable body weight; show totals only. */
  range: FuelRange | null;
  totals: Totals;
  meals: { meal: Meal; entries: FoodEntry[]; totals: Totals }[];
  /** Calories burned by logged cardio. */
  burned: number;
  /** The ring's budget: goal target (or the middle of today's range) + burned. null → nothing to measure against. */
  budget: number | null;
  /** Goal mode: fixed macro targets (FormX); otherwise the training range drives the bars. */
  targets: { proteinG: number; carbsG: number; fatG: number } | null;
  goalMet: boolean;
  /** Last 3 weeks before an event with a Cut goal: held at −300. */
  cutLocked: boolean;
}

/** True inside the last CUT_LOCK_DAYS before an active, not-ended camp's event (event day included). */
export function inCutLock(camp: Camp | null | undefined, date: string): boolean {
  if (!camp || !camp.active || camp.endedAt) return false;
  const d = daysBetween(date, camp.eventDate);
  return d >= 0 && d <= CUT_LOCK_DAYS;
}

/** Default meal for "now" — the athlete can change it. */
export function mealForHour(hour: number): Meal {
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 22) return 'dinner';
  return 'snack';
}

type DayData = PlanData & { food: readonly FoodEntry[]; cardio?: readonly { date: string; kcal: number; burn?: boolean }[]; nutritionGoal?: NutritionGoal | null };

export function nutritionDay(data: DayData, date: string, today: string): NutritionDay {
  const week = planWeek(data, startOfWeek(date), 'full', today);
  const lift = week?.sessions.find((s) => s.date === date) ?? null;
  const load = dayLoad(weekdayOf(date), lift, week?.sport ?? data.sport);
  const entries = data.food.filter((e) => e.date === date);
  const totals = sumTotals(entries);
  const range = fuelRange(data.profile?.bodyweightKg, load);
  const burned = Math.round((data.cardio ?? []).filter((c) => c.date === date && c.burn !== false).reduce((n, c) => n + c.kcal, 0));
  const weight = data.profile?.bodyweightKg;
  const goal = data.nutritionGoal && weight ? data.nutritionGoal : null;
  const cutLocked = !!goal && goal.goal === 'lose_fat' && inCutLock(data.camp, date);
  const t = goal ? goalTargets(goal, weight!, { cutLock: cutLocked }) : null;
  const base = t ? t.kcal : range ? Math.round((range.kcal.min + range.kcal.max) / 2 / 5) * 5 : null;
  const budget = base === null ? null : burnAdjusted(base, burned);
  return {
    date, load, range, totals, burned, budget,
    targets: t ? { proteinG: t.proteinG, carbsG: t.carbsG, fatG: t.fatG } : null,
    goalMet: !!(goal && budget !== null && isGoalMet(totals.kcal, budget, goal.goal)),
    cutLocked,
    meals: MEALS.map((meal) => {
      const es = entries.filter((e) => e.meal === meal);
      return { meal, entries: es, totals: sumTotals(es) };
    }),
  };
}

/** 0–1 fill for a progress bar; over the top of the range just stays full (no red, no "too much"). */
export function fill(value: number, range: { min: number; max: number } | null | undefined): number {
  if (!range || range.max <= 0) return 0;
  return Math.max(0, Math.min(1, value / range.max));
}

/** Plain status words — neutral both ways (D10: no shaming, no "eat less"). */
export function rangeWord(value: number, range: { min: number; max: number }): 'below' | 'in range' | 'above' {
  if (value < range.min) return 'below';
  if (value > range.max) return 'above';
  return 'in range';
}

const KG_PER_LB = 0.45359237;
// Stored kg keeps 2 decimals: 160 lb → 72.57 kg → 160.0 lb (1 decimal drifted to 160.1).
export const toKg = (value: number, units: 'kg' | 'lb'): number => Math.round((units === 'lb' ? value * KG_PER_LB : value) * 100) / 100;
export const fromKg = (kg: number, units: 'kg' | 'lb'): number => Math.round((units === 'lb' ? kg / KG_PER_LB : kg) * 10) / 10;
