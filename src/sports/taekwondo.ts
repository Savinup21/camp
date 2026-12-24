import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const taekwondo = defineSport({
  id: 'taekwondo',
  displayName: 'Taekwondo',
  family: 'combat',
  periodization: 'fight_camp',
  reviewed: false,
  icon: 'figure.kickboxing',
  vocab: {
    session: 'taekwondo', hard: 'hard sparring', event: 'competition', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Patterns and technique.' },
      moderate: { label: 'Moderate', example: 'Drills and light sparring.' },
      hard: { label: 'Hard', example: 'Hard sparring or competition pace.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'competition', label: 'Competition' }, { id: 'tournament', label: 'Tournament' }],
  },
  theme: { accent: '#5B9DFF', illustrationId: 'combat' },
  emphasis: ['legs'],
  echo: 'Taekwondo: we’ll keep your legs fresh for hard sparring and build the power you kick with.',
  cardioType: 'martial_arts',
  copy: {},
});
