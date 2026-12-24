import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const volleyball = defineSport({
  id: 'volleyball',
  displayName: 'Volleyball',
  family: 'team',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.volleyball',
  vocab: {
    session: 'practice', hard: 'hard practice or match', event: 'match', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Skills, walkthroughs, film.' },
      moderate: { label: 'Moderate', example: 'Regular practice and drills.' },
      hard: { label: 'Hard', example: 'Matches, scrimmages and hard practices.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'match', label: 'Match' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#7FD3FF', illustrationId: 'team' },
  emphasis: ['legs', 'press'],
  echo: 'Volleyball: we’ll build the legs you jump with and keep them fresh for matches.',
  cardioType: 'volleyball',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 3, inSeasonVolumeFactor: 0.7 },
});
