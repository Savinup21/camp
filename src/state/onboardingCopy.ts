// Onboarding 2.0 copy (D21): mirrors the athlete's answers back. Pure + tested.
// Honesty rule: only real training principles the engine actually applies — no invented stats or testimonials.
import type { Sport, SportSession, Weekday } from '../engine/types';
import { getSport } from '../sports';
import { sportFill } from '../sports/tokens';
import { sessionWord } from '../ui/sportCopy';
import type { Draft, Pain } from './onboardingDraft';

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** "What's hardest" options; the first names their own session word (§ no hard-coded sport words). */
export const painsFor = (sport: Sport | null): { value: Pain; label: string }[] => [
  { value: 'flat_for_sparring', label: `Lifting leaves me flat for ${sessionWord(sport)}` },
  { value: 'what_to_lift', label: 'I don’t know what to lift' },
  // Weight classes are a combat-sport thing; other sports don't get the option.
  ...(getSport(sport).family === 'combat' ? [{ value: 'making_weight' as const, label: 'Making weight' }] : []),
  { value: 'short_on_time', label: 'Short on time' },
  { value: 'fight_coming', label: sportFill(sport ? 'I’ve got a {event} coming' : 'I’ve got a big event coming', sport) },
];

/** "Mon", "Mon and Thu", "Mon, Wed and Fri". */
export function dayList(days: readonly Weekday[]): string {
  const n = [...new Set(days)].sort((a, b) => a - b).map((d) => DAY[d]);
  if (n.length <= 1) return n[0] ?? '';
  return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}

export function hardDays(sessions: readonly SportSession[]): Weekday[] {
  return [...new Set(sessions.filter((s) => s.intensity === 'hard').map((s) => s.weekday))].sort((a, b) => a - b);
}

/** Days next to a hard day where Camp keeps heavy legs off (the day before and the day of). */
export function protectedDays(sessions: readonly SportSession[]): Weekday[] {
  const out = new Set<Weekday>();
  for (const d of hardDays(sessions)) { out.add(d); out.add(((d + 6) % 7) as Weekday); }
  return [...out].sort((a, b) => a - b);
}

export interface Insight { title: string; body: string; hard: Weekday[]; protect: Weekday[] }

/** The teaching screen, built from their own week. */
export function insightFor(draft: Pick<Draft, 'sportSessions' | 'pains' | 'sport'>): Insight {
  const word = sessionWord(draft.sport);
  const hard = hardDays(draft.sportSessions);
  const protect = protectedDays(draft.sportSessions);
  const total = draft.sportSessions.length;
  if (hard.length > 0) {
    return {
      title: `You go hard on ${dayList(hard)}`,
      body: `Heavy leg work in the day or two before hard ${word} costs you speed and gas in the rounds that matter. Camp keeps heavy legs away from those days and puts your hardest lifting where you can recover from it.`,
      hard, protect,
    };
  }
  if (total > 0) {
    return {
      title: `${total} session${total === 1 ? '' : 's'} a week — none marked hard`,
      body: `When a session turns hard on the day, tell the daily check-in. Camp moves heavy work away from it, so lifting never leaves you flat for ${word}.`,
      hard, protect,
    };
  }
  return {
    title: `Lifting that fits around your ${word}`,
    body: sportFill(`Most plans ignore your ${word}. Camp plans the lifting around it: heavy work away from hard days, lighter work when you’re beat up, and less volume as {event} day gets close.`, draft.sport),
    hard, protect,
  };
}

/** Defaults from "what's hardest" — only when the athlete hasn't already chosen. */
export function defaultsFromPains(pains: readonly Pain[]): Partial<Pick<Draft, 'sessionMinutes'>> {
  return pains.includes('short_on_time') ? { sessionMinutes: 30 } : {};
}

/** One short line under the sport choice. */
export function sportEcho(sport: Sport | null): string | null {
  return sport ? getSport(sport).echo : null;
}

/** "Building your week…" lines — personalised so the wait shows real work. */
export function buildingLines(draft: Pick<Draft, 'sportSessions' | 'sessionMinutes' | 'eventDate'>, dateLabel: (iso: string) => string): string[] {
  const hard = hardDays(draft.sportSessions);
  const lines = [
    draft.sportSessions.length > 0 ? `Reading your ${draft.sportSessions.length} training session${draft.sportSessions.length === 1 ? '' : 's'}` : 'Reading your training week',
    hard.length > 0 ? `Keeping heavy legs off ${dayList(hard)}` : 'Keeping heavy legs away from hard days',
    `Fitting ${draft.sessionMinutes}-minute sessions`,
  ];
  if (draft.eventDate) lines.push(`Building toward ${dateLabel(draft.eventDate)}`);
  return lines;
}
