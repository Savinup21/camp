import { EXERCISES, findExercises, getExercise, inferKind } from '../../src/engine';
import { EXERCISE_LIBRARY } from '../../src/engine/formxLibrary';
import { FORMX_EXERCISES, fromFormx, LIBRARY } from '../../src/engine/library';

describe('FormX exercise library (D11)', () => {
  it('adds FormX exercises without duplicating curated ones', () => {
    expect(EXERCISE_LIBRARY.length).toBe(262);
    expect(FORMX_EXERCISES.length).toBeGreaterThan(200);
    const ids = LIBRARY.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = LIBRARY.map((e) => e.name.toLowerCase().replace(/[^a-z0-9]/g, ''));
    expect(new Set(names).size).toBe(names.length);
    expect(LIBRARY.slice(0, EXERCISES.length)).toEqual(EXERCISES);
  });
  it('maps category + name to pattern, type, equipment', () => {
    expect(fromFormx({ id: 'x1', label: 'Hack Squat', category: 'Squat / Knee-Dominant' })).toMatchObject({ pattern: 'squat', type: 'strength', equipment: ['cable'], lowerBodyHeavy: true });
    expect(fromFormx({ id: 'x2', label: 'Hammer Curl', category: 'Arms' })).toMatchObject({ pattern: 'pull_h', type: 'accessory', equipment: ['barbell'] });
    expect(fromFormx({ id: 'x3', label: 'Dumbbell Snatch', category: 'Olympic / Power' })).toMatchObject({ type: 'power', equipment: ['dumbbells'], minAgeBand: '16_17' });
    expect(fromFormx({ id: 'x4', label: 'Pistol Squat', category: 'Squat / Knee-Dominant', bodyweight: true })).toMatchObject({ equipment: ['bodyweight'], lowerBodyHeavy: false });
    expect(fromFormx({ id: 'x5', label: 'Rowing Machine', category: 'Cardio' })).toMatchObject({ type: 'recovery', dose: '10 min' });
    expect(fromFormx({ id: 'x6', label: 'Side Plank', category: 'Core / Trunk', bodyweight: true })).toMatchObject({ pattern: 'core_anti_extension', dose: '30s' });
    expect(fromFormx({ id: 'x7', label: 'Kettlebell Swing', category: 'Kettlebell' })).toMatchObject({ pattern: 'hinge', type: 'power', equipment: ['kettlebells'] });
  });
  it('getExercise resolves library ids; planning-only set stays curated', () => {
    const fx = FORMX_EXERCISES[0];
    expect(getExercise(fx.id)).toEqual(fx);
    expect(() => getExercise('nope')).toThrow();
  });
  it('picker: whole library, age bands respected, owned equipment first', () => {
    const teen = findExercises({ ageBand: '13_15', equipment: ['bodyweight'] }, 'snatch');
    expect(teen.every((e) => e.minAgeBand === '13_15')).toBe(true);
    const adult = findExercises({ ageBand: '18_plus', equipment: ['bodyweight'] }, 'snatch');
    expect(adult.length).toBeGreaterThan(teen.length);
    const curls = findExercises({ ageBand: '18_plus', equipment: ['dumbbells'] }, 'curl');
    expect(curls.length).toBeGreaterThan(3);
    expect(curls[0].equipment.every((q) => q === 'bodyweight' || q === 'dumbbells')).toBe(true);
    expect(findExercises({ ageBand: '18_plus', equipment: [] }, 'curl', curls.map((c) => c.id))).toEqual([]);
  });
  it('off-plan sessions with FormX lifts still get a sensible kind', () => {
    const hack = FORMX_EXERCISES.find((e) => e.name === 'Hack Squat')!;
    const curl = FORMX_EXERCISES.find((e) => /hammer curl|bicep/i.test(e.name))!;
    expect(inferKind([hack.id])).toBe('lower');
    expect(inferKind([curl.id])).toBe('upper');
  });
});
