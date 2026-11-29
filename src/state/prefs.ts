// Training preferences: the Every week and Never lists are exclusive — adding an exercise to one removes it from the other.
import type { Profile } from '../engine/types';

export type PrefList = 'favourite' | 'never';

const without = (ids: readonly string[] | undefined, id: string) => (ids ?? []).filter((x) => x !== id);
const orAbsent = (ids: string[]) => (ids.length ? ids : undefined);

/** Put `id` on one list (removing it from the other), or on neither (`null`). Pure; empty lists become absent. */
export function setPref<P extends Profile>(p: P, id: string, list: PrefList | null): P {
  const favourites = without(p.favourites, id);
  const never = without(p.never, id);
  if (list === 'favourite') favourites.push(id);
  if (list === 'never') never.push(id);
  const { favourites: _f, never: _n, ...rest } = p;
  const f = orAbsent(favourites);
  const n = orAbsent(never);
  return { ...rest, ...(f ? { favourites: f } : {}), ...(n ? { never: n } : {}) } as P;
}

/** Which list `id` is on, if any. */
export function prefOf(p: Pick<Profile, 'favourites' | 'never'>, id: string): PrefList | null {
  if (p.favourites?.includes(id)) return 'favourite';
  if (p.never?.includes(id)) return 'never';
  return null;
}
