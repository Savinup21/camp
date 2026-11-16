import { generateWeek, getExercise, restDayReason, say, weekdayOf } from '../../src/engine';
import {
  combos, dayIntensity, daysToNextHard, explain, hardDayCount, isHeavy, kindMix, lightenForHardWeek, permutations,
  placeSessions, recommendSplit, splitMix,
} from '../../src/engine/schedule';
import { hasHeavyLegs } from '../../src/engine/safety';
import { BOXER, BOXER_SPORT, profile, sport, WEEK_START, WRESTLER, WRESTLER_SPORT } from './fixtures';

const week = (p = BOXER, s = BOXER_SPORT) => generateWeek({ profile: p, sportSessions: s, logs: [], weekStart: WEEK_START });

describe('weekly placement — boxer (hard Tue/Thu/Sat, technical Mon/Wed), 2×/week', () => {
  const sessions = week();

  it('places exactly 2 sessions', () => {
    expect(sessions).toHaveLength(2);
  });

  it('never puts heavy legs on Mon, Tue, Wed, Thu or Sat (on or before a hard day)', () => {
    const banned = [0, 1, 2, 3, 5];
    for (const s of sessions.filter(hasHeavyLegs)) expect(banned).not.toContain(weekdayOf(s.date));
    for (const s of sessions.filter(hasHeavyLegs)) {
      const d = weekdayOf(s.date);
      expect(dayIntensity(BOXER_SPORT, d)).not.toBe('hard');
      expect(dayIntensity(BOXER_SPORT, (d + 1) % 7)).not.toBe('hard');
    }
  });

  it('2 days → full body A/B; only one can be heavy here, the other keeps its kind with the blocked groups light', () => {
    const heavy = sessions.find(hasHeavyLegs)!;
    expect(heavy.kind).toBe('full_body');
    expect(heavy.why).toBe('Heavy legs on Sunday — 48h before Tuesday sparring.');
    const other = sessions.find((s) => s !== heavy)!;
    expect(other.kind).toBe('full_body'); // fatigue groups §5a.4: never downgraded
    expect(other.adjustedBy).toContain('schedule_conflict');
    expect(other.notes.join(' ')).toMatch(/light today — fresh for \w+day’s sparring\./);
  });
});

describe('weekly placement — wrestler with 5 hard days', () => {
  const sessions = week(WRESTLER, WRESTLER_SPORT);

  it('keeps the 3 lifting days asked for (§4.2) …', () => {
    expect(WRESTLER.liftingDaysPerWeek).toBe(3);
    expect(sessions).toHaveLength(3);
  });

  it('… but all but 2 are light, with a reason', () => {
    expect(sessions.filter(hasHeavyLegs).length).toBeLessThanOrEqual(2);
    const light = sessions.find((s) => s.adjustedBy?.includes('many_hard_days'))!;
    expect(['upper', 'power', 'recovery']).toContain(light.kind);
    expect(light.notes.join(' ')).toMatch(/5 hard days this week — only 2 lifts go heavy/);
  });

  it('uses hard-sport language for wrestling', () => {
    expect(sessions.map((s) => s.why).join(' ')).toMatch(/live wrestling/i);
  });
});

describe('placement rules', () => {
  it('keeps 48h between heavy-leg sessions and spreads 3 days out', () => {
    const sessions = week(profile({ liftingDaysPerWeek: 3 }), []);
    expect(sessions).toHaveLength(3);
    const days = sessions.map((s) => weekdayOf(s.date));
    for (let i = 1; i < days.length; i++) expect(days[i] - days[i - 1]).toBeGreaterThanOrEqual(2);
    expect(sessions.find(hasHeavyLegs)?.why).toMatch(/no fight training that day/);
    expect(sessions.some((s) => s.kind === 'full_body' && s.variant === 'C')).toBe(true);
  });

  it('prefers free days, then technical, then moderate', () => {
    const s = sport([[0, 'moderate'], [1, 'moderate'], [2, 'technical'], [3, 'moderate'], [4, 'moderate'], [5, 'moderate']]);
    expect(week(profile(), s).map((x) => weekdayOf(x.date)).sort()).toEqual([2, 6]);
  });

  it('only shares a day with hard training when there are no other days', () => {
    const s = sport([[0, 'hard', 'am'], [1, 'hard', 'am'], [2, 'hard', 'am'], [3, 'hard', 'am']]);
    const three = week(profile({ liftingDaysPerWeek: 3 }), s).map((x) => weekdayOf(x.date));
    three.forEach((d) => expect([4, 5, 6]).toContain(d));
    const five = week(profile({ liftingDaysPerWeek: 5 }), s);
    expect(five).toHaveLength(5);
    expect(five.filter((x) => weekdayOf(x.date) <= 3).length).toBe(2); // forced onto hard days
  });

  it('never plans lifting before marked evening hard training if there is any other day', () => {
    const s = sport([[0, 'hard', 'pm'], [1, 'hard', 'am']]);
    const days = week(profile({ liftingDaysPerWeek: 6 }), s).map((x) => weekdayOf(x.date));
    expect(days).not.toContain(0);
  });

  it('adds same-day timing notes, and "never before" for hard days', () => {
    const allHardButTwo = sport([[0, 'technical'], [1, 'hard'], [2, 'technical'], [3, 'hard'], [4, 'technical'], [5, 'hard'], [6, 'technical']]);
    for (const s of week(profile(), allHardButTwo)) expect(s.notes).toContain('Lift after skill work, or at least 6 hours apart.');
    const p = placeSessions(sport([[0, 'hard'], [1, 'hard'], [2, 'hard'], [3, 'hard'], [4, 'hard'], [5, 'hard'], [6, 'hard']]), profile(), 'general');
    expect(p.every((x) => x.notes.some((n) => say(n) === 'Hard session today — lift after it, never before.'))).toBe(true);
  });

  it('no clean slot: keeps the kind, makes the blocked groups light, and says so (fatigue groups §5a.4)', () => {
    const sessions = week(profile(), sport([[0, 'hard'], [2, 'hard'], [4, 'hard'], [6, 'hard']]));
    expect(sessions.filter(hasHeavyLegs)).toHaveLength(0);
    const conflicted = sessions.find((x) => x.adjustedBy?.includes('schedule_conflict'));
    expect(conflicted?.kind).toBe('full_body');
    expect(conflicted?.notes.join(' ')).toMatch(/light today/);
  });

  it('a 2nd lower day with no clean slot stays a lower day with light legs (fatigue groups §5a.4)', () => {
    const s = sport([[1, 'hard'], [3, 'hard'], [5, 'hard']]);
    const w = week(profile({ liftingDaysPerWeek: 4 }), s);
    expect(w.filter((x) => x.kind === 'lower')).toHaveLength(2);
    expect(w.some((x) => x.kind === 'lower_light')).toBe(false);
    expect(w.filter(hasHeavyLegs).length).toBeLessThanOrEqual(1);
    const light = w.find((x) => x.kind === 'lower' && !hasHeavyLegs(x))!;
    expect(light.notes.join(' ')).toMatch(/Heavy legs.* light today/);
  });

  it('plans nothing before the chosen start date', () => {
    const p = profile({ liftingDaysPerWeek: 3 });
    expect(generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: WEEK_START, planStartDate: WEEK_START })).toHaveLength(3);
    // Starting mid-week: the remaining days are planned (sessions fit into what's left), nothing before the start.
    const midweek = generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: WEEK_START, planStartDate: '2026-11-12' });
    midweek.forEach((s) => expect(s.date >= '2026-11-12').toBe(true));
    expect(generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: WEEK_START, planStartDate: '2026-11-15' })).toHaveLength(1);
    expect(generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: WEEK_START, planStartDate: '2026-11-16' })).toEqual([]);
  });

  it('breaks ties on the earlier weekday', () => {
    expect(week(profile(), []).map((x) => weekdayOf(x.date))).toEqual([0, 2]);
  });

  it('fills every session with exercises that exist', () => {
    for (const s of week()) {
      expect(s.exercises.length).toBeGreaterThan(0);
      s.exercises.forEach((e) => expect(() => getExercise(e.exerciseId)).not.toThrow());
    }
  });
});

describe('split recommendation (§4.3)', () => {
  it('follows the table, with a reason, for every goal', () => {
    for (const goal of ['strength', 'power', 'size', 'all_round'] as const) {
      expect([2, 3, 4, 5, 6].map((d) => recommendSplit(goal, d).split)).toEqual(['full_body', 'full_body', 'upper_lower', 'upper_lower', 'upper_lower']);
    }
    expect(say(recommendSplit('size', 4).reason)).toMatch(/Upper \/ lower/);
    expect(recommendSplit('size', 9).split).toBe('upper_lower');
  });

  it('split shapes', () => {
    const kinds = (sp: Parameters<typeof splitMix>[0], d: Parameters<typeof splitMix>[1]) => splitMix(sp, d).map((x) => `${x.kind}${x.variant ? `:${x.variant}` : ''}`);
    expect(kinds('full_body', 2)).toEqual(['full_body:A', 'full_body:B']);
    expect(kinds('full_body', 3)).toEqual(['full_body:A', 'full_body:B', 'full_body:C']);
    expect(kinds('upper_lower', 4)).toEqual(['upper', 'lower', 'upper', 'lower']);
    expect(kinds('upper_lower', 5)).toEqual(['upper', 'lower', 'power', 'upper', 'lower_light']);
    expect(kinds('upper_lower', 6)).toEqual(['upper', 'lower', 'power', 'upper', 'lower_light', 'recovery']);
    expect(kinds('ppl', 3)).toEqual(['lower', 'upper:push', 'upper:pull']);
  });

  it('heavy = full body A/B and lower', () => {
    expect(isHeavy({ kind: 'full_body', variant: 'A' })).toBe(true);
    expect(isHeavy({ kind: 'full_body', variant: 'C' })).toBe(false);
    expect(isHeavy({ kind: 'lower' })).toBe(true);
    expect(isHeavy({ kind: 'lower_light' })).toBe(false);
  });
});

describe('schedule helpers', () => {
  it('combos and permutations are complete and deduped', () => {
    expect(combos(3)).toHaveLength(35);
    expect(combos(6)).toHaveLength(7);
    expect(permutations([1, 2, 3])).toHaveLength(6);
    expect(permutations(['a', 'a', 'b'])).toHaveLength(3);
  });

  it('dayIntensity takes the hardest session of the day', () => {
    const s = sport([[0, 'technical'], [0, 'hard'], [0, 'moderate']]);
    expect(dayIntensity(s, 0)).toBe('hard');
    expect(dayIntensity(s, 1)).toBe('none');
    expect(hardDayCount(s)).toBe(1);
  });

  it('kindMix: camp phases override the split; 5+ hard days lighten all but 2', () => {
    expect(kindMix('base', 3, {}).map((x) => x.kind)).toEqual(['full_body', 'strength_endurance', 'upper']);
    expect(kindMix('taper', 4, {}).map((x) => x.kind)).toEqual(['power', 'upper', 'recovery', 'recovery']);
    const l = lightenForHardWeek(kindMix('general', 4, {}), 5);
    expect(l.mix.map((x) => x.kind)).toEqual(['upper', 'lower', 'upper', 'upper']);
    expect(l.lightened).toEqual([false, false, false, true]);
    expect(lightenForHardWeek(kindMix('general', 4, {}), 4).lightened.every((x) => !x)).toBe(true);
  });

  it('explains every kind in one sentence', () => {
    const p = profile({ sport: 'bjj' });
    const s = sport([[3, 'hard'], [1, 'technical'], [5, 'varies']]);
    const e = (d: 0 | 1 | 2 | 4 | 5 | 6, slot: Parameters<typeof explain>[1]) => say(explain(d, slot, s, p));
    expect(e(2, { kind: 'power' })).toBe('Hard rolling tomorrow — keeping legs light today.');
    expect(e(0, { kind: 'power' })).toMatch(/fresh legs/);
    expect(e(1, { kind: 'power' })).toMatch(/after skill work/);
    expect(e(5, { kind: 'power' })).toMatch(/around training/);
    expect(e(0, { kind: 'upper' })).toMatch(/Upper day/);
    expect(e(0, { kind: 'upper', variant: 'push' })).toMatch(/Push day/);
    expect(e(0, { kind: 'full_body', variant: 'C' })).toMatch(/power first/);
    expect(e(0, { kind: 'lower_light' })).toMatch(/Light legs/);
    expect(e(0, { kind: 'strength_endurance' })).toMatch(/work capacity/);
    expect(e(0, { kind: 'recovery' })).toMatch(/Recovery/);
    expect(say(explain(0, { kind: 'lower' }, [], p))).toMatch(/Leg day on Monday — no fight training/);
    expect(say(explain(0, { kind: 'lower' }, sport([[0, 'varies']]), p))).toMatch(/check in that day/);
    expect(daysToNextHard(3, s)).toBe(7);
    expect(daysToNextHard(3, [])).toBeUndefined();
  });

  it('restDayReason explains days off', () => {
    expect(say(restDayReason(1, BOXER_SPORT, BOXER))).toMatch(/Hard sparring today/);
    expect(say(restDayReason(0, BOXER_SPORT, BOXER))).toMatch(/Sparring tomorrow/);
    expect(say(restDayReason(4, sport([[4, 'technical']]), BOXER))).toMatch(/Skill work/);
    expect(say(restDayReason(4, sport([[4, 'varies']]), BOXER))).toMatch(/Fight training today/);
    expect(say(restDayReason(4, [], BOXER))).toMatch(/Rest day/);
  });
});

describe('permutations (optimised) keep the original order — tie-breaks depend on it', () => {
  const naive = <T,>(items: readonly T[]): T[][] => {
    if (items.length <= 1) return [[...items]];
    const out: T[][] = [];
    const seen = new Set<string>();
    items.forEach((item, i) => {
      for (const rest of naive([...items.slice(0, i), ...items.slice(i + 1)])) {
        const p = [item, ...rest];
        const k = JSON.stringify(p);
        if (!seen.has(k)) { seen.add(k); out.push(p); }
      }
    });
    return out;
  };
  it.each([[['U', 'L', 'P', 'U', 'LL', 'R']], [['A', 'A', 'B', 'B']], [['x']], [[]], [[{ k: 1 }, { k: 2 }, { k: 1 }]]])('%j', (items: unknown[]) => {
    expect(permutations(items)).toEqual(naive(items));
  });
});

describe('heavy_before_hard states real hours (lift assumed 18:00)', () => {
  const FA = { kind: 'full_body' as const, variant: 'A' as const };
  it('hard morning three days later is 61 hours, not 72', () => {
    expect(explain(0, FA, sport([[3, 'hard', 'am']]), profile()).params).toMatchObject({ hours: 61, next: 'Thursday' });
  });
  it('hard evening two days later is 48 hours', () => {
    expect(explain(0, FA, sport([[2, 'hard', 'pm']]), profile()).params).toMatchObject({ hours: 48, next: 'Wednesday' });
  });
  it('am and pm hard the same day: measured to the earlier one', () => {
    expect(explain(0, FA, sport([[3, 'hard', 'pm'], [3, 'hard', 'am']]), profile()).params).toMatchObject({ hours: 61 });
  });
});
