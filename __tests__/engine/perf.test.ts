// §7 performance: plan regeneration < 100 ms. Measured on the stored horizon (2 weeks) with a year of history,
// worst-case inputs (6 lifting days, busy schedule, camp). Median of several runs to avoid JIT noise.
import { addDays, generatePlan, type LoggedSet, type PastSession, type Profile, type SavedWorkout } from '../../src/engine';
import { available } from '../../src/engine/select';
import { BOXER, BOXER_SPORT, camp, WEEK_START } from './fixtures';

const logs: LoggedSet[] = [];
const sessions: PastSession[] = [];
for (let d = 0; d < 365; d += 2) {
  const date = addDays(WEEK_START, -365 + d);
  for (let i = 0; i < 15; i++) {
    logs.push({ id: `${d}-${i}`, sessionId: `s${d}`, exerciseId: i % 2 ? 'goblet_squat' : 'db_bench', setIndex: i % 3, reps: 8, load: 20 + d / 10, rir: 2, completedAt: `${date}T18:00:00.000Z` });
  }
}

// Training preferences worst case: 10 Every week favourites.
const FAVOURITES = available(BOXER).filter((e) => e.pattern !== 'mobility').map((e) => e.id).slice(0, 10);

// 10 saved workouts across lower / upper / full body, all usable by the plan.
const SAVED: SavedWorkout[] = Array.from({ length: 10 }, (_, i) => ({
  id: `sw${i}`, name: `Saved ${i}`, planUse: true,
  exercises: [[['back_squat'], ['barbell_rdl']], [['db_bench'], ['chest_supported_row']], [['goblet_squat'], ['db_bench']]][i % 3]
    .map(([id]) => ({ exerciseId: id, sets: 4, reps: '6', targetRir: 2, restSec: 120 })),
}));

function run(over: Partial<Profile> = {}, savedWorkouts: SavedWorkout[] = []): number {
  const t = performance.now();
  generatePlan({
    profile: { ...BOXER, liftingDaysPerWeek: 6, ...over }, recurringSchedule: BOXER_SPORT, weekOverrides: [], logs, sessions, checkIns: [],
    fromDate: WEEK_START, horizonDays: 13, camp: camp(addDays(WEEK_START, 40)), planStartDate: addDays(WEEK_START, -365), savedWorkouts,
  });
  return performance.now() - t;
}

it('regenerates two weeks in under 100 ms', () => {
  run(); run(); // warm up
  const times = Array.from({ length: 7 }, () => run()).sort((a, b) => a - b);
  const median = times[3];
  console.log(`generatePlan median ${median.toFixed(1)} ms`);
  expect(median).toBeLessThan(100);
});

it('regenerates two weeks in under 100 ms with Hard and 10 favourites', () => {
  expect(FAVOURITES).toHaveLength(10);
  const go = () => run({ favourites: FAVOURITES, intensity: 'hard' });
  go(); go();
  const times = Array.from({ length: 7 }, go).sort((a, b) => a - b);
  console.log(`generatePlan (Hard + 10 favourites) median ${times[3].toFixed(1)} ms`);
  expect(times[3]).toBeLessThan(100);
});

it('regenerates two weeks in under 100 ms with Hard, 10 favourites and 10 saved workouts', () => {
  const go = () => run({ favourites: FAVOURITES, intensity: 'hard' }, SAVED);
  go(); go();
  const times = Array.from({ length: 7 }, go).sort((a, b) => a - b);
  console.log(`generatePlan (Hard + 10 favourites + 10 saved) median ${times[3].toFixed(1)} ms`);
  expect(times[3]).toBeLessThan(100);
});
