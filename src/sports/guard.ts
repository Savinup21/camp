// Production build guard for sports (rule 11). Pure → unit-tested; called from app.config.ts on production builds.
import { isSportId, getSport, SPORT_IDS } from './index';
import { PRODUCTION_SPORTS } from './production';

/** Errors for a production sport list: unknown ids and unreviewed (draft) configs. */
export function productionSportErrors(
  ids: readonly string[] = PRODUCTION_SPORTS,
  lookup: (id: string) => { reviewed: boolean } | undefined = (id) => (isSportId(id) ? getSport(id) : undefined),
): string[] {
  const errors: string[] = [];
  for (const id of ids) {
    const config = lookup(id);
    if (!config) errors.push(`PRODUCTION_SPORTS lists "${id}", which has no sport config (known: ${SPORT_IDS.join(', ')}).`);
    else if (!config.reviewed) errors.push(`Sport "${id}" is in PRODUCTION_SPORTS but its config is a draft (reviewed: false). Get it reviewed or take it out.`);
  }
  return errors;
}
