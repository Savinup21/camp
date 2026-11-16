// Shared fixture: a realistic TestFlight-era database (MVP rows at user_version 3, incl. logs and soft deletes).
import type { Db } from '../../src/db/driver';
import { migrate } from '../../src/db/schema';
import { memoryDb } from './sqljs';

export const T = '2026-11-01T10:00:00.000Z';
export const T2 = '2026-11-02T10:00:00.000Z';

/** A realistic TestFlight-era database at user_version 3. */
export async function mvpDb(): Promise<Db> {
  const db = await memoryDb();
  expect(await migrate(db, 3)).toBe(3);
  const run = (sql: string, p: (string | number | null)[] = []) => db.runAsync(sql, p);
  await run(`INSERT INTO profile (id, sport, experience, age_band, bodyweight_kg, units, equipment, lifting_days, session_minutes, plan_start_date, goal, split, created_at, updated_at)
    VALUES ('p1', 'boxing', 'intermediate', '18_plus', 72.5, 'kg', '["dumbbells","bodyweight"]', 3, 45, '2026-10-12', 'fight', 'auto', ?, ?)`, [T, T2]);
  for (const [id, wd, i] of [['s1', 1, 'hard'], ['s2', 3, 'unknown'], ['s3', 5, 'technical']] as const) {
    await run('INSERT INTO sport_sessions (id, weekday, intensity, time_of_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [id, wd, i, 'pm', T, T]);
  }
  await run("INSERT INTO sport_sessions (id, weekday, intensity, time_of_day, created_at, updated_at, deleted_at) VALUES ('s0', 0, 'hard', 'am', ?, ?, ?)", [T, T2, T2]);
  await run(`INSERT INTO sport_overrides (id, week_start, sessions_json, created_at, updated_at, deleted_at) VALUES ('o-old', '2026-11-02', '[]', ?, ?, ?)`, [T, T2, T2]);
  await run(`INSERT INTO sport_overrides (id, week_start, sessions_json, created_at, updated_at) VALUES ('o-live', '2026-11-02', ?, ?, ?)`,
    [JSON.stringify([{ id: 's1', weekday: 2, intensity: 'hard', timeOfDay: 'pm' }, { id: 'sx', weekday: 6, intensity: 'unknown', timeOfDay: 'am' }]), T2, T2]);
  await run("INSERT INTO camps (id, event_date, event_type, active, reflection, created_at, updated_at) VALUES ('c-old', '2026-09-01', 'fight', 0, 'Won by decision. Gas tank held.', ?, ?)", [T, T2]);
  await run("INSERT INTO camps (id, event_date, event_type, active, reflection, created_at, updated_at) VALUES ('c-now', '2027-01-10', 'tournament', 1, NULL, ?, ?)", [T, T]);
  await run("INSERT INTO check_ins (id, date, hard_sport, soreness, energy, pain_region, pain_severity, training, training_intensity, created_at, updated_at) VALUES ('ci1', '2026-11-03', 1, 5, 1, 'knee', 'mild', 'after', 'hard', ?, ?)", [T, T]);
  const legacyPlan = (id: string) => JSON.stringify({
    id, date: '2026-11-03', kind: 'strength', upperBias: true, phase: 'general', why: 'Upper-body strength on Tuesday — legs stay fresh for sparring.',
    notes: ['Lift after skill work, or at least 6 hours apart.'], warmup: { minutes: 5, items: ['2 min skipping'] }, minutes: 45,
    exercises: [
      { exerciseId: 'db_bench', sets: 4, reps: '4-6', targetRir: 2, restSec: 150, suggestedLoad: 27.5 },
      { exerciseId: 'push_up', sets: 3, reps: '8-12', targetRir: 3, restSec: 90, notes: 'Swapped in for Chin-up.' },
    ],
  });
  await run(`INSERT INTO workout_sessions (id, date, kind, phase, plan_json, started_at, completed_at, duration_min, sets_logged, created_at, updated_at)
    VALUES ('2026-11-03-strength', '2026-11-03', 'strength', 'general', ?, ?, ?, 47, 3, ?, ?)`, [legacyPlan('2026-11-03-strength'), T, T2, T, T2]);
  await run(`INSERT INTO workout_sessions (id, date, kind, phase, plan_json, started_at, sets_logged, created_at, updated_at)
    VALUES ('2026-11-05-power', '2026-11-05', 'power', 'general', ?, ?, 1, ?, ?)`, [JSON.stringify({ ...JSON.parse(legacyPlan('2026-11-05-power')), kind: 'power', upperBias: undefined }), T, T, T]);
  await run(`INSERT INTO workout_sessions (id, date, kind, phase, plan_json, started_at, sets_logged, created_at, updated_at, deleted_at)
    VALUES ('2026-10-01-strength', '2026-10-01', 'strength', 'general', ?, ?, 0, ?, ?, ?)`, [legacyPlan('2026-10-01-strength'), T, T, T2, T2]);
  for (const [id, sid, i, del] of [['l1', '2026-11-03-strength', 0, null], ['l2', '2026-11-03-strength', 1, null], ['l3', '2026-11-03-strength', 2, T2], ['l4', '2026-11-05-power', 0, null]] as const) {
    await run('INSERT INTO logged_sets (id, session_id, exercise_id, set_index, reps, load, rir, completed_at, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, 5, 27.5, 2, ?, ?, ?, ?)',
      [id, sid, 'db_bench', i, T, T, T, del]);
  }
  await run("INSERT INTO kv (key, value, updated_at) VALUES ('force_original_dates', '[\"2026-11-03\"]', ?)", [T]);
  await run("INSERT INTO kv (key, value, updated_at) VALUES ('anon_id', 'install-123', ?)", [T]);
  await run("INSERT INTO kv (key, value, updated_at) VALUES ('sync_push:profile', '{\"t\":\"x\",\"id\":\"p1\"}', ?)", [T]);
  await run("INSERT INTO kv (key, value, updated_at) VALUES ('sync_pull:workout_sessions', '2026-11-01T00:00:00Z', ?)", [T]);
  await run("INSERT INTO kv (key, value, updated_at) VALUES ('sync_last_ok', ?, ?)", [T2, T2]);
  await run("INSERT INTO events_queue (id, name, props_json, created_at) VALUES ('e1', 'session_started', '{}', ?)", [T]);
  return db;
}

