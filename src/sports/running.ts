import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const running = defineSport({
  id: 'running',
  displayName: 'Running',
  family: 'individual',
  periodization: 'fight_camp',
  reviewed: false,
  icon: 'figure.run',
  vocab: {
    session: 'running', hard: 'hard run', event: 'race', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Easy runs and drills.' },
      moderate: { label: 'Moderate', example: 'Steady runs.' },
      hard: { label: 'Hard', example: 'Intervals, tempo and races.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'race', label: 'Race' }],
  },
  theme: { accent: '#FF7F50', illustrationId: 'individual' },
  emphasis: ['legs'],
  echo: 'Running: we’ll keep your legs fresh for hard runs and build strength toward race day.',
  cardioType: 'run',
  copy: {},
});
