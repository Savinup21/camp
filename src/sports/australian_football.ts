import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const australian_football = defineSport({
  id: 'australian_football',
  displayName: 'Australian football',
  family: 'team',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.australian.football',
  vocab: {
    session: 'training', hard: 'hard training or game', event: 'game', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Skills and walkthroughs.' },
      moderate: { label: 'Moderate', example: 'Main training and drills.' },
      hard: { label: 'Hard', example: 'Games and hard training.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'game', label: 'Game' }],
  },
  theme: { accent: '#FFB347', illustrationId: 'team' },
  emphasis: ['legs', 'press'],
  echo: 'Australian football: we’ll build strength for contact and keep your legs fresh for games.',
  cardioType: null,
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 3, inSeasonVolumeFactor: 0.7 },
});
