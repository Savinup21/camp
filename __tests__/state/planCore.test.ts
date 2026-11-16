import { addDays, getExercise, type CheckIn } from '../../src/engine';
import { effectiveMode, futurePlan, isFreeWeek, planWeek, readinessOf, type PlanData } from '../../src/state/planCore';
import { heavyGroups, SPORT_NEEDS } from '../../src/engine/groups';
import { BOXER, BOXER_SPORT, camp, WEEK_START } from '../engine/fixtures';

const base: PlanData = {
  profile: { ...BOXER, planStartDate: WEEK_START }, sport: BOXER_SPORT, camp: null, overrides: [], logs: [], checkIns: [], forceOriginal: [],
};
const plain = planWeek(base, WEEK_START)!;
const strength = plain.sessions.find((s) => s.kind === 'full_body')!;
const check = (over: Partial<CheckIn>): CheckIn => ({
  id: 'c', date: strength.date, hardSportLast24h: false, soreness: 2, energy: 3, pain: null, ...over,
});

describe('planWeek with check-ins', () => {
  it('no check-in → engine plan untouched, no originals', () => {
    expect(plain.originals).toEqual({});
    expect(planWeek({ ...base, profile: null }, WEEK_START)).toBeNull();
  });

  it('green check-in → unchanged', () => {
    const w = planWeek({ ...base, checkIns: [check({})] }, WEEK_START)!;
    expect(w.sessions).toEqual(plain.sessions);
    expect(w.originals).toEqual({});
  });

  it('red check-in → recovery, keeps id, original kept for "do it anyway"', () => {
    const c = check({ hardSportLast24h: true, soreness: 5 });
    expect(readinessOf(c)).toBe('red');
    const w = planWeek({ ...base, checkIns: [c] }, WEEK_START)!;
    const s = w.sessions.find((x) => x.id === strength.id)!;
    expect(s.kind).toBe('recovery');
    expect(w.originals[strength.id]).toEqual(strength);
  });

  it('red + forceOriginal → original session back (safety still applied)', () => {
    const c = check({ hardSportLast24h: true, soreness: 5 });
    const w = planWeek({ ...base, checkIns: [c], forceOriginal: [strength.date] }, WEEK_START)!;
    expect(w.sessions.find((x) => x.id === strength.id)!.kind).toBe('full_body');
  });

  it('mild shoulder pain → nothing loads the shoulder that day only', () => {
    const w = planWeek({ ...base, checkIns: [check({ pain: { region: 'shoulder', severity: 'mild' } })] }, WEEK_START)!;
    w.sessions.find((x) => x.id === strength.id)!.exercises
      .forEach((e) => expect(getExercise(e.exerciseId).regions).not.toContain('shoulder'));
    const other = w.sessions.find((x) => x.id !== strength.id)!;
    expect(other).toEqual(plain.sessions.find((x) => x.id === other.id));
  });

  // After the free week (plan started a week earlier), free keeps the safety adjustments only.
  const week2: PlanData = { ...base, profile: { ...BOXER, planStartDate: addDays(WEEK_START, -7) } };
  const plain2 = planWeek(week2, WEEK_START)!;
  const lift2 = plain2.sessions.find((s) => s.date === strength.date) ?? plain2.sessions.find((s) => s.kind === 'full_body')!;
  const check2 = (over: Partial<CheckIn>): CheckIn => ({ ...check(over), date: lift2.date });

  it('free tier after week 1: amber is not adjusted, but pain and red always are', () => {
    const amber = check2({ hardSportLast24h: true });
    expect(readinessOf(amber)).toBe('amber');
    expect(planWeek({ ...week2, checkIns: [amber] }, WEEK_START, 'safety')!.sessions).toEqual(plain2.sessions);
    expect(planWeek({ ...week2, checkIns: [amber] }, WEEK_START, 'full')!.sessions).not.toEqual(plain2.sessions);

    const red = check2({ hardSportLast24h: true, soreness: 5 });
    expect(planWeek({ ...week2, checkIns: [red] }, WEEK_START, 'safety')!.sessions.find((x) => x.id === lift2.id)!.kind).toBe('recovery');

    const sharp = check2({ pain: { region: 'knee', severity: 'sharp' } });
    const s = planWeek({ ...week2, checkIns: [sharp] }, WEEK_START, 'safety')!.sessions.find((x) => x.id === lift2.id)!;
    expect(s.adjustedBy).toContain('sharp_pain');
  });

  it('free tier after week 1 still protects fight training (lifting first / after hard)', () => {
    // A session that still carries heavy work the sport needs (the planner may already have kept others light).
    const heavyLift = plain2.sessions.find((s) => heavyGroups(s).some((g) => SPORT_NEEDS.boxing.includes(g)))!;
    const on = (over: Partial<CheckIn>): CheckIn => ({ ...check(over), date: heavyLift.date });
    const before = on({ training: 'before' });
    const s = planWeek({ ...week2, checkIns: [before] }, WEEK_START, 'safety')!.sessions.find((x) => x.id === heavyLift.id)!;
    expect(s.adjustedBy).toContain('lift_before_training');
    // amber + lifting first on free: protection yes, amber fine-tuning no
    const amberBefore = on({ training: 'before', soreness: 5 });
    const f = planWeek({ ...week2, checkIns: [amberBefore] }, WEEK_START, 'safety')!.sessions.find((x) => x.id === heavyLift.id)!;
    expect(f.adjustedBy).toContain('lift_before_training');
    expect(f.adjustedBy).not.toContain('low_readiness');
  });

  it('free week shows every adjustment, amber included (spec §4)', () => {
    const amber = check({ hardSportLast24h: true });
    const free = planWeek({ ...base, checkIns: [amber] }, WEEK_START, 'safety')!;
    expect(free.sessions).toEqual(planWeek({ ...base, checkIns: [amber] }, WEEK_START, 'full')!.sessions);
    expect(free.sessions).not.toEqual(plain.sessions);
    expect(effectiveMode('safety', base.profile!, WEEK_START)).toBe('full');
    expect(effectiveMode('safety', base.profile!, addDays(WEEK_START, 7))).toBe('safety');
    expect(effectiveMode('full', base.profile!, addDays(WEEK_START, 7))).toBe('full');
  });

  it('first plan week is free, later weeks are not', () => {
    const p = { planStartDate: '2026-11-11' };
    expect(isFreeWeek(p, '2026-11-09')).toBe(true);
    expect(isFreeWeek(p, '2026-11-16')).toBe(false);
  });

  it('week overrides change that week only and are flagged', () => {
    const w = planWeek({ ...base, overrides: [{ id: 'o', weekStart: WEEK_START, op: 'replace_week', sessions: [] }] }, WEEK_START)!;
    expect(w.overridden).toBe(true);
    expect(w.sport).toEqual([]);
    const moved = planWeek({ ...base, overrides: [{ id: 'm', weekStart: WEEK_START, op: 'drop', sportSessionId: BOXER_SPORT[1].id }] }, WEEK_START)!;
    expect(moved.sport).toHaveLength(BOXER_SPORT.length - 1);
    expect(planWeek({ ...base, overrides: moved.overridden ? [{ id: 'm', weekStart: '2026-11-16', op: 'drop', sportSessionId: BOXER_SPORT[1].id }] : [] }, WEEK_START)!.overridden).toBe(false);
  });

  it('camp is passed through to the engine', () => {
    const w = planWeek({ ...base, camp: camp('2026-12-14') }, WEEK_START)!;
    expect(w.sessions.every((s) => s.phase === 'max_strength')).toBe(true);
  });
});

describe('logged history is immutable', () => {
  const today = addDays(WEEK_START, 3);
  const first = plain.sessions[0];
  const run = { id: first.id, date: first.date, status: 'finished' as const, plan: first };

  it('past days show the frozen run, not a regenerated plan — even after the profile changes', () => {
    const changed = { ...base, profile: { ...base.profile!, liftingDaysPerWeek: 2 as const, equipment: ['bodyweight' as const] }, runs: [run] };
    const w = planWeek(changed, WEEK_START, 'full', today)!;
    expect(w.sessions.find((s) => s.id === first.id)).toEqual(first);
    expect(w.status[first.id]).toBe('done');
  });

  it('a past planned day with no run is shown as missed; nothing new is planned before today', () => {
    const stored = plain.sessions.filter((s) => s.date < today);
    const w = planWeek({ ...base, stored }, WEEK_START, 'full', today)!;
    for (const s of stored) expect(w.status[s.id]).toBe('missed');
    expect(w.sessions.filter((s) => s.date < today).map((s) => s.id)).toEqual(stored.map((s) => s.id));
  });

  it('a started session today stays as started, and nothing else is planned that day', () => {
    const t = plain.sessions[1];
    const w = planWeek({ ...base, runs: [{ id: t.id, date: t.date, status: 'started', plan: t }] }, WEEK_START, 'full', t.date)!;
    expect(w.sessions.filter((s) => s.date === t.date)).toEqual([t]);
    expect(w.status[t.id]).toBe('started');
  });

  it('futurePlan never includes days with a run, and is deterministic', () => {
    const data = { ...base, runs: [run] };
    const a = futurePlan(data, first.date);
    expect(a.some((s) => s.date === first.date)).toBe(false);
    expect(futurePlan(data, first.date)).toEqual(a);
    expect(futurePlan({ ...base, profile: null }, today)).toEqual([]);
  });
});
