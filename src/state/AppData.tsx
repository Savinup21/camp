// App data: loaded from SQLite once, mutated through actions that write first, then refresh.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getDb } from '../db/client';
import type { Db } from '../db/driver';
import * as repo from '../db/repos';
import { ALL_TABLES } from '../db/schema';
import { onSynced, requestSync } from '../sync/runner';
import type { Camp, CheckIn, Season, Profile, LoggedSet, PlannedSession, PriorLiftingDay, SavedWorkout, SessionKind, SportSession, Variant, WeekOverride } from '../engine/types';
import { localToday } from '../lib/ids';
import type { FoodEntry } from '../nutrition/types';
import type { NutritionGoal } from '../nutrition/goals';
import { addDays } from '../engine/dates';
import { newId } from '../lib/ids';
import { loadsIn } from './loadUnits';
import { futurePlan, type PlanData, samePlan } from './planCore';
import { setPref, type PrefList } from './prefs';

export interface AppData extends PlanData {
  workouts: repo.Workout[];
  /** Every camp, newest event first (past-camps list). */
  camps: Camp[];
  /** "How did it go?" for the current camp — on this phone only. */
  campNote: string | null;
  /** Logged food, last FOOD_DAYS days (Nutrition). */
  food: FoodEntry[];
  nutritionGoal: NutritionGoal | null;
  cardio: repo.CardioEntry[];
}

/** How much food history the app keeps in memory (older days load on demand). */
export const FOOD_DAYS = 120;

export interface OnboardingResult {
  profile: repo.StoredProfile;
  sport: SportSession[];
  camp: Camp | null;
  /** Season sports: the season dates entered in onboarding (Part 4). */
  season?: Season | null;
  /** Diagnostic only (shadow reveal) — saved to profile.prior_lifting_days, never planned from. */
  priorLifting: PriorLiftingDay[] | null;
}

interface Actions {
  completeOnboarding(r: OnboardingResult): Promise<void>;
  /** One-week change: move / add / drop a training session for that week only. */
  addWeekOverride(o: Omit<WeekOverride, 'id'>): Promise<void>;
  clearWeekOverride(weekStart: string): Promise<void>;
  startWorkout(plan: PlannedSession, opts?: { extra?: boolean; startedAt?: string }): Promise<repo.Workout>;
  saveWorkoutPlan(id: string, plan: PlannedSession): Promise<void>;
  logSet(set: LoggedSet): Promise<void>;
  deleteSet(id: string): Promise<void>;
  restoreSet(id: string): Promise<void>;
  finishWorkout(id: string, completedAt?: string): Promise<repo.Workout | null>;
  /** Edit a logged session (D14): note / duration / date; sets recounted. */
  editRun(id: string, edits: { note?: string | null; durationMin?: number; date?: string }): Promise<void>;
  saveCheckIn(c: CheckIn): Promise<void>;
  setForceOriginal(date: string, on: boolean): Promise<void>;
  saveCamp(c: Camp): Promise<void>;
  /** Season sports (Part 4). */
  saveSeason(s: Season): Promise<void>;
  /** End the season early: post-season starts tomorrow (endedAt = today). After the end date it just closes it. */
  endSeason(): Promise<void>;
  /** Close a season (no longer the active one). */
  closeSeason(): Promise<void>;
  /** End the camp. Before the event → straight into the recovery week (endedAt = today). */
  endCamp(): Promise<void>;
  /** Close a finished camp (no longer the active one). */
  closeCamp(): Promise<void>;
  saveReflection(text: string): Promise<void>;
  updateProfile(p: repo.StoredProfile): Promise<void>;
  replaceSchedule(s: SportSession[]): Promise<void>;
  /** Wipe every local row (account deletion). Profile becomes null → onboarding. */
  deleteLocalData(): Promise<void>;
  /** Written to SQLite the moment it's logged. */
  logFood(e: FoodEntry): Promise<void>;
  deleteFood(id: string): Promise<void>;
  restoreFood(id: string): Promise<void>;
  /** Log a plate (several foods as one meal); `replaces`: entry ids it replaces when editing today's plate. */
  logFoods(entries: FoodEntry[], replaces?: string[]): Promise<void>;
  /** Remove / bring back every food of a meal at once (undo). */
  deleteFoods(ids: string[]): Promise<void>;
  restoreFoods(ids: string[]): Promise<void>;
  saveNutritionGoal(g: NutritionGoal | null): Promise<void>;
  /** "Short on time?" / "Swap" for one day (D17). null clears that part. */
  setDayChoice(date: string, patch: { minutes?: number | null; kind?: SessionKind | null; variant?: Variant | null }): Promise<void>;
  deleteWeekOverride(id: string): Promise<void>;
  /** My workouts: insert or update by id; delete is soft (syncs). */
  saveWorkout(w: SavedWorkout): Promise<void>;
  deleteWorkout(id: string): Promise<void>;
  logCardio(c: repo.CardioEntry): Promise<void>;
  deleteCardio(id: string): Promise<void>;
  /** Every week / Never / neither for one exercise (the lists are exclusive). */
  setExercisePref(id: string, list: PrefList | null): Promise<void>;
  setIntensity(i: NonNullable<Profile['intensity']>): Promise<void>;
  /** Pro entitlement from ProProvider (which sits inside this provider): without it, training preferences are ignored. */
  setPro(pro: boolean): void;
}

type Status = { state: 'loading' } | { state: 'error'; error: Error } | { state: 'ready' };

const EMPTY: AppData = { profile: null, sport: [], camp: null, season: null, overrides: [], logs: [], workouts: [], checkIns: [], forceOriginal: [], camps: [], campNote: null, food: [], nutritionGoal: null, cardio: [], dayChoices: [], savedWorkouts: [] };
const DataCtx = createContext<{ data: AppData; status: Status; actions: Actions } | null>(null);

async function load(db: Db): Promise<AppData> {
  const [profile, sport, camp, overrides, logs, workouts, checkIns, camps, stored] = await Promise.all([
    repo.getProfile(db), repo.getSportSessions(db), repo.getActiveCamp(db),
    repo.getWeekOverrides(db), repo.getLoggedSets(db), repo.getWorkouts(db), repo.getCheckIns(db), repo.getCamps(db),
    repo.getFuturePlan(db, '0000-01-01'),
  ]);
  const season = await repo.getActiveSeason(db);
  const campNote = camp ? await repo.getCampNote(db, camp.id) : null;
  const today = localToday();
  const food = await repo.getFoodEntries(db, addDays(today, -FOOD_DAYS), addDays(today, 1));
  const nutritionGoal = await repo.getNutritionGoal(db);
  const cardio = await repo.getCardio(db, addDays(today, -FOOD_DAYS), addDays(today, 1));
  const dayChoices = await repo.getDayChoices(db);
  const savedWorkouts = await repo.getSavedWorkouts(db);
  const forceOriginal = checkIns.filter((c) => c.overrideRed).map((c) => c.date);
  const runs = workouts.map((w) => ({ id: w.id, date: w.date, status: w.status, plan: w.plan, extra: w.extra }));
  // History in the athlete's current unit: a set logged in kg shows (and drives suggestions) in lb after a switch.
  const shownLogs = profile ? loadsIn(logs, profile.units) : logs;
  return { profile, sport, camp, season, overrides, logs: shownLogs, workouts, runs, stored, checkIns, forceOriginal, camps, campNote, food, nutritionGoal, cardio, dayChoices, savedWorkouts };
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [loaded, setData] = useState<AppData>(EMPTY);
  // Kept apart from the SQLite data so a reload never forgets it.
  const [pro, setProState] = useState<boolean | undefined>(undefined);
  const data = useMemo<AppData>(() => (pro === undefined ? loaded : { ...loaded, pro }), [loaded, pro]);
  const [status, setStatus] = useState<Status>({ state: 'loading' });

  // A background sync that pulled changes → reload from SQLite.
  useEffect(() => onSynced(() => { void getDb().then(load).then(setData); }), []);

  // Keep the stored plan in step with the engine: regenerates future, unstarted sessions only.
  // Past planned rows stay as the record of what was planned (shown as "not logged").
  useEffect(() => {
    if (!data.profile) return;
    const today = localToday();
    const next = futurePlan(data, today);
    const current = (data.stored ?? []).filter((s) => s.date >= today);
    if (samePlan(next, current)) return;
    void (async () => {
      const db = await getDb();
      await repo.replaceFuturePlan(db, today, next);
      const stored = await repo.getFuturePlan(db, '0000-01-01');
      setData((d) => ({ ...d, stored }));
      requestSync();
    })().catch(() => undefined);
  }, [data]);

  useEffect(() => {
    getDb().then(load).then((d) => { setData(d); setStatus({ state: 'ready' }); })
      .catch((e: unknown) => setStatus({ state: 'error', error: e instanceof Error ? e : new Error(String(e)) }));
  }, []);

  /** Run a write, then reload everything. Small dataset — simplicity wins. */
  const write = useCallback(async <R,>(fn: (db: Db) => Promise<R>): Promise<R> => {
    const db = await getDb();
    const result = await fn(db);
    setData(await load(db));
    requestSync();
    return result;
  }, []);

  const actions = useMemo<Actions>(() => ({
    completeOnboarding: (r) => write((db) => repo.completeOnboarding(db, r)),
    addWeekOverride: (o) => write((db) => repo.addWeekOverride(db, { ...o, id: newId() })),
    clearWeekOverride: (weekStart) => write((db) => repo.clearWeekOverrides(db, weekStart)),
    startWorkout: (plan, o) => write((db) => repo.startWorkout(db, plan, o?.startedAt, false, o?.extra ?? false)),
    saveWorkoutPlan: (id, plan) => write((db) => repo.updateWorkoutPlan(db, id, plan)),
    // Every set is stamped with the unit it's logged in (the profile's unit right now).
    logSet: (set) => write(async (db) => { const p = await repo.getProfile(db); await repo.logSet(db, { ...set, units: p?.units ?? set.units ?? 'kg' }); }),
    deleteSet: (id) => write((db) => repo.deleteSet(db, id)),
    restoreSet: (id) => write((db) => repo.restoreSet(db, id)),
    finishWorkout: (id, at) => write((db) => repo.finishWorkout(db, id, at)),
    editRun: (id, edits) => write((db) => repo.recomputeRun(db, id, edits)),
    saveCheckIn: (c) => write((db) => repo.saveCheckIn(db, c)),
    setForceOriginal: (date, on) => write((db) => repo.setOverrideRed(db, date, on)),
    saveCamp: (c) => write((db) => repo.saveCamp(db, c)),
    saveSeason: (s) => write((db) => repo.saveSeason(db, s)),
    endSeason: () => write(async (db) => {
      const s = await repo.getActiveSeason(db);
      if (!s) return;
      const today = localToday();
      await repo.saveSeason(db, today < s.endDate ? { ...s, endedAt: today } : { ...s, active: false });
    }),
    closeSeason: () => write(async (db) => {
      const s = await repo.getActiveSeason(db);
      if (s) await repo.saveSeason(db, { ...s, active: false });
    }),
    endCamp: () => write(async (db) => {
      const c = await repo.getActiveCamp(db);
      if (!c) return;
      const today = localToday();
      // Before (or on) the event → recovery week starts today. After it, the recovery week is already running.
      await repo.saveCamp(db, today <= c.eventDate ? { ...c, endedAt: today } : { ...c, active: false });
    }),
    closeCamp: () => write(async (db) => {
      const c = await repo.getActiveCamp(db);
      if (c) await repo.saveCamp(db, { ...c, active: false });
    }),
    saveReflection: (text) => write(async (db) => {
      const c = await repo.getActiveCamp(db);
      if (c) await repo.saveCampNote(db, c.id, text);
    }),
    updateProfile: (p) => write((db) => repo.saveProfile(db, p)),
    replaceSchedule: (sessions) => write((db) => repo.replaceSportSessions(db, sessions)),
    logFood: (e) => write((db) => repo.saveFoodEntry(db, e)),
    deleteFood: (id) => write((db) => repo.deleteFoodEntry(db, id)),
    restoreFood: (id) => write((db) => repo.restoreFoodEntry(db, id)),
    logFoods: (entries, replaces = []) => write((db) => repo.saveFoodEntries(db, entries, replaces)),
    deleteFoods: (ids) => write(async (db) => { for (const id of ids) await repo.deleteFoodEntry(db, id); }),
    restoreFoods: (ids) => write(async (db) => { for (const id of ids) await repo.restoreFoodEntry(db, id); }),
    saveNutritionGoal: (g) => write((db) => (g ? repo.saveNutritionGoal(db, g) : repo.clearNutritionGoal(db))),
    logCardio: (c) => write((db) => repo.saveCardio(db, c)),
    setDayChoice: (date, patch) => write((db) => repo.setDayChoice(db, date, patch)),
    deleteWeekOverride: (id) => write((db) => repo.deleteWeekOverride(db, id)),
    saveWorkout: (w) => write((db) => repo.saveSavedWorkout(db, w)),
    deleteWorkout: (id) => write((db) => repo.deleteSavedWorkout(db, id)),
    deleteCardio: (id) => write((db) => repo.deleteCardio(db, id)),
    setExercisePref: (id, list) => write(async (db) => {
      const p = await repo.getProfile(db);
      if (p) await repo.saveProfile(db, setPref(p, id, list));
    }),
    setIntensity: (i) => write(async (db) => {
      const p = await repo.getProfile(db);
      if (p) await repo.saveProfile(db, { ...p, intensity: i });
    }),
    setPro: (on) => setProState(on),
    deleteLocalData: async () => {
      const db = await getDb();
      await repo.wipeAll(db, ALL_TABLES);
      setData(await load(db));
    },
  }), [write]);

  const value = useMemo(() => ({ data, status, actions }), [data, status, actions]);
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(DataCtx);
  if (!ctx) throw new Error('useApp must be used inside AppDataProvider');
  return ctx;
}
