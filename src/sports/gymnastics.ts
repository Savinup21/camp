import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const gymnastics = defineSport({
  id: 'gymnastics',
  displayName: 'Gymnastics',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.gymnastics',
  vocab: {
    session: 'practice', hard: 'hard practice or meet', event: 'meet', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Drills and conditioning.' },
      moderate: { label: 'Moderate', example: 'Routines and skill work.' },
      hard: { label: 'Hard', example: 'Meets and full routines.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'meet', label: 'Meet' }, { id: 'competition', label: 'Competition' }],
  },
  theme: { accent: '#F49AC1', illustrationId: 'individual' },
  emphasis: ['press', 'pull', 'grip'],
  echo: 'Gymnastics: we’ll build strength to support your skills and keep it fresh for meets.',
  cardioType: 'gymnastics',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
