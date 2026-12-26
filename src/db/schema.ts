// SQLite schema + migrations. Every synced table has id / created_at / updated_at / deleted_at.
import type { Db } from './driver';
import { migrateV4 } from './migrations/v4';

/** A migration is SQL, or code (for data transforms that need the engine's normalizers). Each runs in one transaction. */
export type Migration = string | ((db: Db) => Promise<void>);

const SYNC_COLS = `
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT`;

/** Append-only. Never edit a shipped migration — add a new one. */
export const MIGRATIONS: readonly Migration[] = [
  `
  CREATE TABLE kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL);

  CREATE TABLE profile (
    id TEXT PRIMARY KEY NOT NULL,
    sport TEXT NOT NULL,
    experience TEXT NOT NULL,
    age_band TEXT NOT NULL,
    bodyweight_kg REAL,
    units TEXT NOT NULL,
    equipment TEXT NOT NULL,
    lifting_days INTEGER NOT NULL,
    session_minutes INTEGER NOT NULL,
    plan_start_date TEXT NOT NULL,${SYNC_COLS}
  );

  CREATE TABLE sport_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    weekday INTEGER NOT NULL,
    intensity TEXT NOT NULL,
    time_of_day TEXT NOT NULL,${SYNC_COLS}
  );

  -- "Sparring moved this week": full replacement schedule for one week.
  CREATE TABLE sport_overrides (
    id TEXT PRIMARY KEY NOT NULL,
    week_start TEXT NOT NULL,
    sessions_json TEXT NOT NULL,${SYNC_COLS}
  );
  CREATE UNIQUE INDEX sport_overrides_week ON sport_overrides(week_start) WHERE deleted_at IS NULL;

  CREATE TABLE camps (
    id TEXT PRIMARY KEY NOT NULL,
    event_date TEXT NOT NULL,
    event_type TEXT NOT NULL,
    active INTEGER NOT NULL,
    reflection TEXT,${SYNC_COLS}
  );

  CREATE TABLE check_ins (
    id TEXT PRIMARY KEY NOT NULL,
    date TEXT NOT NULL,
    hard_sport INTEGER NOT NULL,
    soreness INTEGER NOT NULL,
    energy INTEGER NOT NULL,
    pain_region TEXT,
    pain_severity TEXT,${SYNC_COLS}
  );
  CREATE INDEX check_ins_date ON check_ins(date);

  -- One row per started session. plan_json snapshots the plan (incl. swaps) at start.
  CREATE TABLE workout_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    date TEXT NOT NULL,
    kind TEXT NOT NULL,
    phase TEXT NOT NULL,
    plan_json TEXT NOT NULL,
    started_at TEXT NOT NULL,
    completed_at TEXT,
    duration_min INTEGER,
    sets_logged INTEGER NOT NULL DEFAULT 0,${SYNC_COLS}
  );
  CREATE INDEX workout_sessions_date ON workout_sessions(date);

  CREATE TABLE logged_sets (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    set_index INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    load REAL,
    rir INTEGER,
    completed_at TEXT NOT NULL,${SYNC_COLS}
  );
  CREATE INDEX logged_sets_session ON logged_sets(session_id);
  CREATE INDEX logged_sets_exercise ON logged_sets(exercise_id);
  `,
  // v2 — analytics queue (flushed to Supabase when online; not a synced table).
  `
  CREATE TABLE events_queue (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    props_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  // v3 — lifting goal + split; check-in knows when fight training happens relative to the lift.
  `
  ALTER TABLE profile ADD COLUMN goal TEXT NOT NULL DEFAULT 'fight';
  ALTER TABLE profile ADD COLUMN split TEXT NOT NULL DEFAULT 'full';
  ALTER TABLE check_ins ADD COLUMN training TEXT;
  ALTER TABLE check_ins ADD COLUMN training_intensity TEXT;
  `,
  // v4 — v1.0 schema (§5.1). Lossless: copies, verifies counts, then drops. See src/db/migrations/v4.ts.
  migrateV4,
  // v5 — "finish early" marks untouched exercises skipped (§3.3). v4 now creates the column itself (v4 reuses
  // writePlanned, which writes it); this step only patches databases that ran an earlier build of v4.
  async (db) => {
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(planned_exercises)', []);
    if (!cols.some((c) => c.name === 'skipped')) await db.execAsync('ALTER TABLE planned_exercises ADD COLUMN skipped INTEGER NOT NULL DEFAULT 0;');
  },
  // v6 — Nutrition (D9). food_entries syncs (full nutrient snapshot per entry); food_cache is local only
  // (searched foods, so re-logging works offline).
  `
  CREATE TABLE food_entries (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, date TEXT NOT NULL, meal TEXT NOT NULL, name TEXT NOT NULL,
    source TEXT NOT NULL, source_id TEXT, grams REAL NOT NULL, kcal REAL NOT NULL, protein_g REAL NOT NULL,
    carbs_g REAL NOT NULL, fat_g REAL NOT NULL, note TEXT, logged_at TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE INDEX food_entries_date ON food_entries(date);
  CREATE TABLE food_cache (
    key TEXT PRIMARY KEY NOT NULL, food_json TEXT NOT NULL, used_at TEXT NOT NULL
  );
  CREATE TABLE food_search_cache (
    query TEXT PRIMARY KEY NOT NULL, keys_json TEXT NOT NULL, fetched_at TEXT NOT NULL
  );
  `,
  // v7 — nutrition goal (one row) + cardio log (D12, ported from FormX). Both sync.
  `
  CREATE TABLE nutrition_goal (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, goal TEXT NOT NULL, sex TEXT NOT NULL, age_years INTEGER NOT NULL,
    height_cm REAL NOT NULL, activity TEXT NOT NULL, target_weight_kg REAL, timeline_weeks INTEGER,
    custom_kcal REAL, custom_protein_g REAL, custom_carbs_g REAL, custom_fat_g REAL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE TABLE cardio_entries (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, date TEXT NOT NULL, type TEXT NOT NULL, custom_name TEXT,
    duration_min REAL NOT NULL, intensity TEXT NOT NULL, kcal REAL NOT NULL, manual INTEGER NOT NULL DEFAULT 0,
    logged_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE INDEX cardio_entries_date ON cardio_entries(date);
  `,
  // v8 — Log overhaul (D14): off-plan sessions, extra sessions, session notes, richer fight-training logs.
  async (db) => {
    const has = async (t: string, c: string) => (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`, [])).some((x) => x.name === c);
    const add = async (t: string, c: string, ddl: string) => { if (!(await has(t, c))) await db.execAsync(`ALTER TABLE ${t} ADD COLUMN ${ddl};`); };
    await add('planned_sessions', 'origin', "origin TEXT NOT NULL DEFAULT 'plan'");
    await add('session_runs', 'extra', 'extra INTEGER NOT NULL DEFAULT 0');
    await add('session_runs', 'note', 'note TEXT');
    await add('cardio_entries', 'rounds', 'rounds INTEGER');
    await add('cardio_entries', 'round_min', 'round_min REAL');
    await add('cardio_entries', 'notes', 'notes TEXT');
    await add('cardio_entries', 'sport_session_id', 'sport_session_id TEXT');
    await add('cardio_entries', 'burn', 'burn INTEGER NOT NULL DEFAULT 1');
  },
  // v9 — per-day choices (D17): "short on time" and "swap today's session". One live row per date. Syncs.
  `
  CREATE TABLE day_choices (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, date TEXT NOT NULL, minutes INTEGER, kind TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE INDEX day_choices_date ON day_choices(date);
  `,
  // v10 — prior_lifting_days (shadow timeline): JSON [{ day: 0-6, heavyLegs: boolean }] or NULL (skipped / pre-v10).
  // DIAGNOSTIC ONLY — read by the onboarding reveal and the Week shadow comparison. NEVER read by generatePlan;
  // it is kept off StoredProfile on purpose (guarded by __tests__/state/plannerIsolation.test.ts).
  async (db) => {
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(profile)', []);
    if (!cols.some((c) => c.name === 'prior_lifting_days')) await db.execAsync('ALTER TABLE profile ADD COLUMN prior_lifting_days TEXT;');
  },
  // v11 — planned_exercises.role (fatigue groups): only main/secondary strength work casts a heavy shadow.
  // v4 now creates the column itself (it reuses writePlanned, which writes it); this patches databases past v4.
  // NULL on older rows = treated as heavy-capable (conservative).
  async (db) => {
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(planned_exercises)', []);
    if (!cols.some((c) => c.name === 'role')) await db.execAsync('ALTER TABLE planned_exercises ADD COLUMN role TEXT;');
  },
  // v12 — profile.layout (fixed weekly layout): JSON { "0": { kind, variant? } | "rest", ... } or NULL (Camp picks every day).
  async (db) => {
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(profile)', []);
    if (!cols.some((c) => c.name === 'layout')) await db.execAsync('ALTER TABLE profile ADD COLUMN layout TEXT;');
  },
  // v13 — logged_sets.units: the unit a load was logged in. Existing sets were logged in the profile's unit.
  async (db) => {
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(logged_sets)', []);
    if (!cols.some((c) => c.name === 'units')) await db.execAsync('ALTER TABLE logged_sets ADD COLUMN units TEXT;');
    const p = await db.getFirstAsync<{ units: string }>('SELECT units FROM profile WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 1', []);
    if (p) await db.runAsync('UPDATE logged_sets SET units = ? WHERE units IS NULL AND load IS NOT NULL', [p.units]);
  },
  // v14 — training preferences: profile.intensity ('normal' | 'hard' | NULL), favourites / never (JSON exercise id arrays or NULL).
  async (db) => {
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(profile)', []);
    for (const c of ['intensity', 'favourites', 'never']) {
      if (!cols.some((x) => x.name === c)) await db.execAsync(`ALTER TABLE profile ADD COLUMN ${c} TEXT;`);
    }
  },
  // v15 — saved workouts (My workouts): exercises is a JSON PlannedExercise[]; plan_use 1 = the planner may use it. Syncs.
  `
  CREATE TABLE IF NOT EXISTS saved_workouts (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, name TEXT NOT NULL, exercises TEXT NOT NULL, plan_use INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  `,
  // v16 — seasons (all-sports Part 4): season sports plan around these, mirroring camps. Syncs.
  `
  CREATE TABLE IF NOT EXISTS seasons (
    id TEXT PRIMARY KEY NOT NULL, user_id TEXT, start_date TEXT NOT NULL, end_date TEXT NOT NULL, active INTEGER NOT NULL,
    ended_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  `,
  // v17 — plates (Fuel, from FormX): foods logged together as one meal share plate_id and carry the meal's name.
  // NULL on single foods and on every entry logged before v17. Syncs.
  async (db) => {
    const has = async (c: string) => (await db.getAllAsync<{ name: string }>('PRAGMA table_info(food_entries)', [])).some((x) => x.name === c);
    if (!(await has('plate_id'))) await db.execAsync('ALTER TABLE food_entries ADD COLUMN plate_id TEXT;');
    if (!(await has('plate_name'))) await db.execAsync('ALTER TABLE food_entries ADD COLUMN plate_name TEXT;');
  },
  // v18 — logged_sets.set_type (session screen, from FormX): 'warmup' | 'drop' | 'fail'; NULL = a working set.
  // profile.plan_style: 'own' = the athlete builds the sessions; NULL = Camp does. Both sync.
  async (db) => {
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(logged_sets)', []);
    if (!cols.some((c) => c.name === 'set_type')) await db.execAsync('ALTER TABLE logged_sets ADD COLUMN set_type TEXT;');
    const pcols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(profile)', []);
    if (!pcols.some((c) => c.name === 'plan_style')) await db.execAsync('ALTER TABLE profile ADD COLUMN plan_style TEXT;');
  },
  // v19 — saved_workouts.split_day (Workouts tab): the split day a workout is assigned to ('ppl_push', …); NULL = none.
  async (db) => {
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(saved_workouts)', []);
    if (!cols.some((c) => c.name === 'split_day')) await db.execAsync('ALTER TABLE saved_workouts ADD COLUMN split_day TEXT;');
  },
];

/** The migration that added profile.prior_lifting_days (1-based user_version). */
export const PRIOR_LIFTING_VERSION = 10;
/** The migration that added planned_exercises.role. */
export const PLANNED_ROLE_VERSION = 11;
/** The migration that added profile.layout. */
export const LAYOUT_VERSION = 12;
/** The migration that added logged_sets.units. */
export const LOAD_UNITS_VERSION = 13;
/** The migration that added profile.intensity / favourites / never. */
export const EXERCISE_PREFS_VERSION = 14;
/** The migration that added saved_workouts. */
export const SAVED_WORKOUTS_VERSION = 15;
/** The migration that added seasons. */
export const SEASONS_VERSION = 16;
/** The migration that added food_entries.plate_id / plate_name. */
export const PLATES_VERSION = 17;
/** The migration that added logged_sets.set_type. */
export const SET_TYPES_VERSION = 18;
/** The migration that added saved_workouts.split_day. */
export const SPLIT_DAY_VERSION = 19;

/** Every table holding the athlete's data — used by "delete account and data". */
export const ALL_TABLES = [
  'kv', 'profile', 'sport_sessions', 'week_overrides', 'camps', 'camp_notes', 'check_ins',
  'planned_sessions', 'planned_exercises', 'session_runs', 'logged_sets', 'events_queue', 'sync_state',
  'food_entries', 'food_cache', 'food_search_cache', 'nutrition_goal', 'cardio_entries', 'day_choices',
  'saved_workouts', 'seasons',
] as const;

/** Run pending migrations (optionally only up to version `upTo` — used by migration tests). */
export async function migrate(db: Db, upTo: number = MIGRATIONS.length): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const current = row?.user_version ?? 0;
  for (let v = current; v < Math.min(upTo, MIGRATIONS.length); v++) {
    const step = MIGRATIONS[v];
    await db.withTransactionAsync(async () => {
      if (typeof step === 'string') await db.execAsync(step);
      else await step(db);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
  return Math.min(upTo, MIGRATIONS.length);
}
