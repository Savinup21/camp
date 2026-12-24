import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const cycling = defineSport({
  id: 'cycling',
  displayName: 'Cycling',
  family: 'individual',
  periodization: 'fight_camp',
  reviewed: false,
  icon: 'figure.outdoor.cycle',
  vocab: {
    session: 'riding', hard: 'hard ride', event: 'race', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Easy spins.' },
      moderate: { label: 'Moderate', example: 'Endurance rides.' },
      hard: { label: 'Hard', example: 'Intervals, group rides and races.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'race', label: 'Race' }],
  },
  theme: { accent: '#FFD166', illustrationId: 'individual' },
  emphasis: ['legs'],
  echo: 'Cycling: we’ll keep your legs fresh for hard rides and build strength toward race day.',
  cardioType: 'cycle',
  copy: {},
});
