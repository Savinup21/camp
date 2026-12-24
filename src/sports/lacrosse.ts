import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const lacrosse = defineSport({
  id: 'lacrosse',
  displayName: 'Lacrosse',
  family: 'team',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.lacrosse',
  vocab: {
    session: 'practice', hard: 'hard practice or game', event: 'game', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Skills, walkthroughs, film.' },
      moderate: { label: 'Moderate', example: 'Regular practice and drills.' },
      hard: { label: 'Hard', example: 'Games, scrimmages and hard practices.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'game', label: 'Game' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#B19CFF', illustrationId: 'team' },
  emphasis: ['legs', 'grip'],
  echo: 'Lacrosse: we’ll keep your legs and grip fresh for games.',
  cardioType: 'lacrosse',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 3, inSeasonVolumeFactor: 0.7 },
});
