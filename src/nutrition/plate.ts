// Plates (Fuel, ported from FormX's draft plate + meal history): several foods logged together as one meal.
// A plate is edited as a draft (portion per item scales its macros from the item's starting values), then logged
// as one FoodEntry per item sharing a plate id. History shows meals: a plate, or a single food on its own.
// Pure → tested. No React, no I/O.
import { addDays, sumTotals, type Totals } from '../engine';
import type { Alternative, Basis, Cooking, PhotoItem } from './photoLogic';
import type { FoodEntry, FoodSource, Meal } from './types';

export type Confidence = 'low' | 'medium' | 'high';

interface Amounts { grams: number; kcal: number; proteinG: number; carbsG: number; fatG: number }

/** One food on a draft plate. `base`: the values its portion scales from (the estimate, or what was logged). */
export interface PlateItem extends Amounts {
  id: string;
  name: string;
  source: FoodSource;
  sourceId?: string;
  base: Amounts;
  /** Photo estimates only. */
  confidence?: Confidence;
  /** Photo estimates (v2): the detail behind the numbers. */
  estimate?: EstimateDetail;
}

/** What the estimate knew about an item: shown on the plate, never logged (entries keep only the numbers). */
export interface EstimateDetail {
  /** Portion range as fractions of the starting grams (so it follows the slider). */
  low: number; high: number;
  portion?: string; cooking?: Cooking; hidden?: boolean; basis: Basis;
  alternatives: Alternative[];
}

export const PORTION_MIN = 5;
export const PORTION_STEP = 5;
/** The portion slider runs to 3× the starting portion, and never less than 500 g (FormX). */
export const portionMax = (item: PlateItem): number => Math.max(500, Math.ceil((item.base.grams * 3) / PORTION_STEP) * PORTION_STEP);

const r1 = (n: number) => Math.round(n * 10) / 10;
const amounts = (a: Amounts): Amounts => ({ grams: a.grams, kcal: a.kcal, proteinG: a.proteinG, carbsG: a.carbsG, fatG: a.fatG });

export function plateItem(id: string, name: string, a: Amounts, source: FoodSource = 'custom', extra: { sourceId?: string; confidence?: Confidence; estimate?: EstimateDetail } = {}): PlateItem {
  const clean: Amounts = {
    grams: Math.max(0, Math.round(a.grams)), kcal: Math.max(0, Math.round(a.kcal)),
    proteinG: Math.max(0, r1(a.proteinG)), carbsG: Math.max(0, r1(a.carbsG)), fatG: Math.max(0, r1(a.fatG)),
  };
  return { id, name: name.trim(), source, ...clean, base: clean, ...(extra.sourceId ? { sourceId: extra.sourceId } : {}), ...(extra.confidence ? { confidence: extra.confidence } : {}), ...(extra.estimate ? { estimate: extra.estimate } : {}) };
}

/** New portion → macros follow, in proportion to the item's starting values. A 0 g base keeps its numbers. */
export function scaleItem(item: PlateItem, grams: number): PlateItem {
  const g = Math.max(0, Math.round(grams));
  if (item.base.grams <= 0) return { ...item, grams: g };
  const k = g / item.base.grams;
  return { ...item, grams: g, kcal: Math.round(item.base.kcal * k), proteinG: r1(item.base.proteinG * k), carbsG: r1(item.base.carbsG * k), fatG: r1(item.base.fatG * k) };
}

export const plateTotals = (items: readonly Amounts[]): Totals => sumTotals(items);

/** Photo estimate → draft items. Assumed items (cooking oil, dressing) go last: they're the ones to check. */
export function itemsFromPhoto(items: readonly PhotoItem[], id: (n: number) => string): PlateItem[] {
  const ordered = [...items.filter((p) => !p.hidden), ...items.filter((p) => p.hidden)];
  return ordered.map((p, n) => plateItem(id(n), p.name, p, 'photo', {
    confidence: p.confidence,
    estimate: {
      low: p.grams > 0 && p.gramsLow !== undefined ? p.gramsLow / p.grams : 1,
      high: p.grams > 0 && p.gramsHigh !== undefined ? p.gramsHigh / p.grams : 1,
      ...(p.portion ? { portion: p.portion } : {}), ...(p.cooking ? { cooking: p.cooking } : {}), ...(p.hidden ? { hidden: true } : {}),
      basis: p.basis ?? 'estimate', alternatives: p.alternatives ?? [],
    },
  }));
}

/**
 * "Not right?" → one of the estimate's alternatives. Same portion, the alternative's per-100 g; the old name
 * becomes an alternative so it can be swapped back. Basis drops to 'estimate' (USDA checked the old food only).
 */
export function swapAlternative(item: PlateItem, index: number): PlateItem {
  const alt = item.estimate?.alternatives[index];
  if (!item.estimate || !alt) return item;
  const g = item.grams;
  const per = (v: number) => (v * g) / 100;
  const current: Alternative | null = item.grams > 0
    ? { name: item.name, per100: { kcal: Math.round((item.kcal / g) * 100), protein: r1((item.proteinG / g) * 100), carbs: r1((item.carbsG / g) * 100), fat: r1((item.fatG / g) * 100) } }
    : null;
  const alternatives = [...(current ? [current] : []), ...item.estimate.alternatives.filter((_, i) => i !== index)].slice(0, 3);
  const next = plateItem(item.id, alt.name, { grams: g, kcal: per(alt.per100.kcal), proteinG: per(alt.per100.protein), carbsG: per(alt.per100.carbs), fatG: per(alt.per100.fat) }, item.source, {
    ...(item.confidence ? { confidence: item.confidence } : {}),
    estimate: { ...item.estimate, basis: 'estimate', alternatives },
  });
  return next; // the portion range is stored as fractions, so it still applies
}

/** The plate's calorie range from each estimated item's portion range (items without one count as exact). */
export function plateRange(items: readonly PlateItem[]): { low: number; high: number } {
  let low = 0; let high = 0;
  for (const i of items) {
    low += i.kcal * (i.estimate?.low ?? 1);
    high += i.kcal * (i.estimate?.high ?? 1);
  }
  return { low: Math.round(low), high: Math.round(high) };
}

/** Logged foods → draft items (edit a meal, or start from one you've eaten before). Portions scale from what was logged. */
export function itemsFromEntries(entries: readonly FoodEntry[], id: (n: number) => string): PlateItem[] {
  return entries.map((e, n) => plateItem(id(n), e.name, e, e.source, { sourceId: e.sourceId }));
}

/** A draft plate → one entry per item, sharing the plate id and name. Items with no name or no portion are skipped. */
export function plateEntries(items: readonly PlateItem[], o: {
  date: string; meal: Meal; name?: string; plateId: string; loggedAt: string; id: (n: number) => string;
}): FoodEntry[] {
  const name = o.name?.trim().slice(0, 80) || undefined;
  return items.filter((i) => i.name.trim() && (i.grams > 0 || i.kcal > 0)).map((i, n) => ({
    id: o.id(n), date: o.date, meal: o.meal, name: i.name.trim(), source: i.source, ...(i.sourceId ? { sourceId: i.sourceId } : {}),
    ...amounts(i), loggedAt: o.loggedAt, plateId: o.plateId, ...(name ? { plateName: name } : {}),
  }));
}

// ---------- meals (history) ----------

/** What the history shows as one row: a plate, or a food logged on its own. */
export interface MealGroup {
  /** The plate id, or the entry id for a single food. */
  key: string;
  name: string;
  date: string;
  meal: Meal;
  /** When the first item was logged. */
  loggedAt: string;
  entries: FoodEntry[];
  totals: Totals;
  /** Any item came from a photo estimate. */
  photo: boolean;
}

function groupName(entries: readonly FoodEntry[]): string {
  const named = entries.find((e) => e.plateName)?.plateName;
  if (named) return named;
  if (entries.length === 1) return entries[0]!.name;
  const [a, b] = entries;
  return entries.length === 2 ? `${a!.name} & ${b!.name}` : `${a!.name}, ${b!.name} +${entries.length - 2}`;
}

/** Entries → meals, newest first. Items of a plate stay in the order they were logged. */
export function groupMeals(entries: readonly FoodEntry[]): MealGroup[] {
  const by = new Map<string, FoodEntry[]>();
  for (const e of entries) {
    const k = e.plateId ?? e.id;
    const list = by.get(k);
    if (list) list.push(e); else by.set(k, [e]);
  }
  const groups = [...by.entries()].map(([key, es]): MealGroup => {
    const sorted = [...es].sort((x, y) => (x.loggedAt < y.loggedAt ? -1 : x.loggedAt > y.loggedAt ? 1 : x.id < y.id ? -1 : 1));
    const first = sorted[0]!;
    return {
      key, name: groupName(sorted), date: first.date, meal: first.meal, loggedAt: first.loggedAt, entries: sorted,
      totals: sumTotals(sorted), photo: sorted.some((e) => e.source === 'photo'),
    };
  });
  return groups.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.loggedAt < b.loggedAt ? 1 : a.loggedAt > b.loggedAt ? -1 : a.key < b.key ? 1 : -1));
}

export interface DaySection { date: string; meals: MealGroup[]; kcal: number }

/** Meals by day, newest day first, back `days` days from today (tomorrow's planned meals included). */
export function historyByDay(groups: readonly MealGroup[], today: string, days = 60): DaySection[] {
  const since = addDays(today, -days);
  const by = new Map<string, MealGroup[]>();
  for (const g of groups) {
    if (g.date < since) continue;
    const list = by.get(g.date);
    if (list) list.push(g); else by.set(g.date, [g]);
  }
  return [...by.entries()].sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, meals]) => ({ date, meals, kcal: Math.round(meals.reduce((n, m) => n + m.totals.kcal, 0)) }));
}

/** History day header: Today / Yesterday / Tomorrow / "Mon, Dec 21". */
export function dayTitle(date: string, today: string, format: (d: string) => string): string {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  if (date === addDays(today, 1)) return 'Tomorrow';
  return format(date);
}

export interface FrequentMeal { key: string; label: string; meal: Meal; count: number; entries: FoodEntry[]; kcal: number }

/** Lower-case, single-spaced, no punctuation: "Chicken  Bowl!" and "chicken bowl" are the same meal. */
export const normalizeName = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * "You eat these a lot" (FormX): meals logged at least `min` times in the last `days` days, most often first.
 * The latest version of each is what gets re-used. Only appears once there really are repeats.
 */
export function frequentMeals(groups: readonly MealGroup[], today: string, o: { days?: number; min?: number; max?: number } = {}): FrequentMeal[] {
  const since = addDays(today, -(o.days ?? 60));
  const by = new Map<string, { latest: MealGroup; count: number }>();
  for (const g of groups) {
    if (g.date < since || g.date > today) continue;
    const k = normalizeName(g.name);
    if (!k) continue;
    const cur = by.get(k);
    if (!cur) by.set(k, { latest: g, count: 1 });
    else by.set(k, { latest: cur.latest.loggedAt >= g.loggedAt ? cur.latest : g, count: cur.count + 1 });
  }
  return [...by.entries()]
    .filter(([, v]) => v.count >= (o.min ?? 2))
    .sort(([ka, a], [kb, b]) => b.count - a.count || (a.latest.loggedAt < b.latest.loggedAt ? 1 : a.latest.loggedAt > b.latest.loggedAt ? -1 : ka < kb ? -1 : 1))
    .slice(0, o.max ?? 8)
    .map(([key, v]) => ({ key, label: v.latest.name, meal: v.latest.meal, count: v.count, entries: v.latest.entries, kcal: v.latest.totals.kcal }));
}

/** Log a meal again: fresh ids, a new plate id when it was a plate (or has several foods), the new day and time. */
export function relogEntries(g: MealGroup, o: { date: string; meal: Meal; loggedAt: string; id: (n: number) => string; plateId: string }): FoodEntry[] {
  const plate = g.entries.length > 1 || g.entries.some((e) => e.plateId);
  return g.entries.map((e, n) => {
    const { plateId: _p, plateName: _n, ...rest } = e;
    return { ...rest, id: o.id(n), date: o.date, meal: o.meal, loggedAt: o.loggedAt, ...(plate ? { plateId: o.plateId, ...(e.plateName ? { plateName: e.plateName } : {}) } : {}) };
  });
}

// ---------- weekly trends ----------

export interface WeekBar { date: string; consumed: number; target: number | null; today: boolean }

/** Monday-to-Sunday bars for the week holding `today`; `target(date)`: that day's budget, or null (free / no budget). */
export function weekBars(food: readonly FoodEntry[], monday: string, today: string, target: (date: string) => number | null): WeekBar[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const consumed = Math.round(food.filter((e) => e.date === date).reduce((n, e) => n + e.kcal, 0));
    return { date, consumed, target: date > today ? null : target(date), today: date === today };
  });
}

/** Average over the days (up to today) that have food logged; null when none. */
export function weekAverage(bars: readonly WeekBar[], today: string): number | null {
  const logged = bars.filter((b) => b.date <= today && b.consumed > 0);
  return logged.length ? Math.round(logged.reduce((n, b) => n + b.consumed, 0) / logged.length) : null;
}
