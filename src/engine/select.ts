// Library queries: availability, filtering, substitution, alternatives.
import { EXERCISES } from './exercises';
import type { AgeBand, BodyRegion, Equipment, Exercise, ExerciseType, Pattern, Profile } from './types';

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
// Lazy: library.ts imports exercises.ts; resolving on first use avoids an import cycle at load time.
let LIB: Map<string, Exercise> | null = null;
const libraryById = (): Map<string, Exercise> => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  LIB ??= new Map((require('./library') as typeof import('./library')).FORMX_EXERCISES.map((e) => [e.id, e]));
  return LIB;
};
const AGE_RANK: Record<AgeBand, number> = { '13_15': 0, '16_17': 1, '18_plus': 2 };
export const LOADED_EQUIPMENT: readonly Equipment[] = [
  'barbell', 'trap_bar', 'dumbbells', 'kettlebells', 'landmine', 'cable',
];
const FALLBACK_PATTERNS: readonly Pattern[] = ['core_flexion', 'core_anti_rotation', 'mobility'];

export type Athlete = Pick<Profile, 'equipment' | 'ageBand'>;

export interface ExerciseFilter {
  patterns?: readonly Pattern[];
  types?: readonly ExerciseType[];
  /** true = only heavy, false = only non-heavy */
  heavy?: boolean;
  impact?: 'low' | 'high';
  /** false = no external load (bodyweight / bands / med ball / box only) */
  loaded?: boolean;
  avoidRegions?: readonly BodyRegion[];
  exclude?: readonly string[];
}

export function getExercise(id: string): Exercise {
  const ex = BY_ID.get(id) ?? libraryById().get(id);
  if (!ex) throw new Error(`Unknown exercise: ${id}`);
  return ex;
}

export function ageAllows(athleteAge: AgeBand, minAge: AgeBand): boolean {
  return AGE_RANK[athleteAge] >= AGE_RANK[minAge];
}

export function hasEquipment(ex: Exercise, equipment: readonly Equipment[]): boolean {
  return ex.equipment.every((q) => q === 'bodyweight' || equipment.includes(q));
}

export function isLoaded(ex: Exercise): boolean {
  return ex.equipment.some((q) => LOADED_EQUIPMENT.includes(q));
}

export function isBodyweightOnly(ex: Exercise): boolean {
  return ex.equipment.every((q) => q === 'bodyweight');
}

export function loadsAny(ex: Exercise, regions: readonly BodyRegion[]): boolean {
  return ex.regions.some((r) => regions.includes(r));
}

function matches(ex: Exercise, f: ExerciseFilter): boolean {
  if (f.patterns && !f.patterns.includes(ex.pattern)) return false;
  if (f.types && !f.types.includes(ex.type)) return false;
  if (f.heavy !== undefined && ex.lowerBodyHeavy !== f.heavy) return false;
  if (f.impact && ex.impact !== f.impact) return false;
  if (f.loaded !== undefined && isLoaded(ex) !== f.loaded) return false;
  if (f.avoidRegions && loadsAny(ex, f.avoidRegions)) return false;
  return !(f.exclude && f.exclude.includes(ex.id));
}

/** Exercises this athlete can do that match the filter, in library order. */
export function available(athlete: Athlete, f: ExerciseFilter = {}): Exercise[] {
  return EXERCISES.filter(
    (ex) => hasEquipment(ex, athlete.equipment) && ageAllows(athlete.ageBand, ex.minAgeBand) && matches(ex, f),
  );
}

/** Same-pattern substitute meeting the filter; falls back to core / mobility.
 *  `never` ids are avoided, but safety wins: when nothing else fits, the search runs again with them allowed. */
export function findSubstitute(ex: Exercise, athlete: Athlete, f: ExerciseFilter, never: readonly string[] = []): Exercise | undefined {
  const search = (extra: readonly string[]) => {
    const exclude = [...(f.exclude ?? []), ex.id, ...extra];
    const patterns = f.patterns ?? [ex.pattern];
    const same = available(athlete, { ...f, patterns, exclude });
    if (same.length > 0) return same[0];
    const { types: _ignored, ...rest } = f;
    return available(athlete, { ...rest, patterns: FALLBACK_PATTERNS, exclude })[0];
  };
  return (never.length > 0 ? search(never) : undefined) ?? search([]);
}

/** Up to `limit` swap options: same pattern, athlete's equipment and age band. */
export function alternatives(
  exerciseId: string,
  athlete: Athlete,
  opts: { exclude?: readonly string[]; avoidRegions?: readonly BodyRegion[]; limit?: number; never?: readonly string[] } = {},
): Exercise[] {
  const ex = getExercise(exerciseId);
  const exclude = [...(opts.exclude ?? []), ex.id, ...(opts.never ?? [])];
  return available(athlete, { patterns: [ex.pattern], avoidRegions: opts.avoidRegions, exclude })
    .slice(0, opts.limit ?? 3);
}
