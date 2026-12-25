// Logger logic with no React: resume point, finish-early, summary + PRs, persisted rest timer. Unit-tested.
import type { LoggedSet, PlannedSession } from '../engine/types';

const setsFor = (sets: readonly LoggedSet[], exerciseId: string) => sets.filter((s) => s.exerciseId === exerciseId);

/** Where a (re)opened session lands: the first exercise that isn't skipped and still has sets to do. */
export function resumeIndex(plan: PlannedSession, sessionSets: readonly LoggedSet[]): number {
  const i = plan.exercises.findIndex((pe) => !pe.skipped && setsFor(sessionSets, pe.exerciseId).length < pe.sets);
  return i === -1 ? Math.max(0, plan.exercises.length - 1) : i;
}

/** Finish early: exercises with no logged set are marked skipped. Partly done ones keep what was logged. */
export function finishEarly(plan: PlannedSession, sessionSets: readonly LoggedSet[]): PlannedSession {
  return {
    ...plan,
    exercises: plan.exercises.map((pe) => (setsFor(sessionSets, pe.exerciseId).length === 0 ? { ...pe, skipped: true } : pe)),
  };
}

export interface TopSet { exerciseId: string; reps: number; load: number }
export interface Pr extends TopSet { previous: number }
export interface Summary { setsLogged: number; topSets: TopSet[]; prs: Pr[]; skipped: number }

/** Heaviest set per exercise (ties → more reps). Loaded sets only. */
function topSets(sets: readonly LoggedSet[]): Map<string, TopSet> {
  const top = new Map<string, TopSet>();
  for (const s of sets) {
    if (s.load === undefined || s.load <= 0 || s.kind === 'warmup') continue;
    const cur = top.get(s.exerciseId);
    if (!cur || s.load > cur.load || (s.load === cur.load && s.reps > cur.reps)) top.set(s.exerciseId, { exerciseId: s.exerciseId, reps: s.reps, load: s.load });
  }
  return top;
}

/**
 * Duration lives on the run; this is everything else the summary shows.
 * PR = this session's top-set load beats every earlier set of that exercise at the same reps.
 * A first-ever attempt at those reps isn't called a PR (nothing to beat).
 */
export function summarize(plan: PlannedSession, sessionSets: readonly LoggedSet[], history: readonly LoggedSet[]): Summary {
  const tops = topSets(sessionSets);
  const before = sessionSets.length ? sessionSets.reduce((m, s) => (s.completedAt < m ? s.completedAt : m), sessionSets[0].completedAt) : '';
  const earlier = history.filter((s) => s.sessionId !== plan.id && s.completedAt < before);
  const prs: Pr[] = [];
  for (const t of tops.values()) {
    const same = earlier.filter((s) => s.exerciseId === t.exerciseId && s.reps === t.reps && s.load !== undefined && s.kind !== 'warmup');
    if (same.length === 0) continue;
    const previous = Math.max(...same.map((s) => s.load ?? 0));
    if (t.load > previous) prs.push({ ...t, previous });
  }
  return {
    setsLogged: sessionSets.length,
    topSets: plan.exercises.map((pe) => tops.get(pe.exerciseId)).filter((t): t is TopSet => !!t),
    prs,
    skipped: plan.exercises.filter((pe) => pe.skipped).length,
  };
}

// ---------- rest timer (stored end timestamp: survives backgrounding and app kills) ----------
export const REST_KEY = 'rest_timer';
export interface RestState { sessionId: string; endsAt: number }

export function parseRest(raw: string | null, sessionId: string, now: number): number | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as Partial<RestState>;
    if (r.sessionId !== sessionId || typeof r.endsAt !== 'number') return null;
    // A rest that ended more than a minute ago is stale (e.g. app reopened much later).
    return r.endsAt > now - 60_000 ? r.endsAt : null;
  } catch {
    return null;
  }
}

/** +30s from whichever is later — now or the current end (adding to a finished timer restarts it). */
export const extendRest = (endsAt: number, now: number, ms = 30_000): number => Math.max(endsAt, now) + ms;
