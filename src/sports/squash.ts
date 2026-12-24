import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const squash = defineSport({
  id: 'squash',
  displayName: 'Squash',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.squash',
  vocab: {
    session: 'squash', hard: 'match play', event: 'match', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Drills and technique.' },
      moderate: { label: 'Moderate', example: 'Practice games and drills.' },
      hard: { label: 'Hard', example: 'Matches and hard practice games.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'match', label: 'Match' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#FFC857', illustrationId: 'individual' },
  emphasis: ['legs'],
  echo: 'Squash: we’ll keep your legs fresh for match play.',
  cardioType: 'squash',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
