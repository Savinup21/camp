// Sync: upsert-by-id, newest edit wins on updated_at (ties → keep what's there). Pure over Db + Remote → testable.
// Push: local rows changed since the last push. Pull: remote rows the SERVER saw change since the last pull
// (server_updated_at, so device clocks never hide a change). Cursors + status live in sync_state.
// camp_notes is deliberately absent: "How did it go?" never leaves the phone.
import { nowIso, type Db, type SqlValue } from '../db/driver';

export type Row = Record<string, SqlValue>;

export interface TableSpec {
  name: string;
  /** Columns that leave the device. user_id is assigned by the server (auth.uid()). */
  columns: readonly string[];
}

const SYNC = ['id', 'created_at', 'updated_at', 'deleted_at'] as const;

export const SYNC_TABLES: readonly TableSpec[] = [
  { name: 'profile', columns: [...SYNC, 'sport', 'experience', 'age_band', 'bodyweight_kg', 'units', 'equipment', 'lifting_days', 'session_minutes', 'plan_start_date', 'goal', 'split', 'prior_lifting_days', 'layout', 'intensity', 'favourites', 'never', 'plan_style'] },
  { name: 'sport_sessions', columns: [...SYNC, 'weekday', 'intensity', 'time_of_day'] },
  { name: 'week_overrides', columns: [...SYNC, 'week_start', 'op', 'sport_session_id', 'weekday', 'intensity', 'time_of_day', 'sessions_json'] },
  { name: 'camps', columns: [...SYNC, 'event_date', 'event_type', 'active', 'ended_at'] },
  { name: 'seasons', columns: [...SYNC, 'start_date', 'end_date', 'active', 'ended_at'] },
  { name: 'check_ins', columns: [...SYNC, 'date', 'hard_sport', 'hard_soon', 'soreness', 'energy', 'pain_region', 'pain_severity', 'training', 'training_intensity', 'override_red'] },
  { name: 'planned_sessions', columns: [...SYNC, 'date', 'kind', 'variant', 'phase', 'status', 'reasons_json', 'adjusted_by_json', 'warmup_json', 'minutes', 'deload', 'origin'] },
  { name: 'planned_exercises', columns: [...SYNC, 'planned_session_id', 'position', 'exercise_id', 'sets', 'reps', 'target_rir', 'suggested_load', 'rest_sec', 'note_json', 'skipped', 'role'] },
  { name: 'session_runs', columns: [...SYNC, 'planned_session_id', 'date', 'kind', 'phase', 'status', 'override_red', 'started_at', 'finished_at', 'duration_min', 'sets_logged', 'extra', 'note'] },
  { name: 'logged_sets', columns: [...SYNC, 'session_id', 'exercise_id', 'set_index', 'reps', 'load', 'units', 'rir', 'set_type', 'completed_at'] },
  { name: 'nutrition_goal', columns: [...SYNC, 'goal', 'sex', 'age_years', 'height_cm', 'activity', 'target_weight_kg', 'timeline_weeks', 'custom_kcal', 'custom_protein_g', 'custom_carbs_g', 'custom_fat_g'] },
  { name: 'cardio_entries', columns: [...SYNC, 'date', 'type', 'custom_name', 'duration_min', 'intensity', 'kcal', 'manual', 'logged_at', 'rounds', 'round_min', 'notes', 'sport_session_id', 'burn'] },
  { name: 'day_choices', columns: [...SYNC, 'date', 'minutes', 'kind'] },
  { name: 'saved_workouts', columns: [...SYNC, 'name', 'exercises', 'plan_use', 'split_day'] },
  { name: 'food_entries', columns: [...SYNC, 'date', 'meal', 'name', 'source', 'source_id', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'note', 'logged_at', 'plate_id', 'plate_name'] },
];

/** Tables that must never be synced. Checked by tests. */
export const LOCAL_ONLY_TABLES = ['camp_notes', 'kv', 'events_queue', 'sync_state', 'food_cache', 'food_search_cache'] as const;

export interface Remote {
  /** Insert or update by id. The server keeps whichever version has the newer updated_at. */
  upsert(table: string, rows: Row[]): Promise<void>;
  /** Rows (including tombstones) the server changed after `cursor`, each with `server_updated_at`. */
  pullSince(table: string, cursor: string | null): Promise<Row[]>;
}

export interface SyncResult { pushed: number; pulled: number }

const EPOCH = '1970-01-01T00:00:00.000Z';
const BATCH = 200;
const ALL = '*';

async function cursor(db: Db, table: string): Promise<{ push: string | null; pull: string | null }> {
  const r = await db.getFirstAsync<{ push_cursor: string | null; pull_cursor: string | null }>(
    'SELECT push_cursor, pull_cursor FROM sync_state WHERE table_name = ?', [table],
  );
  return { push: r?.push_cursor ?? null, pull: r?.pull_cursor ?? null };
}

async function setCursor(db: Db, table: string, field: 'push_cursor' | 'pull_cursor', value: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO sync_state (table_name, ${field}) VALUES (?, ?) ON CONFLICT(table_name) DO UPDATE SET ${field} = excluded.${field}`,
    [table, value],
  );
}

/** Push cursor is (updated_at, id): rows written in one transaction share a timestamp, so time alone isn't exact. */
async function push(db: Db, remote: Remote, spec: TableSpec): Promise<number> {
  const raw = (await cursor(db, spec.name)).push;
  const cur = raw ? (JSON.parse(raw) as { t: string; id: string }) : { t: EPOCH, id: '' };
  const rows = await db.getAllAsync<Row>(
    `SELECT ${spec.columns.join(', ')} FROM ${spec.name}
     WHERE updated_at > ? OR (updated_at = ? AND id > ?) ORDER BY updated_at, id`, [cur.t, cur.t, cur.id],
  );
  for (let i = 0; i < rows.length; i += BATCH) await remote.upsert(spec.name, rows.slice(i, i + BATCH));
  const last = rows[rows.length - 1];
  if (last) await setCursor(db, spec.name, 'push_cursor', JSON.stringify({ t: String(last.updated_at), id: String(last.id) }));
  return rows.length;
}

/** Local LWW upsert: only overwrite when the incoming row is newer. */
export function upsertSql(spec: TableSpec): string {
  const cols = spec.columns;
  const updates = cols.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ');
  return `INSERT INTO ${spec.name} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
    ON CONFLICT(id) DO UPDATE SET ${updates} WHERE excluded.updated_at > ${spec.name}.updated_at`;
}

async function pull(db: Db, remote: Remote, spec: TableSpec): Promise<number> {
  const from = (await cursor(db, spec.name)).pull;
  const rows = await remote.pullSince(spec.name, from);
  if (rows.length === 0) return 0;
  const sql = upsertSql(spec);
  let latest = from;
  await db.withTransactionAsync(async () => {
    for (const r of rows) {
      await db.runAsync(sql, spec.columns.map((c) => (r[c] === undefined ? null : r[c])));
      const s = String(r.server_updated_at);
      if (!latest || Date.parse(s) > Date.parse(latest)) latest = s;
    }
  });
  if (latest) await setCursor(db, spec.name, 'pull_cursor', latest);
  return rows.length;
}

/** Push then pull every synced table. Records success/failure in sync_state; rethrows on failure. */
export async function syncAll(db: Db, remote: Remote, now: () => string = nowIso): Promise<SyncResult> {
  let pushed = 0;
  let pulled = 0;
  try {
    for (const spec of SYNC_TABLES) pushed += await push(db, remote, spec);
    for (const spec of SYNC_TABLES) pulled += await pull(db, remote, spec);
  } catch (e) {
    await recordSync(db, { error: e instanceof Error ? e.message : String(e), at: now() });
    throw e;
  }
  await recordSync(db, { at: now() });
  return { pushed, pulled };
}

export interface SyncStatus { lastOkAt: string | null; lastError: string | null; attempts: number; backoffUntil: string | null }

async function recordSync(db: Db, r: { at: string; error?: string }): Promise<void> {
  if (r.error === undefined) {
    await db.runAsync(
      `INSERT INTO sync_state (table_name, last_ok_at, last_error, attempts, backoff_until) VALUES (?, ?, NULL, 0, NULL)
       ON CONFLICT(table_name) DO UPDATE SET last_ok_at = excluded.last_ok_at, last_error = NULL, attempts = 0, backoff_until = NULL`,
      [ALL, r.at],
    );
    return;
  }
  const prev = await getSyncStatus(db);
  const attempts = prev.attempts + 1;
  const backoff = new Date(Date.parse(r.at) + Math.min(30 * 60_000, 15_000 * 2 ** (attempts - 1))).toISOString();
  await db.runAsync(
    `INSERT INTO sync_state (table_name, last_error, attempts, backoff_until) VALUES (?, ?, ?, ?)
     ON CONFLICT(table_name) DO UPDATE SET last_error = excluded.last_error, attempts = excluded.attempts, backoff_until = excluded.backoff_until`,
    [ALL, r.error, attempts, backoff],
  );
}

/** Overall status for Settings ("Last backed up …", plain-language errors, backoff). */
export async function getSyncStatus(db: Db): Promise<SyncStatus> {
  const r = await db.getFirstAsync<{ last_ok_at: string | null; last_error: string | null; attempts: number; backoff_until: string | null }>(
    'SELECT last_ok_at, last_error, attempts, backoff_until FROM sync_state WHERE table_name = ?', [ALL],
  );
  return { lastOkAt: r?.last_ok_at ?? null, lastError: r?.last_error ?? null, attempts: r?.attempts ?? 0, backoffUntil: r?.backoff_until ?? null };
}

/** Forget sync cursors (after sign-out / account switch) so the next sign-in does a full sync. */
export async function resetSyncCursors(db: Db): Promise<void> {
  await db.runAsync('DELETE FROM sync_state', []);
}
