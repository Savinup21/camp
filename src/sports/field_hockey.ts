import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const field_hockey = defineSport({
  id: 'field_hockey',
  displayName: 'Field hockey',
  family: 'team',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.field.hockey',
  vocab: {
    session: 'practice', hard: 'hard practice or match', event: 'match', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Skills, walkthroughs, film.' },
      moderate: { label: 'Moderate', example: 'Regular practice and drills.' },
      hard: { label: 'Hard', example: 'Matches, scrimmages and hard practices.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'match', label: 'Match' }, { id: 'game', label: 'Game' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#5FD3B0', illustrationId: 'team' },
  emphasis: ['legs'],
  echo: 'Field hockey: we’ll keep your legs fresh for matches.',
  cardioType: 'field_hockey',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 3, inSeasonVolumeFactor: 0.7 },
});
