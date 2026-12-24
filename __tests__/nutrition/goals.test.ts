import { bmr, burnAdjusted, calorieFloor, cardioKcal, goalTargets, isGoalMet, fuelStatus, ringState, type NutritionGoal } from '../../src/nutrition/goals';

const g: NutritionGoal = { goal: 'maintain', sex: 'male', ageYears: 25, heightCm: 178, activity: 'active' };

describe('goal targets (FormX math)', () => {
  it('Mifflin–St Jeor × activity; maintain = TDEE', () => {
    expect(bmr(75, 178, 25, 'male')).toBe(1742.5);
    expect(bmr(60, 165, 20, 'female')).toBe(1370.25);
    const t = goalTargets(g, 75);
    expect(t.tdee).toBe(3006); // 1742.5 × 1.725
    expect(t.kcal).toBe(3005);
    expect(t.proteinG).toBe(120); // 1.6 g/kg
    expect(t.fatG).toBe(93); // 28 %
    expect(t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9).toBeGreaterThan(t.kcal - 10);
  });
  it('cut −300, build +300; floor and ceiling hold', () => {
    expect(goalTargets({ ...g, goal: 'lose_fat' }, 75).kcal).toBe(2705);
    expect(goalTargets({ ...g, goal: 'gain_muscle' }, 75).kcal).toBe(3305);
    const small: NutritionGoal = { goal: 'lose_fat', sex: 'female', ageYears: 40, heightCm: 150, activity: 'sedentary' };
    expect(goalTargets(small, 45).kcal).toBe(calorieFloor('female'));
    // Adaptive: 10 kg in 4 weeks would be −2,750/day → clamped to the floor.
    expect(goalTargets({ ...g, goal: 'lose_fat', targetWeightKg: 65, timelineWeeks: 4 }, 75).kcal).toBe(1500);
    // Gain 5 kg in 2 weeks → capped at TDEE + 500.
    expect(goalTargets({ ...g, goal: 'gain_muscle', targetWeightKg: 80, timelineWeeks: 2 }, 75).kcal).toBe(3505);
    // 2 kg over 20 weeks → 110 kcal/day under TDEE.
    expect(goalTargets({ ...g, goal: 'lose_fat', targetWeightKg: 73, timelineWeeks: 20 }, 75).kcal).toBe(2895);
  });
  it('custom numbers override; junk ignored', () => {
    const t = goalTargets({ ...g, customKcal: 2500, customProteinG: 180, customFatG: 70, customCarbsG: 1 / 0 }, 75);
    expect(t).toMatchObject({ kcal: 2500, proteinG: 180, fatG: 70, carbsG: 288 });
    expect(goalTargets({ ...g, customKcal: 100 }, 75).kcal).toBe(3005);
  });
  it('goal met band and ring', () => {
    expect(isGoalMet(2650, 2705, 'lose_fat')).toBe(true);
    expect(isGoalMet(2750, 2705, 'lose_fat')).toBe(false);
    expect(isGoalMet(3350, 3305, 'gain_muscle')).toBe(true);
    expect(isGoalMet(2950, 3005, 'maintain')).toBe(true);
    expect(isGoalMet(1, 0, 'maintain')).toBe(false);
    expect(ringState(1500, 2000)).toEqual({ fraction: 0.75, label: '500', sub: 'kcal left' });
    expect(ringState(2300, 2000)).toEqual({ fraction: 1, label: '+300', sub: 'over' });
    expect(ringState(800, 0)).toEqual({ fraction: 0, label: '800', sub: 'kcal eaten' });
  });
});

describe('cardio', () => {
  it('MET × kg × h × intensity; other = manual', () => {
    expect(cardioKcal('run', 30, 'moderate', 70)).toBe(315);
    expect(cardioKcal('run', 30, 'vigorous', 70)).toBe(441);
    expect(cardioKcal('walk', 60, 'light')).toBe(199); // default 70 kg: 3.8 × 0.75 × 70 = 199.49…
    expect(cardioKcal('other', 30, 'moderate')).toBeNull();
    expect(cardioKcal('run', 0, 'moderate')).toBeNull();
    expect(burnAdjusted(2500, 315.4)).toBe(2815);
    expect(burnAdjusted(2500, -50)).toBe(2500);
    expect(burnAdjusted(2500, Number.NaN)).toBe(2500);
  });
});

describe('height units', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { cmToFtIn, ftInToCm } = require('../../src/nutrition/goals') as typeof import('../../src/nutrition/goals');
  it('round-trips ft/in ↔ cm', () => {
    expect(ftInToCm(5, 10)).toBe(177.8);
    expect(cmToFtIn(177.8)).toEqual({ ft: 5, in: 10 });
    expect(cmToFtIn(183)).toEqual({ ft: 6, in: 0 });
    expect(ftInToCm(6, 0)).toBe(182.9);
  });
});

describe('combat cardio', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { cardioKcal: k, cardioOrder } = require('../../src/nutrition/goals') as typeof import('../../src/nutrition/goals');
  it('Compendium METs for fight training', () => {
    expect(k('boxing_sparring', 60, 'moderate', 70)).toBe(546); // 7.8 × 70
    expect(k('boxing_bag', 30, 'vigorous', 70)).toBe(270); // 5.5 × 1.4 × 70 × 0.5
    expect(k('kickboxing', 60, 'moderate', 80)).toBe(824);
    expect(k('wrestling', 60, 'light', 70)).toBe(315);
  });
  it('own sport first, then its family (combat), then general cardio, then the rest', () => {
    expect(cardioOrder('boxing').slice(0, 3)).toEqual(['boxing_sparring', 'boxing_bag', 'kickboxing']);
    expect(cardioOrder('bjj')[0]).toBe('grappling');
    expect(cardioOrder(undefined)[0]).toBe('run');
    expect(cardioOrder('basketball').slice(0, 2)).toEqual(['basketball', 'run']);
    expect(new Set(cardioOrder('judo')).size).toBe(cardioOrder('judo').length);
    expect(cardioOrder('other').at(-1)).toBe('other');
  });
});

describe('cut lock — last 3 weeks before an event', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { goalTargets: gt } = require('../../src/nutrition/goals') as typeof import('../../src/nutrition/goals');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { inCutLock } = require('../../src/nutrition/day') as typeof import('../../src/nutrition/day');
  const cut = { goal: 'lose_fat' as const, sex: 'male' as const, ageYears: 25, heightCm: 178, activity: 'active' as const, targetWeightKg: 65, timelineWeeks: 4 };
  it('timeline ignored → flat −300; custom numbers can’t go deeper; build untouched', () => {
    expect(gt(cut, 75).kcal).toBe(1500); // unlocked: aggressive timeline, clamped at floor
    expect(gt(cut, 75, { cutLock: true }).kcal).toBe(2705); // TDEE 3006 − 300
    expect(gt({ ...cut, customKcal: 1800 }, 75, { cutLock: true }).kcal).toBe(2705);
    expect(gt({ ...cut, customKcal: 2900 }, 75, { cutLock: true }).kcal).toBe(2900);
    expect(gt({ ...cut, goal: 'gain_muscle', targetWeightKg: 80 }, 75, { cutLock: true }).kcal).toBe(gt({ ...cut, goal: 'gain_muscle', targetWeightKg: 80 }, 75).kcal);
  });
  it('lock window: 0–21 days before an active, not-ended camp', () => {
    const camp = { id: 'c', eventDate: '2026-12-01', eventType: 'fight' as const, createdAt: '2026-10-01', active: true };
    expect(inCutLock(camp, '2026-11-10')).toBe(true); // 21 days
    expect(inCutLock(camp, '2026-11-09')).toBe(false); // 22 days
    expect(inCutLock(camp, '2026-12-01')).toBe(true);
    expect(inCutLock(camp, '2026-12-02')).toBe(false);
    expect(inCutLock({ ...camp, endedAt: '2026-11-20' }, '2026-11-25')).toBe(false);
    expect(inCutLock({ ...camp, active: false }, '2026-11-25')).toBe(false);
    expect(inCutLock(null, '2026-11-25')).toBe(false);
  });
});

describe('fuelStatus (FormX ring states)', () => {
  it('accent until 85%, warning above, danger once over; no budget → neutral', () => {
    expect(fuelStatus(1000, 2000)).toEqual({ tone: 'accent', label: null, nailed: false });
    expect(fuelStatus(1600, 2000)).toEqual({ tone: 'accent', label: '400 kcal left', nailed: false });
    expect(fuelStatus(1800, 2000)).toEqual({ tone: 'warning', label: 'On target', nailed: true });
    expect(fuelStatus(2050, 2000)).toEqual({ tone: 'danger', label: 'On target', nailed: true });
    expect(fuelStatus(2200, 2000)).toEqual({ tone: 'danger', label: 'Over budget', nailed: false });
    expect(fuelStatus(1500, null)).toEqual({ tone: 'accent', label: null, nailed: false });
  });
});
