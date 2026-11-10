import { reason, say } from '../../src/engine/reasons';
import {
  addDays, adjustToday, applySafety, generateWeek, getExercise, jumpContacts, mentionsWeightCut,
  WEIGHT_CUT_MESSAGE, DISCLAIMER, type AgeBand, type Experience, type PlannedSession, type Phase, type Profile,
} from '../../src/engine';
import { parseReps } from '../../src/engine/reps';
import { ageAllows, isLoaded } from '../../src/engine/select';
import { applyWeeklySafety, capJumps, hasHeavyLegs, SAFETY_NOTES } from '../../src/engine/safety';
import { buildSession } from '../../src/engine/sessions';
import type { TemplateKey } from '../../src/engine/templates';
import { BOXER_SPORT, camp, profile, WEEK_START } from './fixtures';

const TEMPLATES: TemplateKey[] = ['full_a', 'full_b', 'full_c', 'upper', 'push', 'pull', 'lower', 'lower_light', 'power', 'strength_endurance', 'recovery', 'primer', 'mobility_short', 'mobility_only'];
const PHASES: Phase[] = ['general', 'base', 'max_strength', 'power', 'taper', 'fight_week'];
const KIND: Record<TemplateKey, PlannedSession['kind']> = {
  full_a: 'full_body', full_b: 'full_body', full_c: 'full_body', upper: 'upper', push: 'upper', pull: 'upper', lower: 'lower',
  lower_light: 'lower_light', power: 'power', strength_endurance: 'strength_endurance', recovery: 'recovery', primer: 'recovery',
  mobility_short: 'recovery', mobility_only: 'recovery',
};

/** Raw (pre-safety) sessions for every template × phase × minutes, using a full-age library. */
function rawSessions(p: Profile): PlannedSession[] {
  const adult = { ...p, ageBand: '18_plus' as AgeBand };
  const out: PlannedSession[] = [];
  for (const t of TEMPLATES) for (const phase of PHASES) for (const m of [30, 45, 60] as const) for (let r = 0; r < 3; r++) {
    out.push(buildSession({
      date: WEEK_START, kind: KIND[t], phase, template: t, profile: { ...adult, sessionMinutes: m }, rotation: r, mainRotation: r, why: reason('rest_plain'),
    }));
  }
  return out;
}

const countReps = (pe: { reps: string; exerciseId: string }) => {
  const ex = getExercise(pe.exerciseId);
  const r = parseReps(pe.reps);
  return (ex.type === 'strength' || ex.type === 'accessory') && r.unit === 'reps' ? r.min : undefined;
};

describe('age 13_15 guardrails', () => {
  const p = profile({ ageBand: '13_15', experience: 'experienced' });
  const safe = rawSessions(p).map((s) => applySafety(s, { profile: p, weekIndex: 10 }));

  it('no minAgeBand violations', () => {
    safe.forEach((s) => s.exercises.forEach((e) => expect(ageAllows('13_15', getExercise(e.exerciseId).minAgeBand)).toBe(true)));
  });
  it('no reps below 6 on strength/accessory work', () => {
    safe.forEach((s) => s.exercises.forEach((e) => { const m = countReps(e); if (m !== undefined) expect(m).toBeGreaterThanOrEqual(6); }));
  });
  it('RIR ≥ 3 everywhere', () => {
    safe.forEach((s) => s.exercises.forEach((e) => expect(e.targetRir).toBeGreaterThanOrEqual(3)));
  });
  it('jump contacts ≤ 30', () => {
    safe.forEach((s) => expect(jumpContacts(s)).toBeLessThanOrEqual(30));
  });
  it('no barbell max-strength work: phase relabelled to base, barbell work light', () => {
    safe.forEach((s) => {
      expect(s.phase).not.toBe('max_strength');
      s.exercises.filter((e) => getExercise(e.exerciseId).equipment.includes('trap_bar') || getExercise(e.exerciseId).equipment.includes('barbell'))
        .forEach((e) => { expect(e.targetRir).toBeGreaterThanOrEqual(3); expect(countReps(e) ?? 6).toBeGreaterThanOrEqual(6); });
    });
  });
  it('neck work is light isometrics only, ≤ 2 sets', () => {
    const necky = safe.flatMap((s) => s.exercises).filter((e) => getExercise(e.exerciseId).pattern === 'neck');
    expect(necky.length).toBeGreaterThan(0);
    necky.forEach((e) => { expect(getExercise(e.exerciseId).isometric).toBe(true); expect(e.sets).toBeLessThanOrEqual(2); });
  });
  it('generated weeks for 13_15 never include max_strength even mid-camp', () => {
    const week = generateWeek({ profile: p, sportSessions: [], camp: camp(addDays(WEEK_START, 35)), logs: [], weekStart: WEEK_START });
    week.forEach((s) => expect(s.phase).toBe('base'));
  });
});

describe('age 16_17 guardrails', () => {
  const p = profile({ ageBand: '16_17', experience: 'experienced' });
  const safe = rawSessions(p).map((s) => applySafety(s, { profile: p, weekIndex: 10 }));
  it('no reps below 3, RIR ≥ 2', () => {
    safe.forEach((s) => s.exercises.forEach((e) => {
      expect(e.targetRir).toBeGreaterThanOrEqual(2);
      const m = countReps(e); if (m !== undefined) expect(m).toBeGreaterThanOrEqual(3);
    }));
  });
  it('max strength main lift gets RIR raised from 1 to 2 with an explanation', () => {
    const s = safe.find((x) => x.phase === 'max_strength' && x.kind === 'full_body') as PlannedSession;
    expect(s.exercises[0].targetRir).toBe(2);
    expect(s.adjustedBy).toContain('safety_age');
    expect(s.notes).toContain(say(reason(SAFETY_NOTES.teen)));
  });
});

describe('new-lifter guardrails', () => {
  const p = profile({ experience: 'new' });
  it('first 3 weeks: RIR ≥ 3 and reps ≥ 6', () => {
    for (const weekIndex of [0, 1, 2]) {
      rawSessions(p).map((s) => applySafety(s, { profile: p, weekIndex })).forEach((s) => s.exercises.forEach((e) => {
        expect(e.targetRir).toBeGreaterThanOrEqual(3);
        const m = countReps(e); if (m !== undefined) expect(m).toBeGreaterThanOrEqual(6);
      }));
    }
  });
  it('week 4+: technique clamps lift, but never a max_strength phase', () => {
    const later = rawSessions(p).map((s) => applySafety(s, { profile: p, weekIndex: 3 }));
    expect(later.some((s) => s.exercises.some((e) => e.targetRir < 3))).toBe(true);
    later.forEach((s) => expect(s.phase).not.toBe('max_strength'));
  });
  it('technique weeks are explained', () => {
    const s = applySafety(rawSessions(p)[0], { profile: p, weekIndex: 0 });
    expect(s.adjustedBy).toContain('safety_new_lifter');
    expect(s.notes).toContain(say(reason(SAFETY_NOTES.newLifter)));
  });
});

describe('weekly cap: ≤ 2 heavy-leg sessions', () => {
  const p = profile();
  const heavy = (date: string): PlannedSession => buildSession({
    date, kind: 'full_body', phase: 'general', profile: p, rotation: 0, mainRotation: 0, why: reason('rest_plain'),
  });
  it('third heavy session is lightened and explained', () => {
    const week = [heavy(addDays(WEEK_START, 4)), heavy(WEEK_START), heavy(addDays(WEEK_START, 2))];
    expect(week.every(hasHeavyLegs)).toBe(true);
    const out = applyWeeklySafety(week, () => ({ profile: p, weekIndex: 5 }));
    expect(out.filter(hasHeavyLegs)).toHaveLength(2);
    expect(out[2].date).toBe(addDays(WEEK_START, 4));
    expect(out[2].adjustedBy).toContain('safety_weekly_cap');
    expect(out[2].exercises.length).toBeGreaterThan(0);
  });
});

describe('event proximity', () => {
  const p = profile();
  it('removes heavy legs ≤5 days out and all loading ≤3 days out', () => {
    for (const raw of rawSessions(p)) {
      const five = applySafety(raw, { profile: p, weekIndex: 5, daysToEvent: 5 });
      five.exercises.forEach((e) => expect(getExercise(e.exerciseId).lowerBodyHeavy).toBe(false));
      const three = applySafety(raw, { profile: p, weekIndex: 5, daysToEvent: 3 });
      three.exercises.forEach((e) => expect(isLoaded(getExercise(e.exerciseId))).toBe(false));
    }
  });
  it('does nothing 6+ days out or after the event', () => {
    const raw = rawSessions(p)[0];
    expect(applySafety(raw, { profile: p, weekIndex: 5, daysToEvent: 6 }).exercises).toEqual(raw.exercises);
    expect(applySafety(raw, { profile: p, weekIndex: 5, daysToEvent: -2 }).exercises).toEqual(raw.exercises);
  });
});

describe('jump cap (adults ≤ 40)', () => {
  it('trims sets then reps to fit the cap', () => {
    const p = profile();
    const s = buildSession({ date: WEEK_START, kind: 'power', phase: 'general', profile: p, rotation: 0, mainRotation: 0, why: reason('rest_plain') });
    const stuffed: PlannedSession = {
      ...s,
      exercises: [
        { exerciseId: 'pogo_hops', sets: 4, reps: '20', targetRir: 3, restSec: 60 },
        { exerciseId: 'squat_jump', sets: 5, reps: '10', targetRir: 3, restSec: 60 },
      ],
    };
    const out = applySafety(stuffed, { profile: p, weekIndex: 5 });
    expect(jumpContacts(out)).toBeLessThanOrEqual(40);
    expect(out.adjustedBy).toContain('safety_jump_cap');
    expect(jumpContacts(capJumps(stuffed, 1))).toBeLessThanOrEqual(1);
  });
});

describe('recovery sessions stay at RIR ≥ 4', () => {
  it('raises RIR on recovery kind', () => {
    const p = profile();
    const s = buildSession({ date: WEEK_START, kind: 'recovery', phase: 'general', profile: p, rotation: 0, mainRotation: 0, why: reason('rest_plain') });
    const lowered = { ...s, exercises: s.exercises.map((e) => ({ ...e, targetRir: 1 })) };
    applySafety(lowered, { profile: p, weekIndex: 5 }).exercises.forEach((e) => expect(e.targetRir).toBeGreaterThanOrEqual(4));
  });
});

describe('guardrails win and are idempotent', () => {
  const ages: AgeBand[] = ['13_15', '16_17', '18_plus'];
  const exps: Experience[] = ['new', 'intermediate', 'experienced'];
  it('applySafety(applySafety(x)) === applySafety(x) for every profile / template / phase / context', () => {
    for (const ageBand of ages) for (const experience of exps) {
      const p = profile({ ageBand, experience });
      for (const raw of rawSessions(p)) for (const daysToEvent of [undefined, 2, 5, 9]) for (const weekIndex of [0, 6]) {
        const ctx = { profile: p, weekIndex, ...(daysToEvent !== undefined ? { daysToEvent } : {}) };
        const once = applySafety(raw, ctx);
        expect(applySafety(once, ctx)).toEqual(once);
      }
    }
  });

  it('safety wins over readiness adjustments (13_15 amber still RIR ≥ 3, reps ≥ 6)', () => {
    const p = profile({ ageBand: '13_15' });
    const [s] = generateWeek({ profile: p, sportSessions: BOXER_SPORT, logs: [], weekStart: WEEK_START });
    const out = adjustToday(s, { id: 'c', date: s.date, hardSportLast24h: true, soreness: 2, energy: 3, pain: null }, { profile: p, weekIndex: 0 });
    out.exercises.forEach((e) => { expect(e.targetRir).toBeGreaterThanOrEqual(3); const m = countReps(e); if (m !== undefined) expect(m).toBeGreaterThanOrEqual(6); });
  });

  it('weekly safety is idempotent too', () => {
    const p = profile({ liftingDaysPerWeek: 3 });
    const week = generateWeek({ profile: p, sportSessions: [], logs: [], weekStart: WEEK_START });
    expect(applyWeeklySafety(week, () => ({ profile: p, weekIndex: 0 }))).toEqual(week);
  });
});

describe('weight-cut detection + static copy', () => {
  it.each([
    'how do I cut weight for my fight', 'weight cut tips', 'need to make weight', 'water loading protocol',
    'sauna suit ok?', 'how many calories should I eat', 'lose 5 kg before weigh-ins', 'dehydration before weigh in',
    'drop a weight class', 'sweat it out the night before',
  ])('flags "%s"', (text) => expect(mentionsWeightCut(text)).toBe(true));

  it.each(['knee felt off after sparring', 'great session', 'weighted pull-ups next week?'])('ignores "%s"', (text) => {
    expect(mentionsWeightCut(text)).toBe(false);
  });

  it('messages are exact', () => {
    expect(WEIGHT_CUT_MESSAGE).toBe('Weight cutting is outside what this app does — talk to your coach or a medical professional.');
    expect(DISCLAIMER).toBe('General fitness guidance, not medical advice. Stop and see a professional if you’re injured.');
  });
});
