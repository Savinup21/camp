// Nutrition goals + cardio burn (D12). Numbers ported from FormX (D11): Mifflin–St Jeor BMR × activity,
// goal delta, adaptive timeline target, floor/ceiling, macro split, MET cardio estimate, burn-adjusted budget.
// Pure → tested.

export type GoalLabel = 'lose_fat' | 'gain_muscle' | 'maintain' | 'recomp';
export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export interface NutritionGoal {
  goal: GoalLabel;
  sex: Sex;
  ageYears: number;
  heightCm: number;
  activity: ActivityLevel;
  /** Only with a timeline: drives the adaptive target. */
  targetWeightKg?: number;
  timelineWeeks?: number;
  /** "I know my numbers" — overrides the computed values. */
  customKcal?: number;
  customProteinG?: number;
  customCarbsG?: number;
  customFatG?: number;
}

export interface Targets { kcal: number; proteinG: number; carbsG: number; fatG: number; tdee: number }

export const GOAL_LABEL: Record<GoalLabel, { label: string; detail: string; delta: string }> = {
  lose_fat: { label: 'Cut', detail: 'Lose fat, keep muscle', delta: '−300 kcal/day' },
  gain_muscle: { label: 'Build', detail: 'Lean gain — steady surplus', delta: '+300 kcal/day' },
  maintain: { label: 'Maintain', detail: 'Stay at your current weight', delta: '±0 kcal/day' },
  recomp: { label: 'Recomp', detail: 'Same weight, more muscle', delta: '±0 kcal/day' },
};

export const ACTIVITY_LABEL: Record<ActivityLevel, string> = {
  sedentary: 'Mostly sitting', light: 'Light', moderate: 'Moderate', active: 'Active', very_active: 'Very active',
};

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };
const GOAL_DELTA: Record<GoalLabel, number> = { lose_fat: -300, gain_muscle: 300, maintain: 0, recomp: 0 };
const PROTEIN_FACTOR: Record<GoalLabel, number> = { lose_fat: 2.2, gain_muscle: 2.0, maintain: 1.6, recomp: 2.4 };
const FAT_PCT: Record<GoalLabel, number> = { lose_fat: 0.25, gain_muscle: 0.25, maintain: 0.28, recomp: 0.3 };
const KCAL_PER_KG = 7700;

export const calorieFloor = (sex: Sex): number => (sex === 'male' ? 1500 : 1200);

export function bmr(weightKg: number, heightCm: number, age: number, sex: Sex): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

const round5 = (n: number) => Math.round(n / 5) * 5;
const inRange = (v: number | undefined, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Days before an event when Cut is held at the standard −300 (no timeline-driven bigger deficits). */
export const CUT_LOCK_DAYS = 21;

/**
 * Daily targets for a goal at a body weight. Never below the floor, never above TDEE + 500.
 * `cutLock` (last 3 weeks before an event): Cut ignores the timeline and any custom number below TDEE − 300.
 */
export function goalTargets(g: NutritionGoal, weightKg: number, opts: { cutLock?: boolean } = {}): Targets {
  const tdee = Math.round(bmr(weightKg, g.heightCm, g.ageYears, g.sex) * ACTIVITY_FACTOR[g.activity]);
  const floor = calorieFloor(g.sex);
  let kcal: number;
  const locked = !!opts.cutLock && g.goal === 'lose_fat';
  const adaptive = !locked && (g.goal === 'lose_fat' || g.goal === 'gain_muscle') && inRange(g.targetWeightKg, 30, 250) && inRange(g.timelineWeeks, 1, 104);
  if (adaptive) {
    const dailyDelta = ((weightKg - g.targetWeightKg!) * KCAL_PER_KG) / (g.timelineWeeks! * 7);
    kcal = round5(Math.max(floor, Math.min(tdee + 500, tdee - dailyDelta)));
  } else {
    kcal = round5(Math.max(floor, tdee + GOAL_DELTA[g.goal]));
  }
  if (inRange(g.customKcal, 500, 10000)) kcal = locked ? Math.max(Math.round(g.customKcal), kcal) : Math.round(g.customKcal);
  const proteinG = inRange(g.customProteinG, 0, 1500) ? Math.round(g.customProteinG) : Math.round(weightKg * PROTEIN_FACTOR[g.goal]);
  const fatG = inRange(g.customFatG, 0, 1500) ? Math.round(g.customFatG) : Math.round((kcal * FAT_PCT[g.goal]) / 9);
  const carbsG = inRange(g.customCarbsG, 0, 1500) ? Math.round(g.customCarbsG) : Math.round(Math.max(0, kcal - proteinG * 4 - fatG * 9) / 4);
  return { kcal, proteinG, carbsG, fatG, tdee };
}

/** FormX's "goal met" band: ±100 kcal, one-sided for cut/build. */
export function isGoalMet(consumed: number, target: number, goal: GoalLabel): boolean {
  if (!Number.isFinite(consumed) || !Number.isFinite(target) || target <= 0) return false;
  const diff = consumed - target;
  if (goal === 'gain_muscle') return diff >= 0 && diff <= 100;
  if (goal === 'lose_fat') return diff <= 0 && diff >= -100;
  return Math.abs(diff) <= 100;
}

/** Ring state: remaining or over. */
export function ringState(consumed: number, budget: number): { fraction: number; label: string; sub: string } {
  const c = Math.max(0, consumed);
  const b = Math.max(0, budget);
  if (b === 0) return { fraction: 0, label: String(Math.round(c)), sub: 'kcal eaten' };
  if (c > b) return { fraction: 1, label: `+${Math.round(c - b)}`, sub: 'over' };
  return { fraction: c / b, label: String(Math.round(b - c)), sub: 'kcal left' };
}

/**
 * FormX's ring states: the colour (accent → warning past 85% → danger once over), a short status, and whether
 * today's target is nailed (90–105%). No budget (free) → neutral.
 */
export function fuelStatus(eaten: number, budget: number | null): { tone: 'accent' | 'warning' | 'danger'; label: string | null; nailed: boolean } {
  if (!budget || budget <= 0) return { tone: 'accent', label: null, nailed: false };
  const pct = eaten / budget;
  const tone = pct > 1 ? 'danger' : pct > 0.85 ? 'warning' : 'accent';
  const nailed = pct >= 0.9 && pct <= 1.05;
  const label = nailed ? 'On target' : pct > 1.05 ? 'Over budget' : pct >= 0.75 ? `${Math.round(budget - eaten)} kcal left` : null;
  return { tone, label, nailed };
}

// ---------- cardio ----------
export type CardioType =
  | 'boxing_bag' | 'boxing_sparring' | 'kickboxing' | 'grappling' | 'wrestling' | 'mma'
  | 'run' | 'cycle' | 'row' | 'swim' | 'walk' | 'hiit' | 'jump_rope' | 'stair' | 'elliptical' | 'other';
export type CardioIntensity = 'light' | 'moderate' | 'vigorous';

export const CARDIO_LABEL: Record<CardioType, string> = {
  boxing_bag: 'Boxing — bag / pads', boxing_sparring: 'Boxing — sparring', kickboxing: 'Kickboxing / Muay Thai',
  grappling: 'BJJ / grappling', wrestling: 'Wrestling', mma: 'MMA',
  run: 'Run', cycle: 'Cycle', row: 'Row', swim: 'Swim', walk: 'Walk', hiit: 'HIIT', jump_rope: 'Jump rope',
  stair: 'Stair climber', elliptical: 'Elliptical', other: 'Other',
};
/** Compendium of Physical Activities (combat: 15100 bag 5.5, 15110 sparring 7.8, 15430 martial arts 10.3, 15730 wrestling 6.0). */
const CARDIO_MET: Record<Exclude<CardioType, 'other'>, number> = {
  boxing_bag: 5.5, boxing_sparring: 7.8, kickboxing: 10.3, grappling: 10.3, wrestling: 6, mma: 10.3,
  run: 9, cycle: 8, row: 7, swim: 6, walk: 3.8, hiit: 8, jump_rope: 10, stair: 9, elliptical: 5,
};
const INTENSITY_FACTOR: Record<CardioIntensity, number> = { light: 0.75, moderate: 1, vigorous: 1.4 };
const DEFAULT_KG = 70;

/** MET × kg × hours × intensity. 'other' has no MET: the athlete enters calories. */
export function cardioKcal(type: CardioType, minutes: number, intensity: CardioIntensity, weightKg?: number): number | null {
  if (type === 'other' || !(minutes > 0)) return null;
  const kg = weightKg !== undefined && weightKg >= 30 && weightKg <= 250 ? weightKg : DEFAULT_KG;
  return Math.round(CARDIO_MET[type] * INTENSITY_FACTOR[intensity] * kg * (minutes / 60));
}

/** The day's eat-back budget: target + calories burned. */
export const burnAdjusted = (targetKcal: number, burnedKcal: number): number =>
  targetKcal + Math.max(0, Math.round(Number.isFinite(burnedKcal) ? burnedKcal : 0));

// ---------- height units ----------
const CM_PER_IN = 2.54;
/** cm → whole feet + inches (rounded to the nearest inch). */
export function cmToFtIn(cm: number): { ft: number; in: number } {
  const total = Math.round(cm / CM_PER_IN);
  return { ft: Math.floor(total / 12), in: total % 12 };
}
/** feet + inches → cm (one decimal). */
export const ftInToCm = (ft: number, inches: number): number => Math.round((ft * 12 + inches) * CM_PER_IN * 10) / 10;

/** Combat types first, the athlete's own sport leading. */
export const SPORT_CARDIO: Record<string, CardioType> = {
  boxing: 'boxing_sparring', kickboxing: 'kickboxing', muay_thai: 'kickboxing', mma: 'mma', bjj: 'grappling', wrestling: 'wrestling',
};
const COMBAT: CardioType[] = ['boxing_bag', 'boxing_sparring', 'kickboxing', 'grappling', 'wrestling', 'mma'];
export function cardioOrder(sport: string | undefined): CardioType[] {
  const mine = sport ? SPORT_CARDIO[sport] : undefined;
  const rest = (Object.keys(CARDIO_LABEL) as CardioType[]).filter((t) => t !== mine);
  const combat = rest.filter((t) => COMBAT.includes(t));
  return [...(mine ? [mine] : []), ...combat, ...rest.filter((t) => !COMBAT.includes(t))];
}
/** Scheduled session intensity → cardio intensity (Varies counts as moderate). */
export const INTENSITY_FROM_SCHEDULE: Record<string, CardioIntensity> = { technical: 'light', moderate: 'moderate', varies: 'moderate', hard: 'vigorous' };
