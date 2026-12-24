import { COMBAT_EVENT_TYPES, strikingIntensity } from './_shared';
import { defineSport } from './types';

// Carried over from v1.0 (SESSION_WORD / SPORT_NEEDS / HARD_WORD). reviewed: true = shipped before the all-sports
// brief; still worth a coach read before marketing leans on it.
export const boxing = defineSport({
  id: 'boxing',
  displayName: 'Boxing',
  family: 'combat',
  periodization: 'fight_camp',
  reviewed: true,
  icon: 'figure.boxing',
  vocab: {
    session: 'sparring', hard: 'sparring', event: 'fight', block: 'Camp',
    intensity: strikingIntensity('Live sparring or fight pace.'),
    eventTypes: COMBAT_EVENT_TYPES,
  },
  theme: { accent: '#FF5B35', illustrationId: 'boxing' },
  emphasis: ['press', 'legs'],
  echo: 'Boxing: we’ll keep your shoulders fresh for pad and sparring days.',
  cardioType: 'boxing_sparring',
  copy: {},
});
