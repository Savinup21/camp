// Shared pieces for sport configs. Kept small: each config still reads top to bottom on its own.
import type { SportVocab } from './types';

/** Intensity names and examples for striking sports. */
export const strikingIntensity = (hardExample: string): SportVocab['intensity'] => ({
  technical: { label: 'Technical', example: 'Drilling, pads, technique.' },
  moderate: { label: 'Moderate', example: 'Conditioning, light sparring.' },
  hard: { label: 'Hard', example: hardExample },
  varies: { label: 'Varies', example: 'Decided on the day.' },
});

export const COMBAT_EVENT_TYPES: SportVocab['eventTypes'] = [
  { id: 'fight', label: 'Fight' }, { id: 'tournament', label: 'Tournament' }, { id: 'match', label: 'Match' },
];
