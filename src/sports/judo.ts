import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const judo = defineSport({
  id: 'judo',
  displayName: 'Judo',
  family: 'combat',
  periodization: 'fight_camp',
  reviewed: false,
  icon: 'figure.martial.arts',
  vocab: {
    session: 'judo', hard: 'hard randori', event: 'competition', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Technique and uchikomi.' },
      moderate: { label: 'Moderate', example: 'Drilling and light randori.' },
      hard: { label: 'Hard', example: 'Hard randori or competition pace.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'competition', label: 'Competition' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#DADFE6', illustrationId: 'combat' },
  emphasis: ['grip', 'pull', 'neck', 'legs'],
  echo: 'Judo: we’ll build the grip, pulling and legs that throw.',
  cardioType: 'grappling',
  copy: {},
});
