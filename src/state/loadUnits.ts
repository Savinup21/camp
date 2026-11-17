// Logged loads keep the unit they were logged in (logged_sets.units). Everything downstream — history, bests,
// charts, load suggestions — reads them through loadsIn(), in the athlete's current unit. Pure → tested.
import type { LoggedSet, Units } from '../engine/types';

const KG_PER_LB = 0.45359237;

/** A load in another unit, to the nearest 0.5. */
export function convertLoad(load: number, from: Units, to: Units): number {
  if (from === to) return load;
  const v = from === 'kg' ? load / KG_PER_LB : load * KG_PER_LB;
  return Math.round(v * 2) / 2;
}

/** Every set in `units`. Sets without a unit (none after migration v13) are left as they are. */
export function loadsIn(sets: readonly LoggedSet[], units: Units): LoggedSet[] {
  return sets.map((s) => (s.units && s.units !== units && s.load !== undefined ? { ...s, load: convertLoad(s.load, s.units, units), units } : s));
}
