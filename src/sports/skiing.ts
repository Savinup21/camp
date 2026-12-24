import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const skiing = defineSport({
  id: 'skiing',
  displayName: 'Skiing',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.skiing.downhill',
  vocab: {
    session: 'skiing', hard: 'hard skiing or racing', event: 'race', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Drills and technique.' },
      moderate: { label: 'Moderate', example: 'Free skiing and training runs.' },
      hard: { label: 'Hard', example: 'Races and hard training days.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'race', label: 'Race' }, { id: 'competition', label: 'Competition' }],
  },
  theme: { accent: '#A5C8FF', illustrationId: 'individual' },
  emphasis: ['legs'],
  echo: 'Skiing: we’ll build leg strength for the slope and keep it fresh for race days.',
  cardioType: 'skiing',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
