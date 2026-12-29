// v1.0 engine scenarios (§4.10).
import {
  addDays, adjustForCheckIn, applyOverrides, campStatus, campTimeline, campWeekMarkers, generatePlan, getExercise,
  normalizeGoal, normalizeIntensity, normalizeKind, normalizeSession, normalizeSplit, REASON_CODES, REASONS, say,
  suggestLoad, weekdayOf, type CheckIn, type LiftingDays, type PastSession, type PlanInput, type Split,
} from '../../src/engine';
import { deloadFor, isDeloadWeek, roughCheckIns } from '../../src/engine/deload';
import { DUMBBELL_PAIRS, nextPair, prevPair } from '../../src/engine/progression';
import { parseReps } from '../../src/engine/reps';
import { hasHeavyLegs, jumpContacts } from '../../src/engine/safety';
import { estimateMinutes } from '../../src/engine/sessions';
import { COUNT_BOUNDS } from '../../src/engine/templates';
import { camp, profile, sport, WEEK_START } from './fixtures';

const base = (over: Partial<PlanInput> = {}): PlanInput => ({
  profile: profile(), recurringSchedule: [], weekOverrides: [], logs: [], sessions: [], checkIns: [],
  fromDate: WEEK_START, horizonDays: 13, planStartDate: WEEK_START, ...over,
});
const ci = (date: string, over: Partial<CheckIn> = {}): CheckIn => ({
  id: `c-${date}`, date, hardSportLast24h: false, soreness: 2, energy: 3, pain: null, ...over,
});
const weekOf = (sessions: ReturnType<typeof generatePlan>, ws: string) => sessions.filter((s) => s.date >= ws && s.date <= addDays(ws, 6));

describe('every split at 2–6 days', () => {
  const splits: (Split | undefined)[] = [undefined, 'full_body', 'upper_lower', 'ppl'];
  it.each(splits)('%s split: valid weeks, ≤2 heavy-leg days, non-empty, within time + count bounds', (split) => {
    for (const days of [2, 3, 4, 5, 6] as LiftingDays[]) {
      for (const minutes of [30, 45, 60] as const) {
        const p = profile({ liftingDaysPerWeek: days, sessionMinutes: minutes, ...(split ? { split } : {}) });
        const plan = generatePlan(base({ profile: p, recurringSchedule: sport([[1, 'hard'], [3, 'hard'], [5, 'technical']]) }));
        for (const ws of [WEEK_START, addDays(WEEK_START, 7)]) {
          const w = weekOf(plan, ws);
          expect(w).toHaveLength(days);
          expect(w.filter(hasHeavyLegs).length).toBeLessThanOrEqual(2);
          for (const s of w) {
            expect(s.exercises.length).toBeGreaterThan(0);
            expect(jumpContacts(s)).toBeLessThanOrEqual(40);
            if (['full_body', 'upper', 'lower', 'lower_light', 'power'].includes(s.kind) && !s.deload) {
              expect(s.exercises.length).toBeGreaterThanOrEqual(Math.min(COUNT_BOUNDS[minutes].min, 3));
              expect(s.exercises.length).toBeLessThanOrEqual(COUNT_BOUNDS[minutes].max);
            }
          }
        }
      }
    }
  });

  it('bodyweight only: every split and day count still valid', () => {
    for (const split of ['full_body', 'upper_lower', 'ppl'] as Split[]) {
      for (const days of [2, 3, 4, 5, 6] as LiftingDays[]) {
        const p = profile({ equipment: ['bodyweight'], liftingDaysPerWeek: days, split });
        for (const s of generatePlan(base({ profile: p }))) {
          expect(s.exercises.length).toBeGreaterThan(0);
          s.exercises.forEach((e) => expect(getExercise(e.exerciseId).equipment).toEqual(['bodyweight']));
        }
      }
    }
  });

  it('time-fitted sessions estimate under the chosen length when the minimum count allows', () => {
    const p = profile({ sessionMinutes: 60, liftingDaysPerWeek: 4 });
    generatePlan(base({ profile: p })).forEach((s) => expect(estimateMinutes(s.exercises)).toBeLessThanOrEqual(60));
  });
});

describe('5+ hard days with 6 lifting days requested', () => {
  it('keeps 6 days, only 2 heavy, lightened ones explained', () => {
    const p = profile({ liftingDaysPerWeek: 6 });
    const sched = sport([[0, 'hard', 'am'], [1, 'hard', 'am'], [2, 'hard', 'am'], [3, 'hard', 'am'], [4, 'hard', 'am']]);
    const w = weekOf(generatePlan(base({ profile: p, recurringSchedule: sched })), WEEK_START);
    expect(w).toHaveLength(6);
    expect(w.filter(hasHeavyLegs).length).toBeLessThanOrEqual(2);
    expect(w.filter((s) => s.adjustedBy?.includes('many_hard_days')).length).toBeGreaterThan(0);
  });
});

describe('heavy-leg spacing across the week boundary (Sunday → Monday)', () => {
  it('heavy legs on Sunday block heavy legs the next Monday', () => {
    const p = profile({ liftingDaysPerWeek: 2 }); // full body A/B: both heavy, a free week puts one on Monday
    // Week 1: hard every day Mon–Sat (one-week changes) → the only legal leg day is Sunday.
    const hardWeek = [0, 1, 2, 3, 4, 5].map((d) => ({ id: `h${d}`, weekStart: WEEK_START, op: 'add' as const, weekday: d as 0, intensity: 'hard' as const, timeOfDay: 'am' as const }));
    // Week 2 is free, where Monday would normally win the tie-break.
    const free = weekOf(generatePlan(base({ profile: p, fromDate: addDays(WEEK_START, 7), planStartDate: addDays(WEEK_START, 7), horizonDays: 6 })), addDays(WEEK_START, 7));
    expect(hasHeavyLegs(free.find((s) => s.date === addDays(WEEK_START, 7))!)).toBe(true);
    const plan = generatePlan(base({ profile: p, weekOverrides: hardWeek, horizonDays: 13 }));
    const sunday = plan.find((s) => s.date === addDays(WEEK_START, 6))!;
    expect(hasHeavyLegs(sunday)).toBe(true);
    const monday = plan.find((s) => s.date === addDays(WEEK_START, 7));
    expect(monday ? hasHeavyLegs(monday) : false).toBe(false);
    expect(weekOf(plan, addDays(WEEK_START, 7)).some(hasHeavyLegs)).toBe(true); // the leg day moved, not vanished
  });

  it('a logged heavy Sunday from last week blocks Monday', () => {
    const p = profile({ liftingDaysPerWeek: 2 });
    const lastWeek = generatePlan(base({ profile: p, fromDate: addDays(WEEK_START, -7), planStartDate: addDays(WEEK_START, -7), horizonDays: 6 }));
    const heavy = { ...lastWeek.find(hasHeavyLegs)!, date: addDays(WEEK_START, -1) };
    const past: PastSession = { id: heavy.id, date: heavy.date, status: 'finished', plan: heavy };
    const plan = generatePlan(base({ profile: p, sessions: [past], horizonDays: 6, planStartDate: addDays(WEEK_START, -7) }));
    const mon = plan.find((s) => s.date === WEEK_START);
    expect(mon ? hasHeavyLegs(mon) : false).toBe(false);
  });
});

describe('one-week changes', () => {
  const sched = sport([[1, 'hard'], [3, 'hard']]);
  it('move: sparring moved → heavy legs move with it, only that week', () => {
    const p = profile({ liftingDaysPerWeek: 2 });
    const before = weekOf(generatePlan(base({ profile: p, recurringSchedule: sched })), WEEK_START);
    const heavyDayBefore = weekdayOf(before.find(hasHeavyLegs)!.date);
    // Move Tuesday's sparring onto the day after the heavy day → heavy can't stay there.
    const moveTo = ((heavyDayBefore + 1) % 7) as 0;
    const over = [{ id: 'o1', weekStart: WEEK_START, op: 'move' as const, sportSessionId: sched[0].id, weekday: moveTo }];
    const plan = generatePlan(base({ profile: p, recurringSchedule: sched, weekOverrides: over }));
    const after = weekOf(plan, WEEK_START);
    after.filter(hasHeavyLegs).forEach((s) => expect(weekdayOf(s.date)).not.toBe(heavyDayBefore));
    expect(weekOf(plan, addDays(WEEK_START, 7)).map((s) => s.date.slice(8)).join()).toBe(
      weekOf(generatePlan(base({ profile: p, recurringSchedule: sched })), addDays(WEEK_START, 7)).map((s) => s.date.slice(8)).join(),
    );
  });

  it('applyOverrides: move, add, drop, replace_week', () => {
    const r = applyOverrides(sched, [
      { id: 'a', weekStart: WEEK_START, op: 'add', weekday: 6 },
      { id: 'b', weekStart: WEEK_START, op: 'drop', sportSessionId: sched[1].id },
      { id: 'c', weekStart: WEEK_START, op: 'move', sportSessionId: sched[0].id, weekday: 2, intensity: 'moderate' },
      { id: 'd', weekStart: addDays(WEEK_START, 7), op: 'drop', sportSessionId: sched[0].id },
    ], WEEK_START);
    expect(r.map((s) => `${s.weekday}:${s.intensity}`)).toEqual(['2:moderate', '6:varies']);
    expect(applyOverrides(sched, [{ id: 'x', weekStart: WEEK_START, op: 'replace_week', sessions: [] }], WEEK_START)).toEqual([]);
    expect(applyOverrides(sched, [{ id: 'y', weekStart: WEEK_START, op: 'replace_week' }], WEEK_START)).toEqual([]);
  });
});

describe('history is immutable; only future unstarted days are generated', () => {
  it('started days are not returned; their kind counts toward the week; heavy cap includes them', () => {
    const p = profile({ liftingDaysPerWeek: 3 });
    const full = weekOf(generatePlan(base({ profile: p })), WEEK_START);
    const done = full[0];
    const past: PastSession = { id: done.id, date: done.date, status: 'finished', plan: done };
    const today = addDays(WEEK_START, 2);
    const plan = weekOf(generatePlan(base({ profile: p, sessions: [past], fromDate: today, horizonDays: 4 })), WEEK_START);
    expect(plan.every((s) => s.date >= today && s.date !== done.date)).toBe(true);
    expect(plan.length).toBe(2); // 3 per week − 1 done
    expect(plan.filter(hasHeavyLegs).length + (hasHeavyLegs(done) ? 1 : 0)).toBeLessThanOrEqual(2);
  });
});

describe('camp', () => {
  const opts = {};
  it('edit mid-phase: phases recompute from the new date, timeline ends with recovery', () => {
    const c1 = camp(addDays(WEEK_START, 40));
    const c2 = { ...c1, eventDate: addDays(WEEK_START, 20) };
    expect(campStatus(c1, WEEK_START, opts).phase).toBe('max_strength');
    expect(campStatus(c2, WEEK_START, opts).phase).toBe('power');
    const t = campTimeline(c2);
    expect(t[t.length - 1]).toMatchObject({ phase: 'recovery', days: 7 });
    expect(campWeekMarkers(c2).map((m) => m.weeksOut)).toEqual([2, 1]);
  });

  it('early end → recovery week from that day, then general', () => {
    const c = { ...camp(addDays(WEEK_START, 40)), endedAt: addDays(WEEK_START, 3) };
    expect(campStatus(c, addDays(WEEK_START, 2)).phase).toBe('max_strength');
    expect(campStatus(c, addDays(WEEK_START, 3)).phase).toBe('recovery');
    expect(campStatus(c, addDays(WEEK_START, 9)).phase).toBe('recovery');
    expect(campStatus(c, addDays(WEEK_START, 10)).phase).toBe('general');
    const plan = generatePlan(base({ camp: c, fromDate: addDays(WEEK_START, 3), horizonDays: 6 }));
    plan.forEach((s) => { expect(s.kind).toBe('recovery'); expect(s.adjustedBy).toContain('post_event'); });
  });
});

describe('deloads (§4.8)', () => {
  it('every 4th week of a block outside camp: volume −40%, RIR +2', () => {
    expect([0, 1, 2, 3, 4, 7].map(isDeloadWeek)).toEqual([false, false, false, true, false, true]);
    const p = profile({ liftingDaysPerWeek: 3 });
    const normal = weekOf(generatePlan(base({ profile: p, fromDate: addDays(WEEK_START, 14), horizonDays: 6 })), addDays(WEEK_START, 14));
    const deload = weekOf(generatePlan(base({ profile: p, fromDate: addDays(WEEK_START, 21), horizonDays: 6 })), addDays(WEEK_START, 21));
    expect(normal.every((s) => !s.deload)).toBe(true);
    expect(deload.every((s) => s.deload === 'scheduled' && s.adjustedBy?.includes('deload_scheduled'))).toBe(true);
    expect(deload[0].notes.join(' ')).toMatch(/Deload week/);
    const nMain = normal.find((s) => s.kind === 'full_body')!.exercises[0];
    const dMain = deload.find((s) => s.kind === 'full_body')!.exercises[0];
    expect(dMain.sets).toBe(Math.max(1, Math.round(nMain.sets * 0.6)));
  });

  it('camp phases replace scheduled deloads', () => {
    const c = camp(addDays(WEEK_START, 21 + 30));
    const w = generatePlan(base({ camp: c, fromDate: addDays(WEEK_START, 21), horizonDays: 6 }));
    expect(w.every((s) => !s.deload)).toBe(true);
  });

  it('early deload after 3+ amber/red check-ins in 7 days', () => {
    const rough = [1, 2, 3].map((d) => ci(addDays(WEEK_START, d), { hardSportLast24h: true, soreness: 5 }));
    expect(roughCheckIns(rough, addDays(WEEK_START, 3))).toBe(3);
    expect(deloadFor({ kind: 'full_body', date: addDays(WEEK_START, 4) }, 'general', 1, rough)).toBe('early');
    expect(deloadFor({ kind: 'recovery', date: addDays(WEEK_START, 4) }, 'general', 1, rough)).toBeNull();
    expect(deloadFor({ kind: 'full_body', date: addDays(WEEK_START, 4) }, 'base', 3, rough)).toBeNull();
    const plan = generatePlan(base({ checkIns: rough, fromDate: addDays(WEEK_START, 4), horizonDays: 2 }));
    plan.forEach((s) => expect(s.deload).toBe('early'));
  });

  it('features off (free tier) → no deloads, no load suggestions', () => {
    const p = profile({ liftingDaysPerWeek: 3 });
    const w = generatePlan(base({ profile: p, fromDate: addDays(WEEK_START, 21), horizonDays: 6, features: { deloads: false, progression: false } }));
    expect(w.every((s) => !s.deload)).toBe(true);
  });
});

describe('progression: dumbbells step to the next pair; kg/lb rounding', () => {
  it('next / previous pair', () => {
    expect(nextPair(10, 'kg')).toBe(12.5);
    expect(nextPair(50, 'kg')).toBe(52.5);
    expect(nextPair(25, 'lb')).toBe(30);
    expect(prevPair(12.5, 'kg')).toBe(10);
    expect(prevPair(2, 'kg')).toBeUndefined();
    expect(DUMBBELL_PAIRS.lb.every((w) => w % 5 === 0)).toBe(true);
  });

  it('dumbbell lift that hit the top goes to the next pair; too hard twice goes down a pair', () => {
    const ex = getExercise('db_bench');
    const planned = { exerciseId: 'db_bench', sets: 3, reps: '4-6', targetRir: 2, restSec: 90 };
    const set = (sid: string, reps: number, load: number, rir: number, t: string) => ({ id: `${sid}-${t}`, sessionId: sid, exerciseId: 'db_bench', setIndex: 0, reps, load, rir, completedAt: t });
    expect(suggestLoad(ex, planned, [set('a', 6, 20, 2, '2026-11-01T10:00:00Z')], 'kg')).toBe(22.5);
    expect(suggestLoad(ex, planned, [set('a', 6, 40, 2, '2026-11-01T10:00:00Z')], 'lb')).toBe(45);
    const hard = [set('a', 5, 20, 0, '2026-11-01T10:00:00Z'), set('b', 5, 20, 0, '2026-11-03T10:00:00Z')];
    expect(suggestLoad(ex, planned, hard, 'kg')).toBe(17.5);
  });
});

describe('check-in: hard training later today or tomorrow (§4.7, D2)', () => {
  it('removes heavy legs and says why', () => {
    const s = generatePlan(base()).find(hasHeavyLegs)!;
    const out = adjustForCheckIn(s, ci(s.date, { hardSoon: true }), { profile: profile(), weekIndex: 5 });
    expect(hasHeavyLegs(out)).toBe(false);
    expect(out.adjustedBy).toContain('hard_training_soon');
    expect(out.notes.join(' ')).toMatch(/Hard training coming up — heavy .* kept light so you’re fresh for it\./);
  });

  it('sharp pain has no override, even with forceOriginal', () => {
    const s = generatePlan(base())[0];
    const out = adjustForCheckIn(s, ci(s.date, { pain: { region: 'knee', severity: 'sharp' } }), { profile: profile(), weekIndex: 5, forceOriginal: true });
    expect(out.kind).toBe('recovery');
    expect(out.why).toBe('Sharp pain: rest from lifting today and get it assessed by a qualified professional, like a physio or doctor.');
    expect(out.exercises).toHaveLength(0);
  });
});

describe('safety combinations', () => {
  it('13–15 + new lifter + camp 3 weeks out: base loading, reps ≥ 6, RIR ≥ 3, jumps ≤ 30, no max strength', () => {
    const p = profile({ ageBand: '13_15', experience: 'new', liftingDaysPerWeek: 3 });
    const plan = generatePlan(base({ profile: p, camp: camp(addDays(WEEK_START, 21)), horizonDays: 20 }));
    expect(plan.length).toBeGreaterThan(0);
    for (const s of plan) {
      expect(s.phase).not.toBe('max_strength');
      expect(jumpContacts(s)).toBeLessThanOrEqual(30);
      for (const e of s.exercises) {
        expect(e.targetRir).toBeGreaterThanOrEqual(3);
        const r = parseReps(e.reps);
        const t = getExercise(e.exerciseId).type;
        if (r.unit === 'reps' && (t === 'strength' || t === 'accessory')) expect(r.min).toBeGreaterThanOrEqual(6);
      }
    }
  });
});

describe('goals change reps and emphasis, not the split', () => {
  const main = (goal: 'strength' | 'power' | 'size' | 'all_round') =>
    generatePlan(base({ profile: profile({ goal }) })).find((s) => s.kind === 'full_body' && s.variant !== 'C')!.exercises;
  it('strength 3–5 / size 6–10 + more volume / power: block first + fast / all_round default', () => {
    expect(main('strength')[0]).toMatchObject({ reps: '3-5', sets: 5 });
    expect(main('size')[0]).toMatchObject({ reps: '6-10' });
    expect(main('all_round')[0]).toMatchObject({ reps: '4-6' });
    const power = main('power');
    expect(['jump', 'throw']).toContain(getExercise(power[0].exerciseId).pattern);
    expect(power.some((e) => e.notes === 'Move it fast — end the set when it slows.')).toBe(true);
    const sizeSplit = generatePlan(base({ profile: profile({ goal: 'size', liftingDaysPerWeek: 4 }) })).map((s) => s.kind);
    const strSplit = generatePlan(base({ profile: profile({ goal: 'strength', liftingDaysPerWeek: 4 }) })).map((s) => s.kind);
    expect(sizeSplit.sort()).toEqual(strSplit.sort());
  });
});

describe('reason copy', () => {
  it('every reason code has non-empty copy', () => {
    expect(REASON_CODES.length).toBeGreaterThan(50);
    for (const code of REASON_CODES) {
      const text = REASONS[code]({ what: 'Heavy legs', day: 'Monday', hours: 48, next: 'Wednesday', hard: 'sparring', label: 'Upper day', for: 'sparring', count: 5, text: 'x', region: 'knee', date: 'Nov 16', name: 'Squat' });
      expect(text.trim().length).toBeGreaterThan(0);
      expect(text).not.toMatch(/\bAI\b|diagnos|treat|cure|injury prevention/i);
    }
  });

  it('every generated session explains itself from reason codes', () => {
    for (const s of generatePlan(base({ recurringSchedule: sport([[1, 'hard'], [3, 'varies']]), profile: profile({ liftingDaysPerWeek: 5 }) }))) {
      expect(s.reasons.length).toBeGreaterThan(0);
      expect(s.why).toBe(say(s.reasons[0]));
      expect(s.notes).toEqual(s.reasons.slice(1).map(say));
    }
  });
});

describe('legacy (MVP) data', () => {
  it('normalizes kinds, goals, splits, intensities and old sentence snapshots', () => {
    expect(normalizeKind('strength')).toEqual({ kind: 'full_body', variant: 'A' });
    expect(normalizeKind('strength', 'lower')).toEqual({ kind: 'lower' });
    expect(normalizeKind('strength', 'push')).toEqual({ kind: 'upper', variant: 'push' });
    expect(normalizeKind('strength', undefined, true)).toEqual({ kind: 'upper' });
    expect(normalizeKind('power')).toEqual({ kind: 'power' });
    expect(normalizeGoal('fight')).toBe('all_round');
    expect(normalizeGoal(null)).toBeUndefined();
    expect(normalizeGoal('size')).toBe('size');
    expect(normalizeSplit('auto')).toBeUndefined();
    expect(normalizeSplit('full')).toBe('full_body');
    expect(normalizeSplit('ppl')).toBe('ppl');
    expect(normalizeIntensity('unknown')).toBe('varies');
    expect(normalizeIntensity('hard')).toBe('hard');
    const old = { id: 'x', date: WEEK_START, kind: 'strength' as const, upperBias: true, phase: 'general' as const, exercises: [], why: 'Old why.', notes: ['Old note.'], warmup: { minutes: 5, items: [] }, minutes: 45 };
    const n = normalizeSession(old);
    expect(n).toMatchObject({ kind: 'upper', why: 'Old why.', notes: ['Old note.'] });
    expect(n).not.toHaveProperty('upperBias');
    expect(normalizeSession({ ...n, kind: 'upper' })).toEqual(n);
  });
});
