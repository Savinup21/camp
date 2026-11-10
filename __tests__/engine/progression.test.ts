import {
  estimate1RM, generateWeek, getExercise, loadHint, suggestLoad, topSetHistory, type LoggedSet, type PlannedExercise,
} from '../../src/engine';
import { historyFor, increment, roundTo } from '../../src/engine/progression';
import { profile, WEEK_START } from './fixtures';

const planned = (over: Partial<PlannedExercise> = {}): PlannedExercise => ({
  exerciseId: 'trap_bar_deadlift', sets: 3, reps: '4-6', targetRir: 2, restSec: 150, ...over,
});

let n = 0;
function session(day: string, sets: Array<[reps: number, load: number | undefined, rir?: number]>, exerciseId = 'trap_bar_deadlift'): LoggedSet[] {
  const sessionId = `sess-${day}-${exerciseId}`;
  return sets.map(([reps, load, rir], i) => ({
    id: `l${n++}`, sessionId, exerciseId, setIndex: i, reps,
    ...(load !== undefined ? { load } : {}), ...(rir !== undefined ? { rir } : {}),
    completedAt: `${day}T18:0${i}:00Z`,
  }));
}

const tbdl = getExercise('trap_bar_deadlift');
const bench = getExercise('db_bench');

describe('double progression', () => {
  it('no history → no suggested load, UI hint instead', () => {
    expect(suggestLoad(tbdl, planned(), [], 'kg')).toBeUndefined();
    expect(loadHint(planned())).toBe('Pick a weight you could do for 2 more reps.');
    expect(loadHint(planned({ targetRir: 1 }))).toBe('Pick a weight you could do for 1 more rep.');
    expect(loadHint(planned({ suggestedLoad: 100 }))).toBeUndefined();
    expect(loadHint({ exerciseId: 'push_up', sets: 3, reps: '8-12', targetRir: 2, restSec: 60 })).toBeUndefined();
  });

  it('all sets at top of range with RIR ≥ target → +5 kg lower body', () => {
    const logs = session('2026-11-02', [[6, 100, 2], [6, 100, 3], [6, 100, 2]]);
    expect(suggestLoad(tbdl, planned(), logs, 'kg')).toBe(105);
  });

  it('upper body +2.5 kg; lb users +10 / +5', () => {
    const logs = session('2026-11-02', [[6, 30, 2], [6, 30, 2]], 'db_bench');
    expect(suggestLoad(bench, planned({ exerciseId: 'db_bench' }), logs, 'kg')).toBe(32.5);
    expect(suggestLoad(bench, planned({ exerciseId: 'db_bench' }), logs, 'lb')).toBe(35);
    const lower = session('2026-11-02', [[6, 225, 2]]);
    expect(suggestLoad(tbdl, planned(), lower, 'lb')).toBe(235);
    expect(increment(tbdl, 'lb')).toBe(10);
  });

  it('missed the top or no RIR logged → same load', () => {
    expect(suggestLoad(tbdl, planned(), session('2026-11-02', [[6, 100, 2], [5, 100, 2]]), 'kg')).toBe(100);
    expect(suggestLoad(tbdl, planned(), session('2026-11-02', [[6, 100], [6, 100]]), 'kg')).toBe(100);
  });

  it('RIR 2+ below target two sessions in a row → −7.5%, rounded', () => {
    const logs = [...session('2026-11-02', [[5, 100, 0]]), ...session('2026-11-05', [[5, 100, 0]])];
    expect(suggestLoad(tbdl, planned(), logs, 'kg')).toBe(92.5);
  });

  it('only one hard session → no deload', () => {
    const logs = [...session('2026-11-02', [[5, 100, 2]]), ...session('2026-11-05', [[5, 100, 0]])];
    expect(suggestLoad(tbdl, planned(), logs, 'kg')).toBe(100);
  });

  it('tiny loads never deload to zero', () => {
    const logs = [...session('2026-11-02', [[5, 2.5, 0]]), ...session('2026-11-05', [[5, 2.5, 0]])];
    expect(suggestLoad(tbdl, planned(), logs, 'kg')).toBeUndefined();
  });

  it('timed prescriptions never progress', () => {
    const logs = session('2026-11-02', [[6, 100, 2]]);
    expect(suggestLoad(tbdl, planned({ reps: '20s' }), logs, 'kg')).toBe(100);
  });

  it('generateWeek fills suggestedLoad from history', () => {
    const p = profile();
    const first = generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: WEEK_START }).find((s) => s.kind === 'full_body')!;
    const main = first.exercises[0];
    const logs = session('2026-11-02', [[6, 120, 3], [6, 120, 3], [6, 120, 3]], main.exerciseId);
    const next = generateWeek({ profile: p, sportSessions: [], logs, weekStart: WEEK_START }).find((s) => s.kind === 'full_body')!;
    expect(next.exercises[0].suggestedLoad).toBe(125);
  });
});

describe('history helpers', () => {
  it('groups by session, oldest first, sets in order', () => {
    const logs = [...session('2026-11-05', [[5, 105], [5, 110]]), ...session('2026-11-02', [[5, 100]])];
    const h = historyFor('trap_bar_deadlift', [...logs].reverse());
    expect(h.map((g) => g[0].completedAt.slice(0, 10))).toEqual(['2026-11-02', '2026-11-05']);
    expect(h[1].map((s) => s.setIndex)).toEqual([0, 1]);
    expect(topSetHistory('trap_bar_deadlift', logs)).toEqual([
      { date: '2026-11-02', load: 100 }, { date: '2026-11-05', load: 110 },
    ]);
    expect(topSetHistory('trap_bar_deadlift', session('2026-11-09', [[10, undefined]]))).toEqual([]);
  });

  it('roundTo rounds to plate steps', () => {
    expect(roundTo(93.1, 2.5)).toBe(92.5);
    expect(roundTo(207, 5)).toBe(205);
  });
});

describe('estimated 1RM (Epley)', () => {
  it('adults only, never for minors', () => {
    expect(estimate1RM(100, 5, '18_plus')).toBe(116.7);
    expect(estimate1RM(100, 5, '16_17')).toBeUndefined();
    expect(estimate1RM(100, 5, '13_15')).toBeUndefined();
    expect(estimate1RM(100, 0, '18_plus')).toBeUndefined();
  });
});
