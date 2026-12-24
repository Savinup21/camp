// Sport-token copy (B5, §6.7; all-sports brief Part 1): user-facing lines that name the athlete's session use the
// sport config's words — never a hard-coded "ring" or "sparring". Pure → every sport is rendered in tests.
import { SESSION_WORD } from '../engine/copy';
import type { Sport } from '../engine/types';
import { eventLabel, getSport } from '../sports';
import type { EventTypeId } from '../sports/types';
import { DEFAULT_VOCAB, sportFill } from '../sports/tokens';

/** The everyday word for their session — lives in the sport configs so reason copy can use it too. */
export { SESSION_WORD };

/** Before the sport is known the line stays generic. */
export const sessionWord = (sport: Sport | null | undefined): string => (sport ? SESSION_WORD[sport] : DEFAULT_VOCAB.session);

/** Copy for a sport: its own override if it has one, else the default template, tokens filled. */
const pick = (sport: Sport | null | undefined, key: 'welcome' | 'paywallHeadline' | 'campPitch' | 'recapTagline', fallback: string): string =>
  sportFill((sport ? getSport(sport).copy[key] : undefined) ?? fallback, sport);

/** Welcome promise. */
export function welcomePromise(sport: Sport | null = null): string {
  return pick(sport, 'welcome', sport ? 'Plans your lifting around your {session}.' : 'Plans your lifting around practice and games.');
}

/**
 * The pitch for building toward a date (Camp tab upsell, paywall). Sports override it with copy.campPitch; season
 * sports get the season line (Part 4).
 */
export function campPitch(sport: Sport | null | undefined): string {
  const season = !!sport && getSport(sport).periodization === 'season';
  return pick(sport, 'campPitch', season ? 'Season starting? Camp plans your whole {block}.' : '{Events} or hard {session} coming up? Camp plans your lifting around them.');
}

/** Paywall headline. */
export function paywallHeadline(sport: Sport | null | undefined): string {
  return pick(sport, 'paywallHeadline', 'Lifting that plans around your {session}.');
}

/**
 * Paywall line under the headline (Part 10c): names their sport, and their real event date when a camp is running.
 * `date` formats YYYY-MM-DD for display. Only facts the app already has; no countdown pressure.
 */
export function paywallSubline(
  sport: Sport | null | undefined,
  camp: { eventDate: string; eventType: EventTypeId } | null | undefined,
  today: string,
  date: (iso: string) => string,
): string {
  if (camp && camp.eventDate >= today) {
    return sportFill(`Week 1 is on us. Pro builds every week from here to your {event} on ${date(camp.eventDate)}, around your {session} and your check-ins.`,
      sport, eventLabel(sport, camp.eventType));
  }
  return sportFill('Week 1 is on us. Pro builds every week after it around your {session}, your check-ins and your {event}.', sport);
}

/** Check-in questions. */
export function recentQuestion(sport: Sport | null | undefined): string {
  return `Hard ${sessionWord(sport)} in the last 24 hours?`;
}
export function soonQuestion(sport: Sport | null | undefined): string {
  return `Hard ${sessionWord(sport)} later today or tomorrow?`;
}
export function soonSummary(sport: Sport | null | undefined): string {
  return `Hard ${sessionWord(sport)} soon`;
}

/** "Hard = live sparring or fight pace. Varies = decided on the day." — from the sport config's intensity examples. */
export function hardHint(sport: Sport | null | undefined): string {
  const i = getSport(sport).vocab.intensity;
  const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1).replace(/\.$/, '');
  return `Hard = ${lc(i.hard.example)}. Varies = ${lc(i.varies.example)}.`;
}
