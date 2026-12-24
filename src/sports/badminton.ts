import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const badminton = defineSport({
  id: 'badminton',
  displayName: 'Badminton',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.badminton',
  vocab: {
    session: 'badminton', hard: 'match play', event: 'match', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Drills and technique.' },
      moderate: { label: 'Moderate', example: 'Practice games and drills.' },
      hard: { label: 'Hard', example: 'Matches and hard practice games.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'match', label: 'Match' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#C3F07A', illustrationId: 'individual' },
  emphasis: ['legs'],
  echo: 'Badminton: we’ll keep your legs fresh for match play.',
  cardioType: 'badminton',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
