// Onboarding reveal (shadow brief §5): which case applies, what each beat says, and that it never invents
// a conflict or claims a fix that wasn't made.
import { generateWeek, say, type PriorLiftingDay, type Profile, type Sport, type SportSession } from '../../src/engine';
import { SESSION_WORD } from '../../src/engine/copy';
import { SPORT_NEEDS } from '../../src/engine/groups';
import { groupsWithoutCleanDay } from '../../src/engine/schedule';
import { buildReveal, CAMP_ADDS, revealHeadline, revealShownProps, shadowA11y } from '../../src/state/reveal';
import { BOXER_SPORT, profile, sport, WEEK_START } from '../engine/fixtures';

const campWeek = (p: Profile, s: SportSession[]) => generateWeek({ profile: p, sportSessions: s, logs: [], weekStart: WEEK_START, planStartDate: WEEK_START });
const reveal = (prior: PriorLiftingDay[] | null, s: SportSession[] = BOXER_SPORT, p: Profile = profile()) =>
  buildReveal({ prior, campWeek: campWeek(p, s), sportSessions: s, sport: p.sport, weekStart: WEEK_START });

// Boxer: technical Mon/Wed, hard Tue/Thu/Sat evenings.
const SIX_HARD = sport([[0, 'hard'], [1, 'hard'], [2, 'hard'], [3, 'hard'], [4, 'hard'], [5, 'hard'], [6, 'technical']]);

describe('case: skipped / does not lift', () => {
  it.each([[null], [[]]])('prior %j → no comparison at all', (prior) => {
    const r = reveal(prior);
    expect(r.case).toBe('skipped');
    expect(r.before).toBeNull();
    expect(r.reason).toBeNull();
  });

  it('no hard sessions at all → nothing honest to compare, so skipped', () => {
    const r = reveal([{ day: 0, type: 'legs', heavy: true }], sport([[1, 'technical'], [3, 'moderate']]));
    expect(r.case).toBe('skipped');
  });
});

describe('case: their week is already clean', () => {
  // Sunday heavy legs → Tuesday 18:00 is exactly 48h. Nothing shadowed.
  const r = reveal([{ day: 6, type: 'legs', heavy: true }, { day: 2, type: 'full', heavy: false }]);

  it('shows zero, honestly, with shadow_clear', () => {
    expect(r.case).toBe('clean');
    expect(r.before?.hardSessionsShadowed).toBe(0);
    expect(r.before?.hardSessionsTotal).toBe(3);
    expect(r.reason).toEqual({ code: 'shadow_clear', params: { session: 'sparring' } });
  });

  it('beat two lists what Camp adds instead — never a fake fix', () => {
    expect(r.adds).toEqual(CAMP_ADDS);
    expect(r.reason?.code).not.toBe('shadow_moved');
  });
});

describe('case: Camp moves the leg day', () => {
  // Heavy Monday → Tuesday sparring (24h); heavy Wednesday → Thursday sparring (24h).
  const r = reveal([{ day: 0, type: 'legs', heavy: true }, { day: 2, type: 'legs', heavy: true }, { day: 4, type: 'full', heavy: false }]);

  it('before: 2 of 3 hard sessions shadowed', () => {
    expect([r.before?.hardSessionsShadowed, r.before?.hardSessionsTotal]).toEqual([2, 3]);
  });

  it('after: none, and the reason names the day Camp actually used', () => {
    expect(r.case).toBe('moved');
    expect(r.after.hardSessionsShadowed).toBe(0);
    const campHeavy = r.afterLifts.filter((l) => l.heavy.includes('legs') && l.date >= WEEK_START);
    expect(campHeavy.length).toBeGreaterThan(0);
    expect(r.reason).toEqual({ code: 'shadow_moved', params: { what: 'heavy legs and pressing', day: 'Sunday', session: 'sparring' } });
    expect(campHeavy.map((l) => l.date)).toContain('2026-11-15');
  });
});

describe('case: no clean slot exists', () => {
  const r = reveal([{ day: 0, type: 'legs', heavy: true }, { day: 3, type: 'legs', heavy: true }], SIX_HARD, profile({ liftingDaysPerWeek: 3 }));

  it('a 6-hard-day schedule has no clean slot', () => {
    expect(groupsWithoutCleanDay(SIX_HARD, SPORT_NEEDS.boxing)).toEqual(['legs', 'press']);
  });

  it('says so with shadow_none_possible — never shadow_moved', () => {
    expect(r.case).toBe('no_slot');
    expect(r.reason).toEqual({ code: 'shadow_none_possible', params: { session: 'sparring' } });
  });
});

describe('case: Camp has no heavy legs at all (safety / equipment)', () => {
  it('bodyweight-only: the conflict is gone because heavy legs are gone — shadow_removed, not "moved"', () => {
    const r = reveal([{ day: 0, type: 'legs', heavy: true }], BOXER_SPORT, profile({ equipment: ['bodyweight'] }));
    expect(r.case).toBe('removed');
    expect(r.reason).toEqual({ code: 'shadow_removed', params: { session: 'sparring' } });
  });
});

describe('recurring week: wraps both sides the same way', () => {
  it('their Sunday leg day shadows their own Monday', () => {
    const r = reveal([{ day: 6, type: 'legs', heavy: true }], sport([[0, 'hard', 'am'], [3, 'hard']]));
    expect(r.before?.hardSessionsShadowed).toBe(1);
  });

  it('Camp’s Sunday heavy session is carried into the Monday lookback too', () => {
    const r = reveal([{ day: 0, type: 'legs', heavy: true }]);
    expect(r.afterLifts.some((l) => l.date === '2026-11-08' && l.heavy.includes('legs'))).toBe(true);
  });
});

describe('copy', () => {
  const SPORTS: Sport[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];

  it('headline: exact count, the athlete’s own word', () => {
    expect(revealHeadline(2, 3, 'boxing')).toBe('In 2 of your 3 hard sparring sessions, you arrive under a shadow.');
    expect(revealHeadline(1, 1, 'bjj')).toBe('In 1 of your 1 hard rolling session, you arrive under a shadow.');
    expect(revealHeadline(0, 4, 'wrestling')).toBe('In 0 of your 4 hard wrestling sessions, you arrive under a shadow.');
    for (const sp of SPORTS) expect(revealHeadline(1, 2, sp)).toContain(SESSION_WORD[sp]);
  });

  it('VoiceOver: day, intensity, session, and where the shadow comes from', () => {
    const r = reveal([{ day: 0, type: 'legs', heavy: true }, { day: 2, type: 'legs', heavy: true }]);
    const c = r.before!.conflicts.find((x) => x.date === '2026-11-12')!;
    expect(shadowA11y(c, r.beforeLifts, 'boxing')).toBe('Thursday hard sparring, arriving under a shadow from Wednesday’s heavy legs');
  });

  it('VoiceOver for a same-day, order-unknown warning says so', () => {
    const r = reveal([{ day: 1, type: 'legs', heavy: true }]);
    const c = r.before!.conflicts.find((x) => x.date === '2026-11-10')!;
    expect(c.orderUnknown).toBe(true);
    expect(shadowA11y(c, r.beforeLifts, 'boxing')).toBe('Tuesday hard sparring, same day as heavy legs — fine if you lift after it');
  });

  it('every reason line renders', () => {
    for (const prior of [[{ day: 6 as const, type: 'legs' as const, heavy: true }], [{ day: 0 as const, type: 'legs' as const, heavy: true }]]) {
      const r = reveal(prior);
      expect(say(r.reason!).length).toBeGreaterThan(10);
    }
  });
});

describe('Maestro fixture (.maestro/11_shadow_reveal.yaml)', () => {
  // Boxer, hard Tue + Thu evenings, intermediate, full gym, 3 days × 45 min; lifts Mon (legs, heavy) + Wed (push, heavy).
  it('is the "moved" case: 2 of 2 → 0 of 2', () => {
    const tueThu = sport([[1, 'hard'], [3, 'hard']]);
    const r = reveal([{ day: 0, type: 'legs', heavy: true }, { day: 2, type: 'push', heavy: true }], tueThu, profile({ liftingDaysPerWeek: 3, sessionMinutes: 45 }));
    expect(r.before?.conflicts.map((c) => c.groups)).toEqual([['legs'], ['press']]);
    expect(r.case).toBe('moved');
    expect([r.before?.hardSessionsShadowed, r.before?.hardSessionsTotal, r.after.hardSessionsShadowed]).toEqual([2, 2, 0]);
    expect(revealHeadline(2, 2, 'boxing')).toBe('In 2 of your 2 hard sparring sessions, you arrive under a shadow.');
    expect(say(r.reason!)).toMatch(/^Moved heavy .+ to \w+day so it clears sparring\.$/);
  });
});

describe('analytics: reveal_shown', () => {
  it('with a prior schedule: before/after counts and the case', () => {
    expect(revealShownProps(reveal([{ day: 0, type: 'legs', heavy: true }, { day: 2, type: 'legs', heavy: true }])))
      .toEqual({ hadPrior: true, shadowedBefore: 2, shadowedAfter: 0, totalHard: 3, case: 'moved' });
  });
  it('without one: shadowedBefore is null, never a fake 0 (keeps the premise view honest)', () => {
    expect(revealShownProps(reveal(null))).toEqual({ hadPrior: false, shadowedBefore: null, shadowedAfter: 0, totalHard: 3, case: 'skipped' });
  });
});

describe('determinism', () => {
  it('same inputs → identical reveal', () => {
    const prior: PriorLiftingDay[] = [{ day: 0, type: 'legs', heavy: true }, { day: 2, type: 'legs', heavy: true }];
    expect(reveal(prior)).toEqual(reveal(prior));
  });
});

describe('day types (fatigue groups §3.7)', () => {
  const thu = sport([[3, 'hard']]);

  it('a heavy push day before sparring is shadowed through pressing, and Camp moves it', () => {
    const r = reveal([{ day: 2, type: 'push', heavy: true }], thu);
    expect(r.before?.conflicts[0].groups).toEqual(['press']);
    expect(r.case).toBe('moved');
  });

  it('the same push day NOT marked heavy is clean — never invent a conflict', () => {
    expect(reveal([{ day: 2, type: 'push', heavy: false }], thu).case).toBe('clean');
  });

  it('a grappler’s heavy push day doesn’t shadow rolling (jiu-jitsu doesn’t need pressing fresh)', () => {
    expect(reveal([{ day: 2, type: 'push', heavy: true }], thu, profile({ sport: 'bjj' })).case).toBe('clean');
  });
});
