import { defineSport } from './types';

// Carried over from v1.0. See boxing.ts.
export const wrestling = defineSport({
  id: 'wrestling',
  displayName: 'Wrestling',
  family: 'combat',
  periodization: 'fight_camp',
  reviewed: true,
  icon: 'figure.wrestling',
  vocab: {
    session: 'wrestling', hard: 'live wrestling', event: 'match', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Drilling and technique.' },
      moderate: { label: 'Moderate', example: 'Situational and conditioning.' },
      hard: { label: 'Hard', example: 'Live wrestling or competition pace.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'match', label: 'Match' }, { id: 'tournament', label: 'Tournament' }, { id: 'meet', label: 'Meet' }],
  },
  theme: { accent: '#2EC4B6', illustrationId: 'wrestling' },
  emphasis: ['grip', 'pull', 'neck', 'legs'],
  echo: 'Wrestling: we’ll build the neck, grip and legs that take shots.',
  cardioType: 'wrestling',
  copy: {},
});
