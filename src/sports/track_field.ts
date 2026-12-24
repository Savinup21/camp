import { defineSport } from './types';

// DRAFT (all-sports Part 4): written without coach review, so TestFlight only (rule 11). A coach for this sport
// reads the words, emphasis and season numbers before it joins PRODUCTION_SPORTS.
export const track_field = defineSport({
  id: 'track_field',
  displayName: 'Track and field',
  family: 'individual',
  periodization: 'season',
  reviewed: false,
  icon: 'figure.track.and.field',
  vocab: {
    session: 'practice', hard: 'hard workout or meet', event: 'meet', block: 'Season',
    intensity: {
      technical: { label: 'Technical', example: 'Drills and technique.' },
      moderate: { label: 'Moderate', example: 'Tempo and general training.' },
      hard: { label: 'Hard', example: 'Meets and hard workouts.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'meet', label: 'Meet' }, { id: 'competition', label: 'Competition' }],
  },
  theme: { accent: '#FF6B6B', illustrationId: 'individual' },
  emphasis: ['legs'],
  echo: 'Track and field: we’ll keep your legs fresh for meets and build the power you sprint and jump with.',
  cardioType: 'run',
  copy: {},
  // DRAFT — coach review
  seasonDefaults: { preSeasonWeeks: 6, postSeasonWeeks: 2, inSeasonVolumeFactor: 0.75 },
});
