import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const climbing = defineSport({
  id: 'climbing',
  displayName: 'Climbing',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.climbing',
  vocab: {
    session: 'climbing', hard: 'hard climbing', event: 'competition', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Easy mileage and technique.' },
      moderate: { label: 'Moderate', example: 'Volume and projects.' },
      hard: { label: 'Hard', example: 'Limit attempts and competitions.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'competition', label: 'Competition' }],
  },
  theme: { accent: '#E0A458', illustrationId: 'individual' },
  emphasis: ['pull', 'grip'],
  echo: 'Climbing: we’ll keep your pulling and grip fresh for hard climbing days.',
  cardioType: 'climbing',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
