// Session screen (FormX layout): prefill, PREV column, parsing, set types, reorder, live bar. Plus warm-ups
// staying out of progression, bests and PRs, and set_type storage (v18) + sync.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import type { LoggedSet, PlannedExercise, PlannedSession } from '../../src/engine';
import { historyFor } from '../../src/engine/progression';
import type { Workout } from '../../src/db/repos';
import * as repo from '../../src/db/repos';
import { migrate, SET_TYPES_VERSION } from '../../src/db/schema';
import { bestsByLift } from '../../src/state/history';
import { summarize } from '../../src/state/sessionLogic';
import {
  boundsFor, draftFor, fmtElapsed, liveWorkout, LIVE_HOURS, moveExercise, nextKind, nextRir, openRows, parseRow, prevLabel, prevSets, sessionVolume,
} from '../../src/state/sessionView';
import { SYNC_TABLES } from '../../src/sync/engine';
import { memoryDb } from '../db/sqljs';

const pe = (over: Partial<PlannedExercise> = {}): PlannedExercise => ({ exerciseId: 'squat', sets: 3, reps: '5-8', targetRir: 2, restSec: 120, ...over });
let n = 0;
const set = (over: Partial<LoggedSet> = {}): LoggedSet => ({
  id: `s${n++}`, sessionId: 'now', exerciseId: 'squat', setIndex: 0, reps: 5, load: 100, units: 'kg', completedAt: `2026-12-25T10:${String(n).padStart(2, '0')}:00Z`, ...over,
});

describe('prefill', () => {
  it('this session’s last working set → plan’s suggested load → last time; reps from the plan top', () => {
    expect(draftFor(pe(), [], [], 0, 2.5)).toEqual({ load: '', reps: '8', rir: 2 });
    expect(draftFor(pe({ suggestedLoad: 61 }), [], [], 0, 2.5).load).toBe('60');
    expect(draftFor(pe(), [], [set({ load: 92.5, reps: 6 })], 0, 2.5)).toEqual({ load: '92.5', reps: '8', rir: 2 });
    const done = [set({ load: 100, reps: 6, rir: 1 }), set({ load: 40, reps: 10, kind: 'warmup' })];
    expect(draftFor(pe({ suggestedLoad: 80 }), done, [], 2, 2.5)).toEqual({ load: '100', reps: '6', rir: 1 });
  });
  it('lb loads snap to 5', () => {
    expect(draftFor(pe({ suggestedLoad: 223 }), [], [], 0, 5).load).toBe('225');
  });
});

describe('PREV column', () => {
  it('is the most recent other session’s sets, in order, in today’s units', () => {
    const logs = [
      set({ sessionId: 'a', setIndex: 0, load: 90, completedAt: '2026-12-18T10:00:00Z' }),
      set({ sessionId: 'b', setIndex: 1, load: 100, units: 'lb', completedAt: '2026-12-21T10:01:00Z' }),
      set({ sessionId: 'b', setIndex: 0, load: 45, completedAt: '2026-12-21T10:00:00Z' }),
      set({ sessionId: 'now', setIndex: 0, load: 110 }),
    ];
    const prev = prevSets('squat', logs, 'now', 'kg');
    expect(prev.map((s) => s.load)).toEqual([45, 45.5]);
    expect(prevLabel(prev[0])).toBe('45×5');
    expect(prevLabel(set({ load: undefined, reps: 12 }))).toBe('×12');
    expect(prevLabel(undefined)).toBe('—');
    expect(prevSets('bench', logs, 'now', 'kg')).toEqual([]);
  });
});

describe('row parsing', () => {
  const b = boundsFor(pe());
  it('accepts comma decimals and blank weight (bodyweight-loaded = 0)', () => {
    expect(parseRow({ load: '62,5', reps: '5' }, b, true)).toEqual({ reps: 5, load: 62.5 });
    expect(parseRow({ load: '', reps: '8' }, b, true)).toEqual({ reps: 8, load: 0 });
    expect(parseRow({ load: 'x', reps: '8' }, b, false)).toEqual({ reps: 8 });
  });
  it('keeps the old stepper limits', () => {
    expect(parseRow({ load: '60', reps: '0' }, b, true)).toEqual({ error: 'Reps: 1–50' });
    expect(parseRow({ load: '60', reps: '5.5' }, b, true)).toHaveProperty('error');
    expect(parseRow({ load: '501', reps: '5' }, b, true)).toEqual({ error: 'Weight: 0–500' });
    expect(parseRow({ load: '-5', reps: '5' }, b, true)).toHaveProperty('error');
    expect(parseRow({ load: '', reps: '4' }, boundsFor(pe({ reps: '30s' })), false)).toEqual({ error: 'Reps: 5–300' });
  });
});

describe('rows, types, RIR, volume', () => {
  it('open rows = what’s left of the plan + added', () => {
    expect(openRows(3, 0, 0)).toBe(3);
    expect(openRows(3, 3, 0)).toBe(0);
    expect(openRows(3, 4, 1)).toBe(1);
  });
  it('set type cycles working → W → D → F → working; RIR 0…4+', () => {
    expect([nextKind(undefined), nextKind('warmup'), nextKind('drop'), nextKind('fail')]).toEqual(['warmup', 'drop', 'fail', undefined]);
    expect([0, 1, 4].map(nextRir)).toEqual([1, 2, 0]);
  });
  it('volume counts working sets only, in the athlete’s units', () => {
    expect(sessionVolume([set({ load: 100, reps: 5 }), set({ load: 60, reps: 10, kind: 'warmup' }), set({ load: undefined, reps: 20 })], 'kg')).toBe(500);
    expect(sessionVolume([set({ load: 100, reps: 1, units: 'lb' })], 'kg')).toBe(46);
  });
});

describe('reorder', () => {
  const plan = { exercises: [pe({ exerciseId: 'a' }), pe({ exerciseId: 'b' }), pe({ exerciseId: 'c' })] } as PlannedSession;
  it('moves one exercise, clamps, and leaves the plan alone on a no-op', () => {
    expect(moveExercise(plan, 0, 2).exercises.map((e) => e.exerciseId)).toEqual(['b', 'c', 'a']);
    expect(moveExercise(plan, 2, -4).exercises.map((e) => e.exerciseId)).toEqual(['c', 'a', 'b']);
    expect(moveExercise(plan, 1, 1)).toBe(plan);
    expect(moveExercise(plan, 9, 0)).toBe(plan);
  });
});

describe('live bar', () => {
  const w = (over: Partial<Workout>): Workout => ({ id: 'w', date: '2026-12-25', kind: 'full_body', phase: 'general', plan: {} as PlannedSession, status: 'started', overrideRed: false, startedAt: '2026-12-25T10:00:00Z', setsLogged: 0, extra: false, ...over } as Workout);
  const now = Date.parse('2026-12-25T11:00:00Z');
  it('shows the newest open session; finished or stale ones don’t count', () => {
    expect(liveWorkout([w({ id: 'a' }), w({ id: 'b', startedAt: '2026-12-25T10:30:00Z' })], now)?.id).toBe('b');
    expect(liveWorkout([w({ status: 'finished', completedAt: '2026-12-25T10:50:00Z' })], now)).toBeNull();
    expect(liveWorkout([w({ startedAt: new Date(now - (LIVE_HOURS + 1) * 3600_000).toISOString() })], now)).toBeNull();
  });
  it('clock format', () => {
    expect([fmtElapsed(42_000), fmtElapsed(725_000), fmtElapsed(3_729_000), fmtElapsed(-5)]).toEqual(['00:42', '12:05', '1:02:09', '00:00']);
  });
});

describe('warm-ups never count', () => {
  it('progression history, bests and PRs skip them', () => {
    const logs = [set({ sessionId: 'x', load: 200, reps: 5, kind: 'warmup' }), set({ sessionId: 'x', load: 100, reps: 5 })];
    expect(historyFor('squat', logs)).toEqual([[logs[1]]]);
    expect(bestsByLift(logs, '18_plus')[0].byReps[5]).toBeDefined();
    expect(JSON.stringify(bestsByLift(logs, '18_plus'))).not.toContain('200');
    const plan = { id: 'now', exercises: [pe()] } as unknown as PlannedSession;
    const earlier = [set({ sessionId: 'old', load: 90, completedAt: '2026-12-01T10:00:00Z' })];
    const today = [set({ load: 150, kind: 'warmup' }), set({ load: 95 })];
    const s = summarize(plan, today, [...earlier, ...today]);
    expect(s.topSets[0].load).toBe(95);
    expect(s.prs[0]).toMatchObject({ load: 95, previous: 90 });
  });
});

describe('set_type storage', () => {
  it('v18 column; round-trips; upsert changes the type; syncs; Supabase migration present', async () => {
    expect(SET_TYPES_VERSION).toBe(18);
    const db = await memoryDb();
    await migrate(db, SET_TYPES_VERSION - 1);
    await migrate(db);
    await migrate(db); // twice is harmless
    await repo.logSet(db, set({ id: 'k1', kind: 'drop' }));
    await repo.logSet(db, set({ id: 'k2' }));
    let got = await repo.getLoggedSets(db);
    expect(got.map((s) => [s.id, s.kind])).toEqual([['k1', 'drop'], ['k2', undefined]]);
    expect(got[1]).not.toHaveProperty('kind');
    await repo.logSet(db, { ...got[1], kind: 'warmup', reps: 9 });
    got = await repo.getLoggedSets(db);
    expect(got[1]).toMatchObject({ kind: 'warmup', reps: 9 });
    expect(SYNC_TABLES.find((t) => t.name === 'logged_sets')!.columns).toContain('set_type');
    const dir = join(__dirname, '../../supabase/migrations');
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    expect(sql).toMatch(/alter table public\.logged_sets add column if not exists set_type text/);
  });
});
