import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const swimming = defineSport({
  id: 'swimming',
  displayName: 'Swimming',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.pool.swim',
  vocab: {
    session: 'swim practice', hard: 'hard practice or meet', event: 'meet', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Drills and technique.' },
      moderate: { label: 'Moderate', example: 'Aerobic sets.' },
      hard: { label: 'Hard', example: 'Meets and hard sets.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'meet', label: 'Meet' }, { id: 'race', label: 'Race' }],
  },
  theme: { accent: '#38BDF8', illustrationId: 'individual' },
  emphasis: ['pull', 'press'],
  echo: 'Swimming: we’ll keep your pulling and shoulders fresh for hard sets and meets.',
  cardioType: 'swim',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
