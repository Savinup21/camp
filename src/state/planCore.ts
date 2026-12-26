// Pure plan assembly: engine week + per-day check-in adjustments. No React, no I/O → unit-tested.
import {
  addDays, adjustToday, daysBetween, generatePlan, noteSkippedFavourites, trainingAdjustment, readinessLevel, readinessScore, safetyContext, weekIndexFor,
  applyOverrides, type Camp, type CheckIn, type Season, type LoggedSet, type PlannedSession, type Readiness, type PlanInput, type SportSession, type WeekInput,
  type DayChoice, type SavedWorkout, type WeekOverride,
} from '../engine';
import type { StoredProfile } from '../db/repos';

/** A started or finished session: its plan is frozen (logged history never changes). */
export interface RunRecord { id: string; date: string; status: 'started' | 'finished' | 'skipped'; plan: PlannedSession; extra?: boolean }

export interface PlanData {
  profile: StoredProfile | null;
  sport: SportSession[];
  camp: Camp | null;
  /** Season sports (Part 4). Absent on data loaded before seasons existed. */
  season?: Season | null;
  /** One-week changes (move / add / drop / legacy replace_week). */
  overrides: WeekOverride[];
  logs: LoggedSet[];
  checkIns: CheckIn[];
  /** Dates where the athlete chose "Do the original anyway" on a red day. */
  forceOriginal: string[];
  /** Per-day calls: shorter session / different type (D17). */
  dayChoices?: DayChoice[];
  /** My workouts (built by the athlete). */
  savedWorkouts?: SavedWorkout[];
  /** Started / finished sessions (frozen). */
  runs?: RunRecord[];
  /** Stored planned rows (status 'planned') — what was planned for days that are now past. */
  stored?: PlannedSession[];
  /** Pro entitlement. Only `false` turns training preferences off (absent = not known yet → on). */
  pro?: boolean;
}

/** The profile the planner sees: without Pro, training preferences are kept in storage but ignored. */
/**
 * Saved workouts the plan may place. Free (2026-12-26): workouts assigned to a split day (Workouts tab), and every
 * workout in "I build my own". Camp mode slotting unassigned workouts in by kind stays Pro.
 */
export function planSaved(data: Pick<PlanData, 'savedWorkouts'>, profile: StoredProfile, enabled: boolean): SavedWorkout[] {
  const all = data.savedWorkouts ?? [];
  return enabled || profile.planStyle === 'own' ? all : all.filter((w) => w.day);
}

export function planProfile(p: StoredProfile, enabled: boolean): StoredProfile {
  if (enabled) return p;
  const { intensity: _i, favourites: _f, never: _n, ...rest } = p;
  return rest;
}

/** What a day in the week is, from the athlete's point of view. */
export type DayStatus = 'planned' | 'started' | 'done' | 'missed';

export interface WeekPlan {
  weekStart: string;
  sport: SportSession[];
  /** True when this week's sport schedule was changed (sparring moved / added). */
  overridden: boolean;
  /** Sessions after check-in adjustments (future) or as logged (past). */
  sessions: PlannedSession[];
  /** The unadjusted session, keyed by id, for every session a check-in changed. */
  originals: Record<string, PlannedSession>;
  /** Status per session id. */
  status: Record<string, DayStatus>;
}

export function checkInFor(data: Pick<PlanData, 'checkIns'>, date: string): CheckIn | undefined {
  return data.checkIns.find((c) => c.date === date);
}

export function readinessOf(c: CheckIn): Readiness {
  return readinessLevel(readinessScore(c));
}

/**
 * 'full' (pro): every check-in adjustment. 'safety' (free): only the protective ones — pain, red days, and
 * protecting fight training (lifting first, or after a hard session).
 * Free athletes still get "stop on sharp pain", pain-region swaps and recovery when running on empty;
 * gating safety behind a paywall would break the "never train through pain" rule.
 */
export type AdjustMode = 'full' | 'safety';

export function shouldAdjust(c: CheckIn, mode: AdjustMode): boolean {
  if (mode === 'full') return true;
  return c.pain !== null || readinessOf(c) === 'red' || trainingAdjustment(c) !== null;
}

/**
 * The free week shows the whole product (spec §4): every check-in adjustment, amber included.
 * After it, free athletes keep the safety ones only.
 */
export function effectiveMode(mode: AdjustMode, profile: Pick<StoredProfile, 'planStartDate'>, weekStart: string): AdjustMode {
  return mode === 'safety' && isFreeWeek(profile, weekStart) ? 'full' : mode;
}

/** The plan's first week (the week containing the start date) is free. */
export function isFreeWeek(profile: Pick<StoredProfile, 'planStartDate'>, weekStart: string): boolean {
  return weekIndexFor(profile.planStartDate, weekStart) === 0;
}

/**
 * One week. Days before `today` show what actually happened (frozen runs, or the stored plan marked missed);
 * today onward is generated around the frozen sessions and adjusted by check-ins. Logged history never moves.
 */
export function planWeek(data: PlanData, weekStart: string, requested: AdjustMode = 'full', today: string = weekStart): WeekPlan | null {
  if (!data.profile) return null;
  // The free week gets the full experience (as effectiveMode does); after it, preferences need Pro.
  const enabled = data.pro !== false || isFreeWeek(data.profile, weekStart);
  const profile = planProfile(data.profile, enabled);
  const mode = effectiveMode(requested, profile, weekStart);
  const weekEnd = addDays(weekStart, 6);
  const overridden = data.overrides.some((o) => o.weekStart === weekStart);
  const sport = applyOverrides(data.sport, data.overrides, weekStart);
  const all = (data.runs ?? []).filter((r) => r.status !== 'skipped');
  // Extra sessions sit on top of the plan: they don't replace the day's lift or fix its slot.
  const runs = all.filter((r) => !r.extra);
  const inWeek = (d: string) => d >= weekStart && d <= weekEnd;
  const from = today > weekStart ? today : weekStart;
  const input: PlanInput = {
    profile, recurringSchedule: data.sport, weekOverrides: data.overrides, ...(data.camp ? { camp: data.camp } : {}), ...(data.season ? { season: data.season } : {}), dayChoices: data.dayChoices ?? [],
    savedWorkouts: planSaved(data, profile, enabled),
    logs: data.logs, sessions: runs.map((r) => ({ id: r.id, date: r.date, status: r.status, plan: r.plan })),
    checkIns: data.checkIns, fromDate: from, horizonDays: daysBetween(from, weekEnd), planStartDate: profile.planStartDate,
  };
  const weekIndex = weekIndexFor(profile.planStartDate, weekStart);
  const legacy: WeekInput = { profile, sportSessions: sport, ...(data.camp ? { camp: data.camp } : {}), ...(data.season ? { season: data.season } : {}), logs: data.logs, weekStart, planStartDate: profile.planStartDate };
  const originals: Record<string, PlannedSession> = {};
  const status: Record<string, DayStatus> = {};
  const runDates = new Set(runs.map((r) => r.date));
  const generated = from > weekEnd ? [] : generatePlan(input).filter((s) => !runDates.has(s.date)).map((s) => {
    status[s.id] = 'planned';
    const ci = checkInFor(data, s.date);
    if (!ci || !shouldAdjust(ci, mode)) return s;
    const ctx = { ...safetyContext(legacy, s.date, weekIndex), forceOriginal: data.forceOriginal.includes(s.date), amber: mode === 'full' };
    const adjusted = noteSkippedFavourites(s, adjustToday(s, ci, ctx), profile.favourites ?? []);
    if (JSON.stringify(adjusted) !== JSON.stringify(s)) originals[s.id] = s;
    return adjusted;
  });
  const frozen = all.filter((r) => inWeek(r.date)).map((r) => { status[r.id] = r.status === 'finished' ? 'done' : 'started'; return r.plan; });
  const missed = (data.stored ?? []).filter((p) => inWeek(p.date) && p.date < from && !runDates.has(p.date)).map((p) => { status[p.id] = 'missed'; return p; });
  const sessions = [...frozen, ...missed, ...generated].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { weekStart, sport, overridden, sessions, originals, status };
}

/** Days of plan stored ahead (today + 13 = two weeks). */
export const STORED_HORIZON = 13;

/** The engine's plan from today (unadjusted by check-ins), around frozen runs — what gets stored. */
export function futurePlan(data: PlanData, today: string): PlannedSession[] {
  if (!data.profile) return [];
  const enabled = data.pro !== false;
  const profile = planProfile(data.profile, enabled);
  const all = (data.runs ?? []).filter((r) => r.status !== 'skipped');
  // Extra sessions sit on top of the plan: they don't replace the day's lift or fix its slot.
  const runs = all.filter((r) => !r.extra);
  const runDates = new Set(runs.map((r) => r.date));
  return generatePlan({
    profile, recurringSchedule: data.sport, weekOverrides: data.overrides, ...(data.camp ? { camp: data.camp } : {}), ...(data.season ? { season: data.season } : {}), dayChoices: data.dayChoices ?? [],
    savedWorkouts: planSaved(data, profile, enabled),
    logs: data.logs, sessions: runs.map(({ extra: _e, ...r }) => r), checkIns: data.checkIns, fromDate: today, horizonDays: STORED_HORIZON,
    planStartDate: profile.planStartDate,
  }).filter((s) => !runDates.has(s.date));
}

/** JSON with object keys sorted at every level, so key order (engine vs storage) never matters. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

/**
 * Same plan, regardless of key order. The stored plan comes back from SQLite with its keys in storage order, the
 * engine builds them in its own order — a plain JSON.stringify comparison never matched and rewrote the plan forever.
 */
export function samePlan(a: readonly PlannedSession[], b: readonly PlannedSession[]): boolean {
  return canonical(a) === canonical(b);
}
