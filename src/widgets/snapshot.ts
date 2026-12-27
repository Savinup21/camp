// The home-screen widget's data contract (FormX's widget snapshot, nutrition only — 2026-12-27). Pure → tested.
// targets/widget/Snapshot.swift mirrors this field for field; the widget draws it and computes nothing.
// The numbers are the Fuel tab's own NutritionDay, gated the same way: logging totals are free, the
// training-sized budget and macro targets are Pro.
import type { NutritionDay } from '../nutrition/day';
import type { Palette } from '../ui/palettes';

/** Bump only together with Snapshot.swift's supportedVersion — a mismatch draws the neutral placeholder. */
export const WIDGET_SNAPSHOT_VERSION = 1;
/** Shared with the widget extension; app.config.ts entitles it and the target mirrors it. */
export const APP_GROUP = 'group.com.savinu.camp';

export interface WidgetNutrition {
  calories_consumed: number;
  calories_target: number | null;
  protein_g: number;
  protein_target_g: number | null;
  carbs_g: number;
  carbs_target_g: number | null;
  fat_g: number;
  fat_target_g: number | null;
}

export interface WidgetColors {
  background?: string;
  text?: string;
  text_muted?: string;
  accent?: string;
  over_target?: string;
}

export interface WidgetSnapshot {
  version: number;
  updated_at: string;
  /** Local day (YYYY-MM-DD) the nutrition numbers belong to. */
  date: string;
  /** null → not onboarded yet: the widget shows a neutral set-up card. */
  nutrition: WidgetNutrition | null;
  theme: WidgetColors;
}

const HEX = /^#[0-9a-f]{6}$/i;
const round = (v: number) => Math.round(v);
const roundOrNull = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) || v <= 0 ? null : Math.round(v));

/** The widget's colours from the live palette. Only plain #RRGGBB values pass; Swift falls back to Ember for the rest. */
export function widgetColors(p: Palette): WidgetColors {
  const pick = (v: string) => (HEX.test(v) ? v : undefined);
  const out: WidgetColors = {
    background: pick(p.bg), text: pick(p.text), text_muted: pick(p.textMuted), accent: pick(p.accent), over_target: pick(p.warning),
  };
  for (const k of Object.keys(out) as (keyof WidgetColors)[]) if (out[k] === undefined) delete out[k];
  return out;
}

/**
 * Same numbers and targets as the Fuel tab's ring and macro bars: the calorie target is the ring's budget
 * (goal or training range, plus logged burn); macro targets are the goal's, else the top of today's range.
 * Free → totals only.
 */
export function widgetNutrition(day: NutritionDay, pro: boolean): WidgetNutrition {
  const macro = (m: 'protein' | 'carbs' | 'fat'): number | null => {
    if (!pro) return null;
    if (day.targets) return roundOrNull(m === 'protein' ? day.targets.proteinG : m === 'carbs' ? day.targets.carbsG : day.targets.fatG);
    return roundOrNull(day.range?.[m].max);
  };
  return {
    calories_consumed: round(day.totals.kcal),
    calories_target: pro ? roundOrNull(day.budget) : null,
    protein_g: round(day.totals.protein),
    protein_target_g: macro('protein'),
    carbs_g: round(day.totals.carbs),
    carbs_target_g: macro('carbs'),
    fat_g: round(day.totals.fat),
    fat_target_g: macro('fat'),
  };
}

export function buildWidgetSnapshot(input: { date: string; updatedAt: string; day: NutritionDay | null; pro: boolean; palette: Palette }): WidgetSnapshot {
  return {
    version: WIDGET_SNAPSHOT_VERSION,
    updated_at: input.updatedAt,
    date: input.date,
    nutrition: input.day ? widgetNutrition(input.day, input.pro) : null,
    theme: widgetColors(input.palette),
  };
}
