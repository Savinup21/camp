// Empty-state lines (design polish Part 4). Coach voice; sport words only through tokens. Pure → tested.
import type { Sport } from '../engine/types';

/** The event a camp builds toward, per sport (used where no event type is known yet). */
const EVENT_WORD: Record<Sport, string> = {
  boxing: 'fight', kickboxing: 'fight', muay_thai: 'fight', mma: 'fight',
  bjj: 'competition', wrestling: 'match', other: 'event',
};
export const eventWord = (sport: Sport | null | undefined): string => (sport ? EVENT_WORD[sport] : 'event');

export const EMPTY = {
  noSessions: { line: 'Your first session shows up here.', action: 'Go to Today' },
  chart: { line: 'Two sessions in and your chart starts.' },
  freeWeekDone: { line: 'Your free week’s done. Pro keeps the plan moving.', action: 'See Pro' },
  syncError: { line: 'Couldn’t back up — your data is safe on this phone.', action: 'Try again' },
} as const;

export function noFightLine(sport: Sport | null | undefined): string {
  return `No ${eventWord(sport)} booked. Add a date and Camp builds toward it.`;
}
