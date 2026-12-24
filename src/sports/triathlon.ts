import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const triathlon = defineSport({
  id: 'triathlon',
  displayName: 'Triathlon',
  family: 'individual',
  periodization: 'fight_camp',
  reviewed: false,
  icon: 'figure.open.water.swim',
  vocab: {
    session: 'training', hard: 'hard session', event: 'race', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Easy sessions and technique.' },
      moderate: { label: 'Moderate', example: 'Steady endurance work.' },
      hard: { label: 'Hard', example: 'Intervals, bricks and races.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'race', label: 'Race' }],
  },
  theme: { accent: '#9AE6B4', illustrationId: 'individual' },
  emphasis: ['legs'],
  echo: 'Triathlon: we’ll keep your legs fresh for key sessions and build strength toward race day.',
  cardioType: null,
  copy: {},
});
