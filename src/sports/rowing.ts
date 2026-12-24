import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const rowing = defineSport({
  id: 'rowing',
  displayName: 'Rowing',
  family: 'individual',
  periodization: 'fight_camp',
  reviewed: false,
  icon: 'figure.rower',
  vocab: {
    session: 'rowing', hard: 'hard rowing', event: 'race', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Technique and easy pieces.' },
      moderate: { label: 'Moderate', example: 'Steady state.' },
      hard: { label: 'Hard', example: 'Hard pieces and races.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'race', label: 'Race' }],
  },
  theme: { accent: '#6EC6FF', illustrationId: 'individual' },
  emphasis: ['legs', 'pull', 'grip'],
  echo: 'Rowing: we’ll keep your legs and pulling fresh for hard pieces and build toward race day.',
  cardioType: 'row',
  copy: {},
});
