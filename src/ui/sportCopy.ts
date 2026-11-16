// Sport-token copy (B5, §6.7): user-facing lines that name the athlete's hard session use these tokens —
// never a hard-coded "ring" or "sparring". Pure → every sport is rendered in tests.
import { SESSION_WORD } from '../engine/copy';
import type { Sport } from '../engine/types';

/** The everyday word for their hard session — lives in the engine so reason copy can use it too. */
export { SESSION_WORD };

/** Before the sport is known (Welcome) the line stays generic. */
const GENERIC = 'fight training';

export const sessionWord = (sport: Sport | null | undefined): string => (sport ? SESSION_WORD[sport] : GENERIC);

/** Welcome promise (replaces "Your lifting knows what you did in the ring"). */
export function welcomePromise(sport: Sport | null = null): string {
  return `Plans your lifting around your ${sessionWord(sport)}.`;
}

/** Paywall headline. */
export function paywallHeadline(sport: Sport | null | undefined): string {
  return `Lifting that plans around your ${sessionWord(sport)}.`;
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
