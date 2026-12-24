import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const water_polo = defineSport({
  id: 'water_polo',
  displayName: 'Water polo',
  family: 'team',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.waterpolo',
  vocab: {
    session: 'practice', hard: 'hard practice or game', event: 'game', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Skills, walkthroughs, film.' },
      moderate: { label: 'Moderate', example: 'Regular practice and drills.' },
      hard: { label: 'Hard', example: 'Games, scrimmages and hard practices.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'game', label: 'Game' }, { id: 'match', label: 'Match' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#4FC3F7', illustrationId: 'team' },
  emphasis: ['press', 'pull'],
  echo: 'Water polo: we’ll keep your shoulders and pulling fresh for games.',
  cardioType: 'water_polo',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 3, inSeasonVolumeFactor: 0.7 },
});
