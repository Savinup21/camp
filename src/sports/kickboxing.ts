import { COMBAT_EVENT_TYPES, strikingIntensity } from './_shared';
import { defineSport } from './types';

// Carried over from v1.0. See boxing.ts.
export const kickboxing = defineSport({
  id: 'kickboxing',
  displayName: 'Kickboxing',
  family: 'combat',
  periodization: 'fight_camp',
  reviewed: true,
  icon: 'figure.kickboxing',
  vocab: {
    session: 'sparring', hard: 'sparring', event: 'fight', block: 'Camp',
    intensity: strikingIntensity('Live sparring or fight pace.'),
    eventTypes: COMBAT_EVENT_TYPES,
  },
  theme: { accent: '#FF7A1A', illustrationId: 'kickboxing' },
  emphasis: ['press', 'legs'],
  echo: 'Kickboxing: we’ll keep your legs fresh for kicking days.',
  cardioType: 'kickboxing',
  copy: {},
});
