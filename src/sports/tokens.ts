// Sport tokens (Part 1): {session} {Session} {hard} {Hard} {event} {Event} {events} {Events} {block} {Block}.
// Lower-case token → lower-case word ("camp"); capitalised token → capitalised word ("Camp").
// Screens, reason strings and engine copy write tokens; fill() swaps in the sport's words. Pure → every sport is
// rendered in tests, and a leftover "{...}" is a test failure.
import { eventLabel, getSport, type EventTypeId } from './index';

export interface Vocab { session: string; hard: string; event: string; block: string }

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The words for a sport. eventLabel (e.g. a camp's event type, "Tournament") overrides the sport's default event
 * word, so "Tournament week" reads right for a fighter entered in a tournament.
 */
export function vocabFor(sport: string | null | undefined, eventLabel?: string | null): Vocab {
  const v = getSport(sport).vocab;
  return { session: v.session, hard: v.hard, event: (eventLabel ?? v.event).toLowerCase(), block: v.block };
}

const TOKEN = /\{(session|Session|hard|Hard|event|Event|events|Events|block|Block)\}/g;

/** "fight" → "fights", "match" → "matches". */
export const plural = (w: string): string => (/(ch|sh|s|x|z)$/i.test(w) ? `${w}es` : `${w}s`);

/** Replace every token. Unknown tokens are left as they are (and fail the token test). */
export function fill(template: string, v: Partial<Vocab> | Vocab): string {
  return template.replace(TOKEN, (_m, k: string) => {
    const lower = k.toLowerCase();
    const key = (lower === 'events' ? 'event' : lower) as keyof Vocab;
    const one = v[key] ?? DEFAULT_VOCAB[key];
    const word = lower === 'events' ? plural(one) : one;
    return k === lower ? word.toLowerCase() : cap(word);
  });
}

/** Words used when nothing is known (before the sport is chosen, or old stored reasons with no words). */
export const DEFAULT_VOCAB: Vocab = { session: 'training', hard: 'hard training', event: 'event', block: 'Camp' };

/** Fill for a sport id directly. */
export const sportFill = (template: string, sport: string | null | undefined, eventLabel?: string | null): string =>
  fill(template, vocabFor(sport, eventLabel));

/** True if a string still has a {token} in it — used by tests. */
export const hasToken = (s: string): boolean => /\{[A-Za-z]+\}/.test(s);

/** The words a plan uses: the sport's, with an active camp's event type ("Tournament") as the event word. */
export function planVocab(sport: string | null | undefined, camp?: { eventType: EventTypeId } | null): Vocab {
  return vocabFor(sport, camp ? eventLabel(sport, camp.eventType) : null);
}
