import { COMBAT_EVENT_TYPES, strikingIntensity } from './_shared';
import { defineSport } from './types';

// Carried over from v1.0. See boxing.ts.
export const muay_thai = defineSport({
  id: 'muay_thai',
  displayName: 'Muay Thai',
  family: 'combat',
  periodization: 'fight_camp',
  reviewed: true,
  icon: 'figure.kickboxing',
  vocab: {
    session: 'sparring', hard: 'sparring', event: 'fight', block: 'Camp',
    intensity: strikingIntensity('Live sparring, hard clinch or fight pace.'),
    eventTypes: COMBAT_EVENT_TYPES,
  },
  theme: { accent: '#F5A547', illustrationId: 'muay_thai' },
  emphasis: ['press', 'legs'],
  echo: 'Muay Thai: we’ll keep your legs fresh for kicking and clinch days.',
  cardioType: 'kickboxing',
  copy: {},
});
