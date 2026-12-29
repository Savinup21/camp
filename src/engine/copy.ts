// Coach-voice copy used by the engine's reason strings — DATA ONLY.
import { bySport } from '../sports';
import { fill, type Vocab } from '../sports/tokens';
import type { BodyRegion, FatigueGroup, Phase, Sport } from './types';

/** The everyday word for the athlete's hard session: "your {session}". Derived from the sport configs (src/sports). */
export const SESSION_WORD: Record<Sport, string> = bySport((c) => c.vocab.session);

/** What each sport needs fresh (config `emphasis`, spec 2026-11-16 §3.2). Order is display order. */
export const SPORT_NEEDS: Record<Sport, FatigueGroup[]> = bySport((c) => c.emphasis);

/** How copy names heavy work on a group: "Heavy pressing light today…". */
export const GROUP_NOUN: Record<FatigueGroup, string> = {
  legs: 'heavy legs',
  press: 'heavy pressing',
  pull: 'heavy pulling',
  grip: 'heavy grip work',
  neck: 'neck work',
};

/** What "hard" means in each sport (config vocab.hard). */
export const HARD_WORD: Record<Sport, string> = bySport((c) => c.vocab.hard);

export const REGION_NAME: Record<BodyRegion, string> = {
  neck: 'neck',
  shoulder: 'shoulder',
  elbow: 'elbow',
  wrist_hand: 'wrist and hand',
  lower_back: 'lower back',
  hip: 'hip',
  knee: 'knee',
  ankle: 'ankle',
  other: 'sore spot',
};

export const PHASE_LABEL: Record<Phase, string> = {
  general: 'General',
  base: 'Base',
  max_strength: 'Max strength',
  power: 'Power',
  taper: 'Taper',
  fight_week: '{Event} week',
  recovery: 'Recovery',
  off_season: 'Off-season',
  pre_season: 'Pre-season',
  in_season: 'In-season',
  post_season: 'Post-season',
};

/** Phase name with the sport's words filled in ("Tournament week"). */
export const phaseLabel = (phase: Phase, v: Partial<Vocab>): string => fill(PHASE_LABEL[phase], v);

/** One sentence: what this phase is for. Tokens: fill with phasePurpose(). */
export const PHASE_PURPOSE: Record<Phase, string> = {
  general: 'Building all-round strength alongside your training.',
  base: 'Building work capacity and a strength base for {block}.',
  max_strength: 'Lifting heavier now so you carry it into {event} week.',
  power: 'Turning strength into speed — fewer reps, more snap.',
  taper: 'Dropping volume so you show up fresh but sharp.',
  fight_week: 'Stay loose and sharp — no loading, just primers and mobility.',
  recovery: 'Easy week after the {event} — move well and let your body catch up.',
  off_season: 'No {events} for a while — building strength and power.',
  pre_season: 'The {block} is close — shifting toward power so you start it sharp.',
  in_season: 'Keeping your strength with fewer sets, and legs fresh for {events}.',
  post_season: 'Lighter lifting and mobility while you recover from the {block}.',
};

/** What this phase is for, in the sport's words. */
export const phasePurpose = (phase: Phase, v: Partial<Vocab>): string => fill(PHASE_PURPOSE[phase], v);

/** Templates: {tokens} are filled with the sport's words (src/sports/tokens.ts fill). */
export const MSG = {
  sameDay: 'Lift after skill work, or at least 6 hours apart.',
  sameDayHard: 'Hard session today — lift after it, never before.',
  sameDayUnknown: 'Training today too — say in your check-in whether you’re lifting first or after.',
  liftBefore: 'Training after this — heavy legs swapped out so you’re fresh for it.',
  hardToday: 'Hard session already done today — legs stay light.',
  conflict: 'No clean slot for heavy legs this week — swapped to lighter strength-endurance.',
  amber: 'Bit beat up today — one less set and a little more in the tank.',
  red: 'You’re running on empty — today is recovery. You can still do the original if you’re sure.',
  sharpPain: 'Sharp pain: rest from lifting today and get it assessed by a qualified professional, like a physio or doctor.',
  postEvent: '{Event}’s done — a week of easy recovery before we build again.',
  fightWeekPrimer: '{Event} week — a few crisp jumps and throws, then mobility. Nothing loaded.',
  fightWeekRest: 'Right before the {event} — rest, or 10 minutes of mobility. Both are fine.',
  campCountdown: (weeks: number) => `{Block} starts in ${weeks - 12} week${weeks - 12 === 1 ? '' : 's'}.`,
} as const;

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
