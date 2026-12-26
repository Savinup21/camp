// Typed repositories over the Db surface. Soft deletes only (sync needs tombstones).
import type {
  AgeBand, BodyRegion, Camp, CheckIn, Equipment, Experience, Goal, Intensity, LiftingDays, LoggedSet, PlannedSession, Profile,
  SessionKind, Phase, Season, Split, Sport, SportSession, Units, Variant, Weekday, WeekLayout, WeekOverride, DayChoice, PriorDayType, PriorLiftingDay, PlannedExercise, SavedWorkout,
} from '../engine/types';
import { normalizeGoal, normalizeIntensity, normalizeSplit } from '../engine/legacy';
import { getExercise } from '../engine/select';
import { isSplitDay } from '../engine/splitDays';
import { readPlanned, writePlanned, type PlannedExerciseRow, type PlannedSessionRow } from './planRows';
import { inTx, nowIso, type Db } from './driver';
import { newId } from '../lib/ids';
import type { Food, FoodEntry, FoodSource, Meal } from '../nutrition/types';
import type { ActivityLevel, CardioIntensity, CardioType, GoalLabel, NutritionGoal, Sex } from '../nutrition/goals';

const withGoalSplit = (goal: Goal | undefined, split: Split | undefined) => ({ ...(goal ? { goal } : {}), ...(split ? { split } : {}) });

// ---------- wipe (account deletion) ----------
export async function wipeAll(db: Db, tables: readonly string[]): Promise<void> {
  await inTx(db, async () => {
    for (const t of tables) await db.execAsync(`DELETE FROM ${t}`);
  });
}

// ---------- kv ----------
export async function kvGet(db: Db, key: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [key]);
  return r?.value ?? null;
}
export async function kvDelete(db: Db, key: string): Promise<void> {
  await db.runAsync('DELETE FROM kv WHERE key = ?', [key]);
}
export async function kvSet(db: Db, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    [key, value, nowIso()],
  );
}

// ---------- profile ----------
export interface StoredProfile extends Profile { planStartDate: string }

interface ProfileRow {
  id: string; sport: string; experience: string; age_band: string; bodyweight_kg: number | null; units: string;
  equipment: string; lifting_days: number; session_minutes: number; plan_start_date: string;
  goal: string | null; split: string | null; layout?: string | null;
  intensity?: string | null; favourites?: string | null; never?: string | null; plan_style?: string | null;
}

export async function getProfile(db: Db): Promise<StoredProfile | null> {
  const r = await db.getFirstAsync<ProfileRow>(
    'SELECT * FROM profile WHERE deleted_at IS NULL ORDER BY updated_at DESC, id DESC LIMIT 1', [],
  );
  if (!r) return null;
  return {
    id: r.id, sport: r.sport as Sport, experience: r.experience as Experience, ageBand: r.age_band as AgeBand,
    ...(r.bodyweight_kg !== null ? { bodyweightKg: r.bodyweight_kg } : {}),
    units: r.units as Units, equipment: JSON.parse(r.equipment) as Equipment[],
    liftingDaysPerWeek: r.lifting_days as LiftingDays, sessionMinutes: r.session_minutes,
    planStartDate: r.plan_start_date,
    ...withGoalSplit(normalizeGoal(r.goal as Goal | 'fight' | null), normalizeSplit(r.split as Split | 'full' | 'auto' | null)),
    ...withLayout(parseLayout(r.layout ?? null)),
    ...withPrefs(r),
  };
}

function withPrefs(r: ProfileRow): Pick<Profile, 'intensity' | 'favourites' | 'never' | 'planStyle'> {
  const favourites = parseIdList(r.favourites ?? null);
  const never = parseIdList(r.never ?? null);
  return {
    ...(r.intensity === 'normal' || r.intensity === 'hard' ? { intensity: r.intensity } : {}),
    ...(favourites ? { favourites } : {}),
    ...(never ? { never } : {}),
    ...(r.plan_style === 'own' ? { planStyle: 'own' as const } : {}),
  };
}

const knownExercise = (id: string) => { try { getExercise(id); return true; } catch { return false; } };

/** Tolerant parse of a stored exercise id list. Non-strings, duplicates and ids no longer in the library are dropped; nothing usable → undefined. */
export function parseIdList(raw: string | null): string[] | undefined {
  if (!raw) return undefined;
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return undefined; }
  if (!Array.isArray(v)) return undefined;
  const out = [...new Set(v.filter((x): x is string => typeof x === 'string' && knownExercise(x)))];
  return out.length ? out : undefined;
}

const idListJson = (ids: string[] | undefined) => (ids && ids.length ? JSON.stringify(ids) : null);

const withLayout = (layout: WeekLayout | undefined) => (layout ? { layout } : {});
const KINDS: readonly SessionKind[] = ['full_body', 'upper', 'lower', 'power', 'lower_light', 'strength_endurance', 'recovery'];
const VARIANTS: readonly string[] = ['A', 'B', 'C', 'push', 'pull'];

/** Tolerant parse of profile.layout. Bad days/kinds are dropped, a bad variant is dropped; nothing usable → undefined. */
export function parseLayout(raw: string | null): WeekLayout | undefined {
  if (!raw) return undefined;
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return undefined; }
  if (!v || typeof v !== 'object') return undefined;
  const out: WeekLayout = {};
  for (const [k, slot] of Object.entries(v as Record<string, unknown>)) {
    const d = Number(k);
    if (!Number.isInteger(d) || d < 0 || d > 6) continue;
    if (slot === 'rest') { out[d as Weekday] = 'rest'; continue; }
    const o = slot as { kind?: unknown; variant?: unknown } | null;
    if (!o || typeof o !== 'object' || !KINDS.includes(o.kind as SessionKind)) continue;
    out[d as Weekday] = { kind: o.kind as SessionKind, ...(VARIANTS.includes(o.variant as string) ? { variant: o.variant as Variant } : {}) };
  }
  return Object.keys(out).length ? out : undefined;
}

export async function saveProfile(db: Db, p: StoredProfile): Promise<void> {
  const t = nowIso();
  await db.runAsync(
    `INSERT INTO profile (id, sport, experience, age_band, bodyweight_kg, units, equipment, lifting_days, session_minutes, plan_start_date, goal, split, layout, intensity, favourites, never, plan_style, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET sport = excluded.sport, experience = excluded.experience, age_band = excluded.age_band,
       bodyweight_kg = excluded.bodyweight_kg, units = excluded.units, equipment = excluded.equipment,
       lifting_days = excluded.lifting_days, session_minutes = excluded.session_minutes,
       plan_start_date = excluded.plan_start_date, goal = excluded.goal, split = excluded.split, layout = excluded.layout,
       intensity = excluded.intensity, favourites = excluded.favourites, never = excluded.never, plan_style = excluded.plan_style,
       updated_at = excluded.updated_at, deleted_at = NULL`,
    [p.id, p.sport, p.experience, p.ageBand, p.bodyweightKg ?? null, p.units, JSON.stringify(p.equipment),
      p.liftingDaysPerWeek, p.sessionMinutes, p.planStartDate, p.goal ?? 'all_round', p.split ?? 'auto',
      p.layout && Object.keys(p.layout).length ? JSON.stringify(p.layout) : null,
      p.intensity === 'hard' ? 'hard' : null, idListJson(p.favourites), idListJson(p.never), p.planStyle === 'own' ? 'own' : null, t, t],
  );
}

// ---------- prior lifting (shadow brief §4.3) ----------
// DIAGNOSTIC ONLY: what the athlete lifted before Camp. Read by the reveal and the Week shadow comparison.
// Deliberately NOT part of StoredProfile / Profile, so it can never reach generatePlan (see plannerIsolation.test.ts).

/** Tolerant parse of profile.prior_lifting_days. Bad entries are dropped; nothing usable → null. */
export function parsePriorLifting(raw: string | null): PriorLiftingDay[] | null {
  if (!raw) return null;
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(v)) return null;
  // Two shapes: new {day, type, heavy}; legacy {day, heavyLegs} (before fatigue groups) → heavy ⇒ a heavy legs
  // day, light/absent ⇒ a light full-body day. One entry per day; a heavy entry wins over a light one.
  const TYPES: readonly PriorDayType[] = ['legs', 'push', 'pull', 'full'];
  const byDay = new Map<number, PriorLiftingDay>();
  for (const e of v as unknown[]) {
    if (typeof e !== 'object' || e === null) continue;
    const { day, type, heavy, heavyLegs } = e as { day?: unknown; type?: unknown; heavy?: unknown; heavyLegs?: unknown };
    if (typeof day !== 'number' || !Number.isInteger(day) || day < 0 || day > 6) continue;
    let entry: PriorLiftingDay;
    if (type !== undefined) {
      if (!TYPES.includes(type as PriorDayType) || (heavy !== undefined && typeof heavy !== 'boolean')) continue;
      entry = { day: day as Weekday, type: type as PriorDayType, heavy: heavy === true };
    } else {
      if (heavyLegs !== undefined && typeof heavyLegs !== 'boolean') continue;
      entry = heavyLegs === true ? { day: day as Weekday, type: 'legs', heavy: true } : { day: day as Weekday, type: 'full', heavy: false };
    }
    const prev = byDay.get(day);
    if (!prev || (!prev.heavy && entry.heavy)) byDay.set(day, entry);
  }
  if (byDay.size === 0) return null;
  return [...byDay.values()].sort((a, b) => a.day - b.day);
}

export async function getPriorLifting(db: Db): Promise<PriorLiftingDay[] | null> {
  const r = await db.getFirstAsync<{ v: string | null }>(
    'SELECT prior_lifting_days AS v FROM profile WHERE deleted_at IS NULL ORDER BY updated_at DESC, id DESC LIMIT 1', [],
  );
  return parsePriorLifting(r?.v ?? null);
}

/** Empty or null → NULL ("skipped / doesn't lift"). Bumps updated_at so it syncs. */
export async function savePriorLifting(db: Db, profileId: string, prior: readonly PriorLiftingDay[] | null): Promise<void> {
  const clean = parsePriorLifting(prior && prior.length > 0 ? JSON.stringify(prior) : null);
  await db.runAsync('UPDATE profile SET prior_lifting_days = ?, updated_at = ? WHERE id = ?', [clean ? JSON.stringify(clean) : null, nowIso(), profileId]);
}

// ---------- sport schedule ----------
interface SportRow { id: string; weekday: number; intensity: string; time_of_day: string }
const toSport = (r: SportRow): SportSession => ({
  id: r.id, weekday: r.weekday as Weekday, intensity: normalizeIntensity(r.intensity as Intensity | 'unknown'), timeOfDay: r.time_of_day as 'am' | 'pm',
});

export async function getSportSessions(db: Db): Promise<SportSession[]> {
  const rows = await db.getAllAsync<SportRow>(
    'SELECT id, weekday, intensity, time_of_day FROM sport_sessions WHERE deleted_at IS NULL ORDER BY weekday, time_of_day, id', [],
  );
  return rows.map(toSport);
}

/** Replace the recurring schedule (soft-deletes rows that are gone). */
export async function replaceSportSessions(db: Db, sessions: readonly SportSession[]): Promise<void> {
  const t = nowIso();
  await inTx(db, async () => {
    const keep = sessions.map((s) => s.id);
    const existing = await db.getAllAsync<{ id: string }>('SELECT id FROM sport_sessions WHERE deleted_at IS NULL', []);
    for (const e of existing) {
      if (!keep.includes(e.id)) await db.runAsync('UPDATE sport_sessions SET deleted_at = ?, updated_at = ? WHERE id = ?', [t, t, e.id]);
    }
    for (const s of sessions) {
      await db.runAsync(
        `INSERT INTO sport_sessions (id, weekday, intensity, time_of_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET weekday = excluded.weekday, intensity = excluded.intensity,
           time_of_day = excluded.time_of_day, updated_at = excluded.updated_at, deleted_at = NULL`,
        [s.id, s.weekday, s.intensity, s.timeOfDay, t, t],
      );
    }
  });
}

// ---------- one-week overrides ----------
interface OverrideRow {
  id: string; week_start: string; op: string; sport_session_id: string | null; weekday: number | null;
  intensity: string | null; time_of_day: string | null; sessions_json: string | null;
}

const toOverride = (r: OverrideRow): WeekOverride => ({
  id: r.id, weekStart: r.week_start, op: r.op as WeekOverride['op'],
  ...(r.sport_session_id ? { sportSessionId: r.sport_session_id } : {}),
  ...(r.weekday !== null ? { weekday: r.weekday as Weekday } : {}),
  ...(r.intensity ? { intensity: normalizeIntensity(r.intensity as Intensity | 'unknown') } : {}),
  ...(r.time_of_day ? { timeOfDay: r.time_of_day as 'am' | 'pm' } : {}),
  ...(r.sessions_json ? { sessions: JSON.parse(r.sessions_json) as SportSession[] } : {}),
});

/** Live one-week changes, in the order they were made (applyOverrides replays them in order). */
export async function getWeekOverrides(db: Db): Promise<WeekOverride[]> {
  const rows = await db.getAllAsync<OverrideRow>('SELECT * FROM week_overrides WHERE deleted_at IS NULL ORDER BY week_start, created_at, id', []);
  return rows.map(toOverride);
}

export async function addWeekOverride(db: Db, o: WeekOverride, at = nowIso()): Promise<void> {
  await db.runAsync(
    `INSERT INTO week_overrides (id, week_start, op, sport_session_id, weekday, intensity, time_of_day, sessions_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [o.id, o.weekStart, o.op, o.sportSessionId ?? null, o.weekday ?? null, o.intensity ?? null, o.timeOfDay ?? null,
      o.sessions ? JSON.stringify(o.sessions) : null, at, at],
  );
}

/** "Reset this week": soft-delete every change for the week. */
/** Undo one one-week change (e.g. "Skipped" on Today). */
export async function deleteWeekOverride(db: Db, id: string, at = nowIso()): Promise<void> {
  await db.runAsync('UPDATE week_overrides SET deleted_at = ?, updated_at = ? WHERE id = ?', [at, at, id]);
}

export async function clearWeekOverrides(db: Db, weekStart: string): Promise<void> {
  const t = nowIso();
  await db.runAsync('UPDATE week_overrides SET deleted_at = ?, updated_at = ? WHERE week_start = ? AND deleted_at IS NULL', [t, t, weekStart]);
}

// ---------- camps + local-only notes ----------
interface CampRow { id: string; event_date: string; event_type: string; active: number; created_at: string; ended_at: string | null }

const toCamp = (r: CampRow): Camp => ({
  id: r.id, eventDate: r.event_date, eventType: r.event_type as Camp['eventType'], createdAt: r.created_at.slice(0, 10),
  active: r.active === 1, ...(r.ended_at ? { endedAt: r.ended_at } : {}),
});

/** The one active camp (newest edit wins; tie → higher id). */
export async function getActiveCamp(db: Db): Promise<Camp | null> {
  const r = await db.getFirstAsync<CampRow>(
    'SELECT * FROM camps WHERE deleted_at IS NULL AND active = 1 ORDER BY updated_at DESC, id DESC LIMIT 1', [],
  );
  return r ? toCamp(r) : null;
}

/** All camps, newest event first — for the past-camps list. */
export async function getCamps(db: Db): Promise<Camp[]> {
  const rows = await db.getAllAsync<CampRow>('SELECT * FROM camps WHERE deleted_at IS NULL ORDER BY event_date DESC, id DESC', []);
  return rows.map(toCamp);
}

export async function saveCamp(db: Db, c: Camp): Promise<void> {
  const t = nowIso();
  await db.runAsync(
    `INSERT INTO camps (id, event_date, event_type, active, ended_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET event_date = excluded.event_date, event_type = excluded.event_type,
       active = excluded.active, ended_at = excluded.ended_at, updated_at = excluded.updated_at`,
    [c.id, c.eventDate, c.eventType, c.active ? 1 : 0, c.endedAt ?? null, c.createdAt, t],
  );
}

// ---------- seasons (Part 4) ----------
interface SeasonRow { id: string; start_date: string; end_date: string; active: number; created_at: string; ended_at: string | null }

const toSeason = (r: SeasonRow): Season => ({
  id: r.id, startDate: r.start_date, endDate: r.end_date, createdAt: r.created_at.slice(0, 10),
  active: r.active === 1, ...(r.ended_at ? { endedAt: r.ended_at } : {}),
});

/** The one active season (newest edit wins; tie → higher id). */
export async function getActiveSeason(db: Db): Promise<Season | null> {
  const r = await db.getFirstAsync<SeasonRow>('SELECT * FROM seasons WHERE deleted_at IS NULL AND active = 1 ORDER BY updated_at DESC, id DESC LIMIT 1', []);
  return r ? toSeason(r) : null;
}

/** All seasons, newest first. */
export async function getSeasons(db: Db): Promise<Season[]> {
  const rows = await db.getAllAsync<SeasonRow>('SELECT * FROM seasons WHERE deleted_at IS NULL ORDER BY start_date DESC, id DESC', []);
  return rows.map(toSeason);
}

/** End date is never before the start date (the server rejects that row, which would stall sync). */
export async function saveSeason(db: Db, s: Season): Promise<void> {
  const t = nowIso();
  const end = s.endDate < s.startDate ? s.startDate : s.endDate;
  await db.runAsync(
    `INSERT INTO seasons (id, start_date, end_date, active, ended_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET start_date = excluded.start_date, end_date = excluded.end_date,
       active = excluded.active, ended_at = excluded.ended_at, updated_at = excluded.updated_at`,
    [s.id, s.startDate, end, s.active ? 1 : 0, s.endedAt ?? null, s.createdAt, t],
  );
}

/** "How did it go?" — this phone only. Never synced, never in analytics. */
export async function getCampNote(db: Db, campId: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ text: string }>('SELECT text FROM camp_notes WHERE camp_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 1', [campId]);
  return r?.text ?? null;
}

export async function saveCampNote(db: Db, campId: string, text: string): Promise<void> {
  const t = nowIso();
  await db.runAsync(
    `INSERT INTO camp_notes (id, camp_id, text, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at, deleted_at = NULL`,
    [`${campId}-note`, campId, text, t, t],
  );
}

// ---------- check-ins ----------
interface CheckInRow {
  id: string; date: string; hard_sport: number; soreness: number; energy: number; pain_region: string | null; pain_severity: string | null;
  training: string | null; training_intensity: string | null; hard_soon: number | null; override_red: number; updated_at: string;
}

export interface StoredCheckIn extends CheckIn {
  /** The athlete chose "Do the original anyway" on a red day. */
  overrideRed: boolean;
}

function toCheckIn(r: CheckInRow): StoredCheckIn {
  return {
    id: r.id, date: r.date, hardSportLast24h: r.hard_sport === 1,
    ...(r.hard_soon !== null ? { hardSoon: r.hard_soon === 1 } : {}),
    soreness: r.soreness as CheckIn['soreness'], energy: r.energy as CheckIn['energy'],
    pain: r.pain_region ? { region: r.pain_region as BodyRegion, severity: r.pain_severity as 'mild' | 'sharp' } : null,
    ...(r.training ? { training: r.training as NonNullable<CheckIn['training']> } : {}),
    ...(r.training ? { trainingIntensity: (r.training_intensity as Intensity | null) ?? null } : {}),
    overrideRed: r.override_red === 1,
  };
}

/** One check-in per date: newest edit wins; exact tie → higher id wins (§5.2). */
export async function getCheckIns(db: Db): Promise<StoredCheckIn[]> {
  const rows = await db.getAllAsync<CheckInRow>('SELECT * FROM check_ins WHERE deleted_at IS NULL ORDER BY date DESC, updated_at DESC, id DESC', []);
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.date) ? false : (seen.add(r.date), true))).map(toCheckIn);
}

export async function getCheckIn(db: Db, date: string): Promise<StoredCheckIn | null> {
  return (await getCheckIns(db)).find((c) => c.date === date) ?? null;
}

export async function saveCheckIn(db: Db, c: CheckIn): Promise<void> {
  const t = nowIso();
  await db.runAsync(
    `INSERT INTO check_ins (id, date, hard_sport, hard_soon, soreness, energy, pain_region, pain_severity, training, training_intensity, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET hard_sport = excluded.hard_sport, hard_soon = excluded.hard_soon, soreness = excluded.soreness,
       energy = excluded.energy, pain_region = excluded.pain_region, pain_severity = excluded.pain_severity,
       training = excluded.training, training_intensity = excluded.training_intensity, updated_at = excluded.updated_at`,
    [c.id, c.date, c.hardSportLast24h ? 1 : 0, c.hardSoon === undefined ? null : c.hardSoon ? 1 : 0, c.soreness, c.energy,
      c.pain?.region ?? null, c.pain?.severity ?? null, c.training ?? null, c.trainingIntensity ?? null, t, t],
  );
}

/** "Do the original anyway" on a red day — stored on that day's check-in. */
export async function setOverrideRed(db: Db, date: string, on: boolean): Promise<void> {
  await db.runAsync('UPDATE check_ins SET override_red = ?, updated_at = ? WHERE date = ? AND deleted_at IS NULL', [on ? 1 : 0, nowIso(), date]);
}

// ---------- planned sessions (future, unstarted) ----------
async function loadPlanned(db: Db, where: string, params: (string | number)[]): Promise<PlannedSession[]> {
  const rows = await db.getAllAsync<PlannedSessionRow>(`SELECT * FROM planned_sessions WHERE deleted_at IS NULL AND ${where} ORDER BY date, id`, params);
  if (rows.length === 0) return [];
  const ex = await db.getAllAsync<PlannedExerciseRow>(
    `SELECT * FROM planned_exercises WHERE deleted_at IS NULL AND planned_session_id IN (${rows.map(() => '?').join(', ')})`, rows.map((r) => r.id),
  );
  return rows.map((r) => readPlanned(r, ex.filter((e) => e.planned_session_id === r.id)));
}

export async function getFuturePlan(db: Db, fromDate: string): Promise<PlannedSession[]> {
  return loadPlanned(db, "status = 'planned' AND date >= ?", [fromDate]);
}

/**
 * Regenerate: replace every future, unstarted planned session from `fromDate` with `sessions`.
 * Started/done/skipped sessions and anything before `fromDate` are never touched (§1: history is immutable).
 */
export async function replaceFuturePlan(db: Db, fromDate: string, sessions: readonly PlannedSession[], at = nowIso()): Promise<void> {
  await inTx(db, async () => {
    const keep = sessions.map((s) => s.id);
    const old = await db.getAllAsync<{ id: string }>("SELECT id FROM planned_sessions WHERE status = 'planned' AND date >= ? AND deleted_at IS NULL", [fromDate]);
    for (const o of old.filter((x) => !keep.includes(x.id))) {
      await db.runAsync('UPDATE planned_sessions SET deleted_at = ?, updated_at = ? WHERE id = ?', [at, at, o.id]);
      await db.runAsync('UPDATE planned_exercises SET deleted_at = ?, updated_at = ? WHERE planned_session_id = ? AND deleted_at IS NULL', [at, at, o.id]);
    }
    const locked = await db.getAllAsync<{ id: string }>("SELECT id FROM planned_sessions WHERE status <> 'planned' AND deleted_at IS NULL", []);
    for (const s of sessions.filter((x) => x.date >= fromDate && !locked.some((l) => l.id === x.id))) await writePlanned(db, s, 'planned', at);
  });
}

// ---------- session runs (history) ----------
export interface Workout {
  id: string; date: string; kind: SessionKind; phase: Phase; plan: PlannedSession;
  status: 'started' | 'finished' | 'skipped'; overrideRed: boolean;
  startedAt: string; completedAt?: string; durationMin?: number; setsLogged: number;
  /** Logged on top of the day's plan (doesn't replace the planned lift). */
  extra: boolean;
  note?: string;
}
interface RunRow {
  id: string; planned_session_id: string; date: string; kind: string; phase: string; status: string; override_red: number;
  started_at: string; finished_at: string | null; duration_min: number | null; sets_logged: number;
  extra: number; note: string | null;
}

const toWorkout = (r: RunRow, plan: PlannedSession): Workout => ({
  id: r.id, date: r.date, kind: r.kind as SessionKind, phase: r.phase as Phase, plan, status: r.status as Workout['status'],
  overrideRed: r.override_red === 1, startedAt: r.started_at, setsLogged: r.sets_logged, extra: r.extra === 1,
  ...(r.note ? { note: r.note } : {}),
  ...(r.finished_at ? { completedAt: r.finished_at } : {}),
  ...(r.duration_min !== null ? { durationMin: r.duration_min } : {}),
});

/** History, newest first. */
export async function getWorkouts(db: Db): Promise<Workout[]> {
  const runs = await db.getAllAsync<RunRow>('SELECT * FROM session_runs WHERE deleted_at IS NULL ORDER BY date DESC, started_at DESC', []);
  if (runs.length === 0) return [];
  const plans = await loadPlanned(db, `id IN (${runs.map(() => '?').join(', ')})`, runs.map((r) => r.planned_session_id));
  return runs.flatMap((r) => {
    const plan = plans.find((p) => p.id === r.planned_session_id);
    return plan ? [toWorkout(r, plan)] : [];
  });
}

async function getWorkout(db: Db, id: string): Promise<Workout | null> {
  return (await getWorkouts(db)).find((w) => w.id === id) ?? null;
}

/** Start (or return the existing) run for a planned session. Freezes the plan as history. */
export async function startWorkout(db: Db, plan: PlannedSession, startedAt = nowIso(), overrideRed = false, extra = false): Promise<Workout> {
  const existing = await getWorkout(db, plan.id);
  if (existing) return existing;
  await inTx(db, async () => {
    await writePlanned(db, plan, 'started', startedAt);
    await db.runAsync(
      `INSERT INTO session_runs (id, planned_session_id, date, kind, phase, status, override_red, started_at, extra, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'started', ?, ?, ?, ?, ?)`,
      [plan.id, plan.id, plan.date, plan.kind, plan.phase, overrideRed ? 1 : 0, startedAt, extra ? 1 : 0, startedAt, startedAt],
    );
  });
  return { id: plan.id, date: plan.date, kind: plan.kind, phase: plan.phase, plan, status: 'started', overrideRed, startedAt, setsLogged: 0, extra };
}

/** A swap / added exercise: rewrite the run's plan rows (keeps its status — editing a finished session stays 'done'). */
export async function updateWorkoutPlan(db: Db, id: string, plan: PlannedSession): Promise<void> {
  const cur = await db.getFirstAsync<{ status: string }>('SELECT status FROM planned_sessions WHERE id = ?', [id]);
  await writePlanned(db, { ...plan, id }, cur?.status === 'done' ? 'done' : 'started', nowIso());
}

/** After any edit to a session's sets (D14): recount sets; duration only changes when the athlete sets it. */
export async function recomputeRun(db: Db, id: string, edits: { note?: string | null; durationMin?: number; date?: string } = {}, at = nowIso()): Promise<void> {
  const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM logged_sets WHERE session_id = ? AND deleted_at IS NULL', [id]);
  const sets: string[] = ['sets_logged = ?', 'updated_at = ?'];
  const args: (string | number | null)[] = [count?.n ?? 0, at];
  if (edits.note !== undefined) { sets.push('note = ?'); args.push(edits.note && edits.note.trim() ? edits.note.trim().slice(0, 1000) : null); }
  if (edits.durationMin !== undefined) { sets.push('duration_min = ?'); args.push(Math.max(1, Math.round(edits.durationMin))); }
  if (edits.date !== undefined) { sets.push('date = ?'); args.push(edits.date); }
  await db.runAsync(`UPDATE session_runs SET ${sets.join(', ')} WHERE id = ?`, [...args, id]);
  if (edits.date !== undefined) await db.runAsync('UPDATE planned_sessions SET date = ?, updated_at = ? WHERE id = ?', [edits.date, at, id]);
}

export async function finishWorkout(db: Db, id: string, completedAt = nowIso()): Promise<Workout | null> {
  const w = await db.getFirstAsync<RunRow>('SELECT * FROM session_runs WHERE id = ?', [id]);
  if (!w) return null;
  const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM logged_sets WHERE session_id = ? AND deleted_at IS NULL', [id]);
  const duration = Math.max(1, Math.round((Date.parse(completedAt) - Date.parse(w.started_at)) / 60000));
  await db.runAsync(
    "UPDATE session_runs SET status = 'finished', finished_at = ?, duration_min = ?, sets_logged = ?, updated_at = ? WHERE id = ?",
    [completedAt, duration, count?.n ?? 0, completedAt, id],
  );
  await db.runAsync("UPDATE planned_sessions SET status = 'done', updated_at = ? WHERE id = ?", [completedAt, w.planned_session_id]);
  return getWorkout(db, id);
}

// ---------- logged sets ----------
interface SetRow { id: string; session_id: string; exercise_id: string; set_index: number; reps: number; load: number | null; rir: number | null; completed_at: string; units?: string | null; set_type?: string | null }
const toSet = (r: SetRow): LoggedSet => ({
  id: r.id, sessionId: r.session_id, exerciseId: r.exercise_id, setIndex: r.set_index, reps: r.reps,
  completedAt: r.completed_at, ...(r.load !== null ? { load: r.load } : {}), ...(r.rir !== null ? { rir: r.rir } : {}),
  ...(r.units === 'kg' || r.units === 'lb' ? { units: r.units } : {}),
  ...(r.set_type === 'warmup' || r.set_type === 'drop' || r.set_type === 'fail' ? { kind: r.set_type } : {}),
});

export async function getLoggedSets(db: Db): Promise<LoggedSet[]> {
  const rows = await db.getAllAsync<SetRow>('SELECT * FROM logged_sets WHERE deleted_at IS NULL ORDER BY completed_at', []);
  return rows.map(toSet);
}

export async function logSet(db: Db, s: LoggedSet): Promise<void> {
  const t = nowIso();
  await db.runAsync(
    `INSERT INTO logged_sets (id, session_id, exercise_id, set_index, reps, load, units, rir, set_type, completed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET reps = excluded.reps, load = excluded.load, units = excluded.units, rir = excluded.rir,
       set_type = excluded.set_type, updated_at = excluded.updated_at`,
    [s.id, s.sessionId, s.exerciseId, s.setIndex, s.reps, s.load ?? null, s.load !== undefined ? s.units ?? null : null, s.rir ?? null, s.kind ?? null, s.completedAt, t, t],
  );
}

export async function restoreSet(db: Db, id: string, at = nowIso()): Promise<void> {
  await db.runAsync('UPDATE logged_sets SET deleted_at = NULL, updated_at = ? WHERE id = ?', [at, id]);
}

export async function deleteSet(db: Db, id: string): Promise<void> {
  const t = nowIso();
  await db.runAsync('UPDATE logged_sets SET deleted_at = ?, updated_at = ? WHERE id = ?', [t, t, id]);
}

// ---------- onboarding ----------
export const ONBOARDING_DRAFT_KEY = 'onboarding_draft';
export const PAYWALL_HOOK_KEY = 'onboarding_paywall';

/** All-or-nothing: profile + schedule + camp saved, draft cleared, one-time paywall queued. */
export async function completeOnboarding(
  db: Db, r: { profile: StoredProfile; sport: SportSession[]; camp?: Camp | null; season?: Season | null; priorLifting?: PriorLiftingDay[] | null },
): Promise<void> {
  await inTx(db, async () => {
    await saveProfile(db, r.profile);
    if (r.priorLifting) await savePriorLifting(db, r.profile.id, r.priorLifting);
    await replaceSportSessions(db, r.sport);
    if (r.camp) await saveCamp(db, r.camp);
    if (r.season) await saveSeason(db, r.season);
    await kvDelete(db, ONBOARDING_DRAFT_KEY);
    // Only ever queued once: a reinstall that restores, or a second onboarding, never re-queues it.
    if ((await kvGet(db, PAYWALL_HOOK_KEY)) === null) await kvSet(db, PAYWALL_HOOK_KEY, 'pending');
  });
}

/** Returns true exactly once after onboarding (and marks it shown). */
export async function takePaywallHook(db: Db): Promise<boolean> {
  if ((await kvGet(db, PAYWALL_HOOK_KEY)) !== 'pending') return false;
  await kvSet(db, PAYWALL_HOOK_KEY, 'shown');
  return true;
}

/** True the first time it's called for `key` on this install, false after. For once-only events and prompts. */
export async function markOnce(db: Db, key: string): Promise<boolean> {
  const k = `once:${key}`;
  if ((await kvGet(db, k)) !== null) return false;
  await kvSet(db, k, nowIso());
  return true;
}

// ---------- nutrition ----------
interface FoodEntryRow {
  id: string; date: string; meal: string; name: string; source: string; source_id: string | null; grams: number; kcal: number;
  protein_g: number; carbs_g: number; fat_g: number; note: string | null; logged_at: string;
  plate_id?: string | null; plate_name?: string | null;
}
const toFoodEntry = (r: FoodEntryRow): FoodEntry => ({
  id: r.id, date: r.date, meal: r.meal as Meal, name: r.name, source: r.source as FoodSource,
  ...(r.source_id ? { sourceId: r.source_id } : {}), grams: r.grams, kcal: r.kcal, proteinG: r.protein_g, carbsG: r.carbs_g, fatG: r.fat_g,
  ...(r.note ? { note: r.note } : {}), loggedAt: r.logged_at,
  ...(r.plate_id ? { plateId: r.plate_id } : {}), ...(r.plate_name ? { plateName: r.plate_name } : {}),
});

/** Written the moment it's logged (insert or edit-in-place by id). */
export async function saveFoodEntry(db: Db, e: FoodEntry, at = nowIso()): Promise<void> {
  await db.runAsync(
    `INSERT INTO food_entries (id, date, meal, name, source, source_id, grams, kcal, protein_g, carbs_g, fat_g, note, logged_at, plate_id, plate_name, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
     ON CONFLICT(id) DO UPDATE SET date = excluded.date, meal = excluded.meal, name = excluded.name, grams = excluded.grams,
       kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, fat_g = excluded.fat_g,
       note = excluded.note, plate_id = excluded.plate_id, plate_name = excluded.plate_name, updated_at = excluded.updated_at, deleted_at = NULL`,
    // Names from USDA / barcode data can be long; the server takes 200 characters.
    [e.id, e.date, e.meal, e.name.slice(0, 200), e.source, e.sourceId ?? null, e.grams, e.kcal, e.proteinG, e.carbsG, e.fatG, e.note ?? null, e.loggedAt,
      e.plateId ?? null, e.plateName ? e.plateName.slice(0, 80) : null, at, at],
  );
}

/** Soft delete (syncs). Undo = restoreFoodEntry. */
export async function deleteFoodEntry(db: Db, id: string, at = nowIso()): Promise<void> {
  await db.runAsync('UPDATE food_entries SET deleted_at = ?, updated_at = ? WHERE id = ?', [at, at, id]);
}
export async function restoreFoodEntry(db: Db, id: string, at = nowIso()): Promise<void> {
  await db.runAsync('UPDATE food_entries SET deleted_at = NULL, updated_at = ? WHERE id = ?', [at, id]);
}

/**
 * Log several foods at once (a plate) and soft-delete the ones it replaces (editing today's plate), in one
 * transaction: a half-saved meal never shows up.
 */
export async function saveFoodEntries(db: Db, entries: readonly FoodEntry[], replaces: readonly string[] = [], at = nowIso()): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const id of replaces) await deleteFoodEntry(db, id, at);
    for (const e of entries) await saveFoodEntry(db, e, at);
  });
}

/** Entries between two dates (inclusive), in the order they were logged. */
export async function getFoodEntries(db: Db, from: string, to: string = from): Promise<FoodEntry[]> {
  const rows = await db.getAllAsync<FoodEntryRow>(
    'SELECT * FROM food_entries WHERE deleted_at IS NULL AND date >= ? AND date <= ? ORDER BY logged_at, id', [from, to],
  );
  return rows.map(toFoodEntry);
}

/** Cached foods (local only) — searched or logged before, newest first. Works offline. */
export async function cacheFoods(db: Db, foods: readonly Food[], at = nowIso()): Promise<void> {
  await inTx(db, async () => {
    for (const f of foods) {
      await db.runAsync(
        'INSERT INTO food_cache (key, food_json, used_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET food_json = excluded.food_json',
        [f.key, JSON.stringify(f), at],
      );
    }
  });
}
export async function touchFood(db: Db, food: Food, at = nowIso()): Promise<void> {
  await db.runAsync(
    'INSERT INTO food_cache (key, food_json, used_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET food_json = excluded.food_json, used_at = excluded.used_at',
    [food.key, JSON.stringify(food), at],
  );
}
export async function recentFoods(db: Db, limit = 20): Promise<Food[]> {
  const rows = await db.getAllAsync<{ food_json: string }>('SELECT food_json FROM food_cache ORDER BY used_at DESC, key LIMIT ?', [limit]);
  return rows.map((r) => JSON.parse(r.food_json) as Food);
}
export async function getCachedFoods(db: Db, keys: readonly string[]): Promise<Food[]> {
  if (keys.length === 0) return [];
  const rows = await db.getAllAsync<{ key: string; food_json: string }>(
    `SELECT key, food_json FROM food_cache WHERE key IN (${keys.map(() => '?').join(', ')})`, [...keys],
  );
  const byKey = new Map(rows.map((r) => [r.key, JSON.parse(r.food_json) as Food]));
  return keys.flatMap((k) => (byKey.has(k) ? [byKey.get(k)!] : []));
}

/** Remembered search results (query → food keys) for offline search. */
export async function saveSearch(db: Db, query: string, keys: readonly string[], at = nowIso()): Promise<void> {
  await db.runAsync(
    'INSERT INTO food_search_cache (query, keys_json, fetched_at) VALUES (?, ?, ?) ON CONFLICT(query) DO UPDATE SET keys_json = excluded.keys_json, fetched_at = excluded.fetched_at',
    [query, JSON.stringify(keys), at],
  );
}
export async function getSearch(db: Db, query: string): Promise<{ keys: string[]; fetchedAt: string } | null> {
  const r = await db.getFirstAsync<{ keys_json: string; fetched_at: string }>('SELECT keys_json, fetched_at FROM food_search_cache WHERE query = ?', [query]);
  return r ? { keys: JSON.parse(r.keys_json) as string[], fetchedAt: r.fetched_at } : null;
}

// ---------- nutrition goal (one row) ----------
interface GoalRow {
  goal: string; sex: string; age_years: number; height_cm: number; activity: string; target_weight_kg: number | null; timeline_weeks: number | null;
  custom_kcal: number | null; custom_protein_g: number | null; custom_carbs_g: number | null; custom_fat_g: number | null;
}
const opt = <K extends string>(k: K, v: number | null): { [P in K]?: number } => (v === null ? {} : { [k]: v } as { [P in K]?: number });

export async function getNutritionGoal(db: Db): Promise<NutritionGoal | null> {
  const r = await db.getFirstAsync<GoalRow>('SELECT * FROM nutrition_goal WHERE deleted_at IS NULL ORDER BY updated_at DESC, id DESC LIMIT 1', []);
  if (!r) return null;
  return {
    goal: r.goal as GoalLabel, sex: r.sex as Sex, ageYears: r.age_years, heightCm: r.height_cm, activity: r.activity as ActivityLevel,
    ...opt('targetWeightKg', r.target_weight_kg), ...opt('timelineWeeks', r.timeline_weeks), ...opt('customKcal', r.custom_kcal),
    ...opt('customProteinG', r.custom_protein_g), ...opt('customCarbsG', r.custom_carbs_g), ...opt('customFatG', r.custom_fat_g),
  };
}
/** One live goal: reuses the existing row's id (random per account, so ids never collide on the server). */
export async function saveNutritionGoal(db: Db, g: NutritionGoal, at = nowIso(), newRowId: () => string = newId): Promise<void> {
  const existing = await db.getFirstAsync<{ id: string }>('SELECT id FROM nutrition_goal ORDER BY updated_at DESC, id DESC LIMIT 1', []);
  await db.runAsync(
    `INSERT INTO nutrition_goal (id, goal, sex, age_years, height_cm, activity, target_weight_kg, timeline_weeks, custom_kcal, custom_protein_g, custom_carbs_g, custom_fat_g, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
     ON CONFLICT(id) DO UPDATE SET goal = excluded.goal, sex = excluded.sex, age_years = excluded.age_years, height_cm = excluded.height_cm,
       activity = excluded.activity, target_weight_kg = excluded.target_weight_kg, timeline_weeks = excluded.timeline_weeks,
       custom_kcal = excluded.custom_kcal, custom_protein_g = excluded.custom_protein_g, custom_carbs_g = excluded.custom_carbs_g,
       custom_fat_g = excluded.custom_fat_g, updated_at = excluded.updated_at, deleted_at = NULL`,
    [existing?.id ?? newRowId(), g.goal, g.sex, g.ageYears, g.heightCm, g.activity, g.targetWeightKg ?? null, g.timelineWeeks ?? null, g.customKcal ?? null,
      g.customProteinG ?? null, g.customCarbsG ?? null, g.customFatG ?? null, at, at],
  );
}
export async function clearNutritionGoal(db: Db, at = nowIso()): Promise<void> {
  await db.runAsync('UPDATE nutrition_goal SET deleted_at = ?, updated_at = ? WHERE deleted_at IS NULL', [at, at]);
}

// ---------- cardio ----------
export interface CardioEntry {
  id: string; date: string; type: CardioType; customName?: string; durationMin: number; intensity: CardioIntensity;
  kcal: number; manual: boolean; loggedAt: string;
  rounds?: number; roundMin?: number; notes?: string; sportSessionId?: string;
  /** Counts toward the nutrition budget. */
  burn: boolean;
}
interface CardioRow {
  id: string; date: string; type: string; custom_name: string | null; duration_min: number; intensity: string; kcal: number; manual: number; logged_at: string;
  rounds: number | null; round_min: number | null; notes: string | null; sport_session_id: string | null; burn: number;
}
export async function saveCardio(db: Db, c: CardioEntry, at = nowIso()): Promise<void> {
  await db.runAsync(
    `INSERT INTO cardio_entries (id, date, type, custom_name, duration_min, intensity, kcal, manual, logged_at, rounds, round_min, notes, sport_session_id, burn, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
     ON CONFLICT(id) DO UPDATE SET date = excluded.date, type = excluded.type, custom_name = excluded.custom_name, duration_min = excluded.duration_min,
       intensity = excluded.intensity, kcal = excluded.kcal, manual = excluded.manual, rounds = excluded.rounds, round_min = excluded.round_min,
       notes = excluded.notes, sport_session_id = excluded.sport_session_id, burn = excluded.burn, updated_at = excluded.updated_at, deleted_at = NULL`,
    [c.id, c.date, c.type, c.customName ?? null, c.durationMin, c.intensity, c.kcal, c.manual ? 1 : 0, c.loggedAt, c.rounds ?? null, c.roundMin ?? null,
      c.notes ?? null, c.sportSessionId ?? null, c.burn ? 1 : 0, at, at],
  );
}
export async function deleteCardio(db: Db, id: string, at = nowIso()): Promise<void> {
  await db.runAsync('UPDATE cardio_entries SET deleted_at = ?, updated_at = ? WHERE id = ?', [at, at, id]);
}
export async function getCardio(db: Db, from: string, to: string = from): Promise<CardioEntry[]> {
  const rows = await db.getAllAsync<CardioRow>('SELECT * FROM cardio_entries WHERE deleted_at IS NULL AND date >= ? AND date <= ? ORDER BY logged_at, id', [from, to]);
  return rows.map((x) => ({
    id: x.id, date: x.date, type: x.type as CardioType, ...(x.custom_name ? { customName: x.custom_name } : {}), durationMin: x.duration_min,
    intensity: x.intensity as CardioIntensity, kcal: x.kcal, manual: x.manual === 1, loggedAt: x.logged_at, burn: x.burn !== 0,
    ...(x.rounds !== null ? { rounds: x.rounds } : {}), ...(x.round_min !== null ? { roundMin: x.round_min } : {}),
    ...(x.notes ? { notes: x.notes } : {}), ...(x.sport_session_id ? { sportSessionId: x.sport_session_id } : {}),
  }));
}

// ---------- day choices (D17) ----------
/** Newest live choice per date. */
export async function getDayChoices(db: Db): Promise<DayChoice[]> {
  const rows = await db.getAllAsync<{ date: string; minutes: number | null; kind: string | null }>(
    'SELECT date, minutes, kind FROM day_choices WHERE deleted_at IS NULL ORDER BY date, updated_at DESC, id DESC', [],
  );
  const seen = new Set<string>();
  return rows.flatMap((x) => {
    if (seen.has(x.date)) return [];
    seen.add(x.date);
    // kind is "upper" or, for a push/pull swap, "upper:pull" (variant in the same column — no schema change).
    const [kind, variant] = (x.kind ?? '').split(':');
    return [{
      date: x.date, ...(x.minutes !== null ? { minutes: x.minutes } : {}),
      ...(kind ? { kind: kind as SessionKind } : {}), ...(kind && variant ? { variant: variant as Variant } : {}),
    }];
  });
}
/** Set (merge) the choice for a date; passing null for a field clears it. Empty choice = cleared row. */
export async function setDayChoice(
  db: Db, date: string, patch: { minutes?: number | null; kind?: SessionKind | null; variant?: Variant | null }, at = nowIso(), newRowId: () => string = newId,
): Promise<void> {
  const cur = await db.getFirstAsync<{ id: string; minutes: number | null; kind: string | null }>(
    'SELECT id, minutes, kind FROM day_choices WHERE date = ? AND deleted_at IS NULL ORDER BY updated_at DESC, id DESC LIMIT 1', [date],
  );
  const minutes = patch.minutes === undefined ? cur?.minutes ?? null : patch.minutes;
  // A new kind replaces the stored "kind[:variant]" whole; no variant given with it means none.
  const kind = patch.kind === undefined ? cur?.kind ?? null : patch.kind === null ? null : patch.variant ? `${patch.kind}:${patch.variant}` : patch.kind;
  if (minutes === null && kind === null) {
    if (cur) await db.runAsync('UPDATE day_choices SET deleted_at = ?, updated_at = ? WHERE id = ?', [at, at, cur.id]);
    return;
  }
  if (cur) await db.runAsync('UPDATE day_choices SET minutes = ?, kind = ?, updated_at = ? WHERE id = ?', [minutes, kind, at, cur.id]);
  else await db.runAsync('INSERT INTO day_choices (id, date, minutes, kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [newRowId(), date, minutes, kind, at, at]);
}

// ---------- saved workouts (My workouts) ----------
const ROLES = ['main', 'secondary', 'accessory', 'power', 'speed', 'endurance', 'mobility'] as const;
const isKnown = (id: string) => { try { getExercise(id); return true; } catch { return false; } };
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** Tolerant read of a stored exercise list: drops malformed rows and unknown exercise ids, keeps only the prescription fields. */
export function parseSavedExercises(raw: string | null): PlannedExercise[] {
  let v: unknown;
  try { v = JSON.parse(raw ?? ''); } catch { return []; }
  if (!Array.isArray(v)) return [];
  return v.flatMap((x): PlannedExercise[] => {
    if (!x || typeof x !== 'object') return [];
    const r = x as Record<string, unknown>;
    if (typeof r.exerciseId !== 'string' || !isKnown(r.exerciseId)) return [];
    if (!isInt(r.sets, 1, 20) || typeof r.reps !== 'string' || r.reps.trim() === '' || !isInt(r.targetRir, 0, 5) || !isInt(r.restSec, 0, 900)) return [];
    const role = (ROLES as readonly unknown[]).includes(r.role) ? { role: r.role as PlannedExercise['role'] } : {};
    return [{ exerciseId: r.exerciseId, sets: r.sets, reps: r.reps, targetRir: r.targetRir, restSec: r.restSec, ...role }];
  });
}

/** Live saved workouts, oldest first. A workout with no usable exercises left is hidden. */
export async function getSavedWorkouts(db: Db): Promise<SavedWorkout[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; exercises: string; plan_use: number; split_day: string | null }>(
    'SELECT id, name, exercises, plan_use, split_day FROM saved_workouts WHERE deleted_at IS NULL ORDER BY created_at, id', [],
  );
  return rows.flatMap((r) => {
    const exercises = parseSavedExercises(r.exercises);
    // An unknown day (a newer app's) reads as unassigned rather than breaking the plan.
    const day = isSplitDay(r.split_day) ? { day: r.split_day } : {};
    return exercises.length > 0 ? [{ id: r.id, name: r.name, exercises, planUse: r.plan_use !== 0, ...day }] : [];
  });
}

/** Insert or update by id (undeletes a soft-deleted one). */
export async function saveSavedWorkout(db: Db, w: SavedWorkout, at = nowIso()): Promise<void> {
  const exercises = w.exercises.map((e) => ({
    exerciseId: e.exerciseId, sets: e.sets, reps: e.reps, targetRir: e.targetRir, restSec: e.restSec, ...(e.role ? { role: e.role } : {}),
  }));
  await db.runAsync(
    `INSERT INTO saved_workouts (id, name, exercises, plan_use, split_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, exercises = excluded.exercises, plan_use = excluded.plan_use,
       split_day = excluded.split_day, updated_at = excluded.updated_at, deleted_at = NULL`,
    [w.id, w.name.trim().slice(0, 60) || 'Workout', JSON.stringify(exercises), w.planUse ? 1 : 0, w.day && isSplitDay(w.day) ? w.day : null, at, at],
  );
}

/** Soft delete (syncs). */
export async function deleteSavedWorkout(db: Db, id: string, at = nowIso()): Promise<void> {
  await db.runAsync('UPDATE saved_workouts SET deleted_at = ?, updated_at = ? WHERE id = ?', [at, at, id]);
}
