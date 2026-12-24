import { defineSport } from './types';

// Neutral fallback: any sport without its own config, and any unknown stored id. Generic words, neutral accent.
// Stays fight_camp (a date-driven build) until season mode exists (Part 4).
export const other = defineSport({
  id: 'other',
  displayName: 'Other sport',
  family: 'individual',
  periodization: 'fight_camp',
  reviewed: true,
  icon: 'figure.run',
  vocab: {
    session: 'training', hard: 'hard training', event: 'event', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Skill work and drills.' },
      moderate: { label: 'Moderate', example: 'Steady training.' },
      hard: { label: 'Hard', example: 'Game pace or your hardest sessions.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'competition', label: 'Competition' }, { id: 'game', label: 'Game' }, { id: 'race', label: 'Race' }, { id: 'match', label: 'Match' }],
  },
  theme: { accent: '#B8C4D6', illustrationId: 'other' },
  emphasis: ['legs'],
  echo: 'We’ll plan the lifting around whatever you train.',
  cardioType: null,
  // Speaks to any athlete who lifts around practice and games (Part 9b).
  copy: { welcome: 'Plans your lifting around practice and games.' },
});
