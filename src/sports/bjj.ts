import { defineSport } from './types';

// Carried over from v1.0. See boxing.ts.
export const bjj = defineSport({
  id: 'bjj',
  displayName: 'Brazilian jiu-jitsu',
  family: 'combat',
  periodization: 'fight_camp',
  reviewed: true,
  icon: 'figure.martial.arts',
  vocab: {
    session: 'rolling', hard: 'hard rolling', event: 'competition', block: 'Camp',
    intensity: {
      technical: { label: 'Technical', example: 'Drilling and positional work.' },
      moderate: { label: 'Moderate', example: 'Flow rolling, situational rounds.' },
      hard: { label: 'Hard', example: 'Live rolling at competition pace.' },
      varies: { label: 'Varies', example: 'Decided on the day.' },
    },
    eventTypes: [{ id: 'competition', label: 'Competition' }, { id: 'tournament', label: 'Tournament' }, { id: 'match', label: 'Match' }],
  },
  theme: { accent: '#A58BFF', illustrationId: 'bjj' },
  emphasis: ['grip', 'pull', 'neck', 'legs'],
  echo: 'Jiu-jitsu: we’ll look after your grip, neck and back.',
  cardioType: 'grappling',
  copy: {},
});
