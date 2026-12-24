import { COMBAT_EVENT_TYPES, strikingIntensity } from './_shared';
import { defineSport } from './types';

// Carried over from v1.0. See boxing.ts.
export const mma = defineSport({
  id: 'mma',
  displayName: 'MMA',
  family: 'combat',
  periodization: 'fight_camp',
  reviewed: true,
  icon: 'figure.martial.arts',
  vocab: {
    session: 'sparring', hard: 'sparring', event: 'fight', block: 'Camp',
    intensity: strikingIntensity('Live sparring or fight pace.'),
    eventTypes: COMBAT_EVENT_TYPES,
  },
  theme: { accent: '#3D8BFF', illustrationId: 'mma' },
  emphasis: ['press', 'pull', 'grip', 'legs'],
  echo: 'MMA: we’ll balance lifting around striking and grappling days.',
  cardioType: 'mma',
  copy: {},
});
