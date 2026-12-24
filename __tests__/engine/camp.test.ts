import { fill } from '../../src/sports/tokens';
import {
  addDays, campPhase, campStatus, daysBetween, generateWeek, getExercise, phaseForDaysOut, phaseTimeline,
  type Experience, type AgeBand, type Phase,
} from '../../src/engine';
import { MSG } from '../../src/engine/copy';
import { isLoaded } from '../../src/engine/select';
import { BOXER_SPORT, camp, profile, sport, WEEK_START } from './fixtures';

describe('campPhase by weeks out', () => {
  const event = '2027-03-01';
  const at = (daysOut: number, opts = {}) => campPhase(camp(event), addDays(event, -daysOut), opts);

  it.each<[number, Phase]>([
    [120, 'general'], [85, 'general'], [84, 'base'], [50, 'base'], [49, 'max_strength'], [22, 'max_strength'],
    [21, 'power'], [8, 'power'], [7, 'taper'], [4, 'taper'], [3, 'fight_week'], [0, 'fight_week'], [-1, 'recovery'], [-7, 'recovery'], [-8, 'general'],
  ])('%i days out → %s', (daysOut, phase) => {
    expect(at(daysOut)).toBe(phase);
  });

  it('new lifters and under-16s skip max strength (base instead)', () => {
    expect(at(30, { experience: 'new' })).toBe('base');
    expect(at(30, { ageBand: '13_15' })).toBe('base');
    expect(at(30, { ageBand: '16_17' })).toBe('max_strength');
  });

  it('inactive or missing camp → general', () => {
    expect(campPhase(camp(event, WEEK_START, false), addDays(event, -10))).toBe('general');
    expect(campStatus(undefined, WEEK_START).phase).toBe('general');
  });

  it('flags the post-event recovery week', () => {
    expect(campStatus(camp(event), addDays(event, 3)).postEventRecovery).toBe(true);
    expect(campStatus(camp(event), addDays(event, 8)).postEventRecovery).toBe(false);
    expect(campStatus(camp(event), addDays(event, -100)).inCamp).toBe(false);
    expect(campStatus(camp(event), addDays(event, -20)).inCamp).toBe(true);
  });
});

describe('camp created 6 weeks out', () => {
  const event = addDays(WEEK_START, 42);
  const c = camp(event);

  it('compresses from the front: no base, shorter max strength, taper + fight week kept', () => {
    const phases = phaseTimeline(c).map((s) => s.phase);
    expect(phases).toEqual(['max_strength', 'power', 'taper', 'fight_week']);
    const t = phaseTimeline(c);
    expect(t[t.length - 1].end).toBe(event);
    expect(t.find((s) => s.phase === 'taper')?.days).toBe(4);
    expect(t.find((s) => s.phase === 'fight_week')?.days).toBe(4);
  });

  it('new lifter: base → power → taper → fight week', () => {
    expect(phaseTimeline(c, { experience: 'new' }).map((s) => s.phase)).toEqual(['base', 'power', 'taper', 'fight_week']);
  });

  it('a camp 2 weeks out still has power, taper and fight week', () => {
    expect(phaseTimeline(camp(addDays(WEEK_START, 14))).map((s) => s.phase)).toEqual(['power', 'taper', 'fight_week']);
  });

  it('a long camp shows general → base → … in order', () => {
    const t = phaseTimeline(camp(addDays(WEEK_START, 100)));
    expect(t.map((s) => s.phase)).toEqual(['general', 'base', 'max_strength', 'power', 'taper', 'fight_week']);
  });
});

describe('camp-driven sessions', () => {
  const p = profile({ liftingDaysPerWeek: 3 });
  const gen = (eventOffset: number, weekStart = WEEK_START, prof = p) =>
    generateWeek({ profile: prof, sportSessions: [], camp: camp(addDays(WEEK_START, eventOffset)), logs: [], weekStart });

  it('max strength phase: heavier main lift (3-5 @ RIR 1)', () => {
    const s = gen(35).find((x) => x.kind === 'full_body');
    expect(s?.phase).toBe('max_strength');
    expect(s?.exercises[0]).toMatchObject({ reps: '3-5', targetRir: 1 });
  });

  it('power phase leads with power sessions and cuts strength volume', () => {
    const sessions = gen(16);
    expect(sessions.filter((s) => s.kind === 'power').length).toBe(2);
    const strength = sessions.find((s) => s.kind === 'full_body');
    expect(strength?.notes.join(' ')).toMatch(/down 30%/);
  });

  it('base phase includes strength-endurance', () => {
    expect(gen(70).some((s) => s.kind === 'strength_endurance' && s.phase === 'base')).toBe(true);
  });

  it('fight week: primers then 10-minute mobility only, nothing loaded', () => {
    const event = addDays(WEEK_START, 3); // Thursday
    const sessions = generateWeek({ profile: profile({ liftingDaysPerWeek: 3 }), sportSessions: [], camp: camp(event), logs: [], weekStart: WEEK_START });
    for (const s of sessions) {
      const out = daysBetween(s.date, event);
      if (out >= 0 && out <= 3) {
        expect(s.kind).toBe('recovery');
        s.exercises.forEach((e) => expect(isLoaded(getExercise(e.exerciseId))).toBe(false));
      }
      if (out === 0 || out === 1) {
        expect(s.minutes).toBe(10);
        expect(s.why).toBe(fill(MSG.fightWeekRest, { event: 'fight' }));
        s.exercises.forEach((e) => expect(getExercise(e.exerciseId).pattern).toBe('mobility'));
      }
      if (out < 0) expect(s.why).toBe(fill(MSG.postEvent, { event: 'fight' }));
    }
  });

  it('after the event: one week of recovery, then back to general', () => {
    const event = addDays(WEEK_START, -3);
    const after = generateWeek({ profile: p, sportSessions: BOXER_SPORT, camp: camp(event), logs: [], weekStart: WEEK_START });
    after.filter((s) => daysBetween(event, s.date) <= 7).forEach((s) => {
      expect(s.kind).toBe('recovery');
      expect(s.adjustedBy).toContain('post_event');
    });
    const later = generateWeek({ profile: p, sportSessions: BOXER_SPORT, camp: camp(event), logs: [], weekStart: addDays(WEEK_START, 14) });
    expect(later.every((s) => s.phase === 'general' && !s.adjustedBy?.includes('post_event'))).toBe(true);
  });

  it('in-camp sessions explain what the phase is for', () => {
    const s = gen(35)[0];
    expect(s.notes.join(' ')).toMatch(/Lifting heavier now so you carry it into fight week/);
  });
});

describe('no heavy lower body within 5 days of the event — every phase combination', () => {
  const experiences: Experience[] = ['new', 'intermediate', 'experienced'];
  const ages: AgeBand[] = ['13_15', '16_17', '18_plus'];
  const schedules = [[], BOXER_SPORT, sport([[0, 'hard'], [2, 'hard'], [4, 'hard'], [6, 'hard']])];

  it('holds across experience × age × days × event weekday × weeks out × schedule', () => {
    let checked = 0;
    for (const experience of experiences) for (const ageBand of ages) for (const days of [2, 3] as const) {
      for (const sched of schedules) for (let eventDay = 0; eventDay < 7; eventDay++) {
        const event = addDays(WEEK_START, 7 * 14 + eventDay);
        const p = profile({ experience, ageBand, liftingDaysPerWeek: days });
        for (let w = 0; w <= 15; w++) {
          const weekStart = addDays(WEEK_START, 7 * w);
          const sessions = generateWeek({ profile: p, sportSessions: sched, camp: camp(event), logs: [], weekStart, planStartDate: WEEK_START });
          for (const s of sessions) {
            const out = daysBetween(s.date, event);
            if (out < 0 || out > 5) continue;
            checked++;
            s.exercises.forEach((e) => expect(getExercise(e.exerciseId).lowerBodyHeavy).toBe(false));
            if (out <= 3) s.exercises.forEach((e) => expect(isLoaded(getExercise(e.exerciseId))).toBe(false));
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
  });

  it('every week of a 14-week camp gets a sensible phase sequence (monotonic)', () => {
    const order: Phase[] = ['general', 'base', 'max_strength', 'power', 'taper', 'fight_week'];
    const event = addDays(WEEK_START, 7 * 14 + 5);
    let last = 0;
    for (let i = 0; i <= 7 * 14 + 5; i++) {
      const idx = order.indexOf(phaseForDaysOut(daysBetween(addDays(WEEK_START, i), event)));
      expect(idx).toBeGreaterThanOrEqual(last);
      last = idx;
    }
  });
});

describe('copy', () => {
  it('camp countdown pluralises', () => {
    expect(fill(MSG.campCountdown(13), { block: 'Camp' })).toBe('Camp starts in 1 week.');
    expect(fill(MSG.campCountdown(15), { block: 'Season' })).toBe('Season starts in 3 weeks.');
  });
});
