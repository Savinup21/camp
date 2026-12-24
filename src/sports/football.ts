import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const football = defineSport({
  id: 'football',
  displayName: 'American football',
  family: 'team',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.american.football',
  vocab: {
    session: 'practice', hard: 'hard practice or game', event: 'game', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Skills, walkthroughs, film.' },
      moderate: { label: 'Moderate', example: 'Regular practice and drills.' },
      hard: { label: 'Hard', example: 'Games, scrimmages and hard practices.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'game', label: 'Game' }],
  },
  theme: { accent: '#E0B25E', illustrationId: 'team' },
  emphasis: ['legs', 'press', 'neck'],
  echo: 'Football: we’ll build strength for contact and keep your legs fresh for game day.',
  cardioType: 'american_football',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 3, inSeasonVolumeFactor: 0.7 },
});
