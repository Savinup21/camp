import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const tennis = defineSport({
  id: 'tennis',
  displayName: 'Tennis',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.tennis',
  vocab: {
    session: 'tennis', hard: 'match play', event: 'match', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Drills and technique.' },
      moderate: { label: 'Moderate', example: 'Practice sets and drills.' },
      hard: { label: 'Hard', example: 'Matches and hard practice sets.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'match', label: 'Match' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#D6F24A', illustrationId: 'individual' },
  emphasis: ['legs', 'grip'],
  echo: 'Tennis: we’ll keep your legs fresh for match play and build the power behind your serve.',
  cardioType: 'tennis',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
