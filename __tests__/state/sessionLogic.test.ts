import type { LoggedSet, PlannedSession } from '../../src/engine';
import { extendRest, finishEarly, parseRest, resumeIndex, summarize } from '../../src/state/sessionLogic';

const plan = {
  id: 'p', date: '2026-11-09', kind: 'full_body', phase: 'general', why: '', notes: [], reasons: [], warmup: { minutes: 5, items: [] }, minutes: 45,
  exercises: [
    { exerciseId: 'squat', sets: 2, reps: '5', targetRir: 2, restSec: 120 },
    { exerciseId: 'bench', sets: 2, reps: '5', targetRir: 2, restSec: 120 },
    { exerciseId: 'row', sets: 2, reps: '8', targetRir: 2, restSec: 90 },
  ],
} as unknown as PlannedSession;
let n = 0;
const set = (exerciseId: string, reps: number, load: number | undefined, sessionId = 'p', completedAt = `2026-11-09T18:${String(10 + n).padStart(2, '0')}:00.000Z`): LoggedSet =>
  ({ id: `s${n++}`, sessionId, exerciseId, setIndex: 0, reps, ...(load !== undefined ? { load } : {}), completedAt });

describe('resume', () => {
  it('opens on the first unfinished, non-skipped exercise', () => {
    expect(resumeIndex(plan, [])).toBe(0);
    expect(resumeIndex(plan, [set('squat', 5, 100), set('squat', 5, 100)])).toBe(1);
    const skipped = { ...plan, exercises: plan.exercises.map((e, i) => (i === 1 ? { ...e, skipped: true } : e)) };
    expect(resumeIndex(skipped, [set('squat', 5, 100), set('squat', 5, 100)])).toBe(2);
    const all = plan.exercises.flatMap((e) => [set(e.exerciseId, 5, 1), set(e.exerciseId, 5, 1)]);
    expect(resumeIndex(plan, all)).toBe(2); // everything done → last exercise (finish button)
  });
});

describe('finish early', () => {
  it('marks only untouched exercises skipped', () => {
    const out = finishEarly(plan, [set('squat', 5, 100), set('bench', 5, 60)]);
    expect(out.exercises.map((e) => !!e.skipped)).toEqual([false, false, true]);
    expect(plan.exercises.some((e) => e.skipped)).toBe(false); // pure
  });
});

describe('summary', () => {
  it('top sets, PRs only against earlier sets at the same reps', () => {
    const history = [
      set('squat', 5, 95, 'old', '2026-11-02T18:00:00.000Z'),
      set('squat', 3, 110, 'old', '2026-11-02T18:05:00.000Z'),
      set('bench', 5, 70, 'old', '2026-11-02T18:10:00.000Z'),
    ];
    const today = [set('squat', 5, 100), set('squat', 5, 100), set('bench', 5, 65), set('row', 8, 50)];
    const s = summarize(plan, today, [...history, ...today]);
    expect(s.setsLogged).toBe(4);
    expect(s.topSets).toEqual([{ exerciseId: 'squat', reps: 5, load: 100 }, { exerciseId: 'bench', reps: 5, load: 65 }, { exerciseId: 'row', reps: 8, load: 50 }]);
    expect(s.prs).toEqual([{ exerciseId: 'squat', reps: 5, load: 100, previous: 95 }]); // row: first time → not a PR
  });

  it('bodyweight-only sessions have no top sets; empty session is safe', () => {
    expect(summarize(plan, [set('row', 8, undefined)], []).topSets).toEqual([]);
    expect(summarize(finishEarly(plan, []), [], [])).toEqual({ setsLogged: 0, topSets: [], prs: [], skipped: 3 });
  });
});

describe('rest timer', () => {
  const now = 1_000_000;
  it('restores only for the same session and only if not long stale', () => {
    expect(parseRest(JSON.stringify({ sessionId: 'p', endsAt: now + 30_000 }), 'p', now)).toBe(now + 30_000);
    expect(parseRest(JSON.stringify({ sessionId: 'p', endsAt: now - 10_000 }), 'p', now)).toBe(now - 10_000); // shows "Go"
    expect(parseRest(JSON.stringify({ sessionId: 'p', endsAt: now - 120_000 }), 'p', now)).toBeNull();
    expect(parseRest(JSON.stringify({ sessionId: 'x', endsAt: now + 1 }), 'p', now)).toBeNull();
    expect(parseRest('nope', 'p', now)).toBeNull();
    expect(parseRest(null, 'p', now)).toBeNull();
  });
  it('+30s extends from the later of now and the end', () => {
    expect(extendRest(now + 10_000, now)).toBe(now + 40_000);
    expect(extendRest(now - 5_000, now)).toBe(now + 30_000);
  });
});
