import type { Camp, Equipment, Intensity, Profile, SportSession, Weekday } from '../../src/engine';

/** Monday. */
export const WEEK_START = '2026-11-09';

export const FULL_GYM: Equipment[] = [
  'barbell', 'trap_bar', 'dumbbells', 'kettlebells', 'landmine', 'pullup_bar',
  'bench', 'box', 'med_ball', 'cable', 'bands', 'bodyweight',
];

export function profile(over: Partial<Profile> = {}): Profile {
  return {
    id: 'p1', sport: 'boxing', experience: 'intermediate', ageBand: '18_plus', units: 'kg',
    equipment: FULL_GYM, liftingDaysPerWeek: 2, sessionMinutes: 60, ...over,
  };
}

export function sport(spec: Array<[Weekday, Intensity, ('am' | 'pm')?]>): SportSession[] {
  return spec.map(([weekday, intensity, timeOfDay], i) => ({
    id: `s${i}`, weekday, intensity, timeOfDay: timeOfDay ?? 'pm',
  }));
}

export function camp(eventDate: string, createdAt = WEEK_START, active = true): Camp {
  return { id: 'c1', eventDate, eventType: 'fight', createdAt, active };
}

/** Boxer: hard Tue/Thu/Sat, technical Mon/Wed. */
export const BOXER_SPORT = sport([[0, 'technical'], [1, 'hard'], [2, 'technical'], [3, 'hard'], [5, 'hard']]);
export const BOXER = profile();

/** Wrestler: hard Mon–Fri, technical Sat. */
export const WRESTLER_SPORT = sport([[0, 'hard'], [1, 'hard'], [2, 'hard'], [3, 'hard'], [4, 'hard'], [5, 'technical']]);
export const WRESTLER = profile({
  id: 'w1', sport: 'wrestling', experience: 'experienced', ageBand: '16_17',
  liftingDaysPerWeek: 3, sessionMinutes: 45, units: 'lb',
});

/** MMA fighter in camp, 3 days, home gym. */
export const MMA_SPORT = sport([[0, 'moderate'], [1, 'hard'], [3, 'hard'], [4, 'technical'], [5, 'moderate', 'am']]);
export const MMA = profile({
  id: 'm1', sport: 'mma', experience: 'intermediate', liftingDaysPerWeek: 3, sessionMinutes: 45,
  equipment: ['dumbbells', 'kettlebells', 'pullup_bar', 'bench', 'box', 'med_ball', 'bands', 'bodyweight'],
});
