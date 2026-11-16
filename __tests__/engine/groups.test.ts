// Fatigue groups (spec 2026-11-16 §3.1, §3.2, §5a.1–2): which lifts load a group heavily, which planned
// exercises actually do (role), what each sport needs fresh, and lightening a session for given groups.
import { generateWeek, type Exercise, type PlannedSession, type Sport } from '../../src/engine';
import { EXERCISES } from '../../src/engine/exercises';
import {
  castsHeavy, GROUP_NOUN, groupPhrase, heavyCapable, heavyGroups, lightenGroups, MAIN_GROUPS, SPORT_NEEDS,
} from '../../src/engine/groups';
import { FORMX_EXERCISES } from '../../src/engine/library';
import { getExercise, isLoaded } from '../../src/engine/select';
import { buildSession } from '../../src/engine/sessions';
import { reason } from '../../src/engine/reasons';
import { profile, WEEK_START } from './fixtures';

const ALL: readonly Exercise[] = [...EXERCISES, ...FORMX_EXERCISES];
const find = (f: (e: Exercise) => boolean): Exercise => {
  const e = EXERCISES.find(f);
  if (!e) throw new Error('fixture exercise not found');
  return e;
};
const P = profile();
const session = (kind: PlannedSession['kind'], variant?: PlannedSession['variant']): PlannedSession =>
  buildSession({ date: WEEK_START, kind, ...(variant ? { variant } : {}), phase: 'general', profile: P, rotation: 0, mainRotation: 0, why: reason('rest_plain') });

describe('heavyCapable', () => {
  it('a loaded squat strength lift loads legs only', () => {
    expect(heavyCapable(find((e) => e.pattern === 'squat' && e.type === 'strength' && isLoaded(e)))).toEqual(['legs']);
  });
  it('a heavy hinge loads grip and legs', () => {
    expect(heavyCapable(find((e) => e.pattern === 'hinge' && e.type === 'strength' && e.lowerBodyHeavy))).toEqual(['grip', 'legs']);
  });
  it('a loaded horizontal press loads press', () => {
    expect(heavyCapable(find((e) => e.pattern === 'push_h' && e.type === 'strength' && isLoaded(e)))).toEqual(['press']);
  });
  it('a vertical pull loads grip and pull', () => {
    expect(heavyCapable(find((e) => e.pattern === 'pull_v' && e.type === 'strength'))).toEqual(['grip', 'pull']);
  });
  it('accessories and power work never load a group heavily', () => {
    for (const e of ALL.filter((x) => x.type === 'accessory' || x.type === 'power')) expect([e.id, heavyCapable(e)]).toEqual([e.id, []]);
  });
  it('the legs rule is identical to lowerBodyHeavy for every exercise', () => {
    for (const e of ALL) expect([e.id, heavyCapable(e).includes('legs')]).toEqual([e.id, e.lowerBodyHeavy]);
  });
  it('neck never casts', () => {
    for (const e of ALL) expect(heavyCapable(e)).not.toContain('neck');
  });
});

describe('castsHeavy / heavyGroups', () => {
  it('buildSession records the role on every exercise', () => {
    for (const pe of session('full_body', 'A').exercises) expect(pe.role).toBeDefined();
  });
  it('only main and secondary strength work casts; legacy rows without a role count', () => {
    const pe = session('full_body', 'A').exercises[0];
    expect(castsHeavy({ ...pe, role: 'main' })).toBe(true);
    expect(castsHeavy({ ...pe, role: 'secondary' })).toBe(true);
    expect(castsHeavy({ ...pe, role: 'endurance' })).toBe(false);
    expect(castsHeavy({ ...pe, role: 'accessory' })).toBe(false);
    const { role: _r, ...legacy } = pe;
    expect(castsHeavy(legacy)).toBe(true);
  });
  it('a full-body A day loads legs; a strength-endurance day loads nothing', () => {
    expect(heavyGroups(session('full_body', 'A'))).toContain('legs');
    expect(heavyGroups(session('strength_endurance'))).toEqual([]);
  });
  it('skipped exercises never cast', () => {
    const s = session('full_body', 'A');
    expect(heavyGroups({ ...s, exercises: s.exercises.map((e) => ({ ...e, skipped: true })) })).toEqual([]);
  });
  it('is sorted and has no duplicates', () => {
    const g = heavyGroups(session('upper'));
    expect(g).toEqual([...new Set(g)].sort());
  });
});

describe('lightenGroups', () => {
  const upper = session('upper');
  const light = lightenGroups(upper, ['press'], P);

  it('nothing in the result casts heavy pressing', () => {
    expect(heavyGroups(upper)).toContain('press');
    expect(heavyGroups(light)).not.toContain('press');
  });
  it('keeps every exercise and keeps pulling heavy and untouched', () => {
    expect(light.exercises.map((e) => e.exerciseId)).toEqual(upper.exercises.map((e) => e.exerciseId));
    upper.exercises.forEach((pe, i) => {
      if (!heavyCapable(getExercise(pe.exerciseId)).includes('press')) expect(light.exercises[i]).toEqual(pe);
    });
    expect(heavyGroups(light)).toContain('pull');
  });
  it('a lightened lift is re-prescribed as endurance work', () => {
    const i = upper.exercises.findIndex((pe) => castsHeavy(pe) && heavyCapable(getExercise(pe.exerciseId)).includes('press'));
    expect(light.exercises[i].role).toBe('endurance');
  });
  it('no groups, or nothing matching → the same object back', () => {
    expect(lightenGroups(upper, [], P)).toBe(upper);
    expect(lightenGroups(session('strength_endurance'), ['legs', 'press'], P)).toEqual(session('strength_endurance'));
  });
});

describe('sport needs and copy', () => {
  const SPORTS: Sport[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];
  it('every sport has needs; the approved rows', () => {
    for (const s of SPORTS) expect(SPORT_NEEDS[s].length).toBeGreaterThan(0);
    expect(SPORT_NEEDS.boxing).toEqual(['press', 'legs']);
    expect(SPORT_NEEDS.bjj).toEqual(['grip', 'pull', 'neck', 'legs']);
    expect(SPORT_NEEDS.mma).toEqual(['press', 'pull', 'grip', 'legs']);
    expect(SPORT_NEEDS.other).toEqual(['legs']);
  });
  it('main groups are legs, press, pull', () => expect(MAIN_GROUPS).toEqual(['legs', 'press', 'pull']));
  it('group phrases', () => {
    expect(GROUP_NOUN.press).toBe('heavy pressing');
    expect(groupPhrase(['press', 'pull'])).toBe('heavy pressing and pulling');
    expect(groupPhrase(['legs'])).toBe('heavy legs');
    // Fixed order (legs, press, pull, grip, neck) and "heavy" once, whatever order the groups come in.
    expect(groupPhrase(['pull', 'grip', 'press'])).toBe('heavy pressing, pulling and grip work');
    expect(groupPhrase(['neck', 'legs'])).toBe('heavy legs and neck work');
  });
});

it('a generated week still plans (sanity)', () => {
  expect(generateWeek({ profile: P, sportSessions: [], logs: [], weekStart: WEEK_START }).length).toBeGreaterThan(0);
});
