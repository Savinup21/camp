import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const golf = defineSport({
  id: 'golf',
  displayName: 'Golf',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.golf',
  vocab: {
    session: 'golf', hard: 'tournament play', event: 'tournament', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Range and short game.' },
      moderate: { label: 'Moderate', example: 'Practice rounds.' },
      hard: { label: 'Hard', example: 'Tournament rounds.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'tournament', label: 'Tournament' }, { id: 'competition', label: 'Competition' }],
  },
  theme: { accent: '#6DD48F', illustrationId: 'individual' },
  emphasis: ['grip'],
  echo: 'Golf: we’ll build rotational strength and keep your grip fresh for tournament play.',
  cardioType: 'golf',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
