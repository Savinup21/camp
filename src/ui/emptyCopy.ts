// Empty-state lines (design polish Part 4). Coach voice; sport words only through the sport config. Pure → tested.
import type { Sport } from '../engine/types';
import { getSport } from '../sports';
import { DEFAULT_VOCAB, sportFill } from '../sports/tokens';

/** The event a camp builds toward, per sport (used where no event type is known yet). */
export const eventWord = (sport: Sport | null | undefined): string => (sport ? getSport(sport).vocab.event : DEFAULT_VOCAB.event);

export const EMPTY = {
  noSessions: { line: 'Your first session shows up here.', action: 'Go to Today' },
  chart: { line: 'Two sessions in and your chart starts.' },
  freeWeekDone: { line: 'Weeks ahead are planned with Pro. This week stays free.', action: 'See Pro' },
  syncError: { line: 'Couldn’t back up — your data is safe on this phone.', action: 'Try again' },
} as const;

export function noFightLine(sport: Sport | null | undefined): string {
  const own = sport ? getSport(sport).copy.empty?.noEvent : undefined;
  return sportFill(own ?? 'No {event} booked. Add a date and Camp builds toward it.', sport);
}
