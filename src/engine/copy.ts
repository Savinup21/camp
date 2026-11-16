// Coach-voice copy used by the engine's reason strings — DATA ONLY.
import type { BodyRegion, FatigueGroup, Phase, Sport } from './types';

/** The everyday word for the athlete's hard session: "your {session}". Sport words live here and nowhere else. */
export const SESSION_WORD: Record<Sport, string> = {
  boxing: 'sparring',
  kickboxing: 'sparring',
  muay_thai: 'sparring',
  mma: 'sparring',
  bjj: 'rolling',
  wrestling: 'wrestling',
  other: 'training',
};

/** What each sport needs fresh, assumed from the sport (spec 2026-11-16 §3.2). Order is display order. */
export const SPORT_NEEDS: Record<Sport, FatigueGroup[]> = {
  boxing: ['press', 'legs'],
  kickboxing: ['press', 'legs'],
  muay_thai: ['press', 'legs'],
  mma: ['press', 'pull', 'grip', 'legs'],
  bjj: ['grip', 'pull', 'neck', 'legs'],
  wrestling: ['grip', 'pull', 'neck', 'legs'],
  other: ['legs'],
};

/** How copy names heavy work on a group: "Heavy pressing light today…". */
export const GROUP_NOUN: Record<FatigueGroup, string> = {
  legs: 'heavy legs',
  press: 'heavy pressing',
  pull: 'heavy pulling',
  grip: 'heavy grip work',
  neck: 'neck work',
};

/** What "hard" means in each sport. */
export const HARD_WORD: Record<Sport, string> = {
  boxing: 'sparring',
  kickboxing: 'sparring',
  muay_thai: 'sparring',
  mma: 'sparring',
  bjj: 'hard rolling',
  wrestling: 'live wrestling',
  other: 'hard training',
};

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
  fight_week: 'Fight week',
  recovery: 'Recovery',
};

/** One sentence: what this phase is for. */
export const PHASE_PURPOSE: Record<Phase, string> = {
  general: 'Building all-round strength alongside your training.',
  base: 'Building work capacity and a strength base for camp.',
  max_strength: 'Lifting heavier now so you carry it into fight week.',
  power: 'Turning strength into speed — fewer reps, more snap.',
  taper: 'Dropping volume so you show up fresh but sharp.',
  fight_week: 'Stay loose and sharp — no loading, just primers and mobility.',
  recovery: 'Easy week after the fight — move well and let your body catch up.',
};

export const MSG = {
  sameDay: 'Lift after skill work, or at least 6 hours apart.',
  sameDayHard: 'Hard session today — lift after it, never before.',
  sameDayUnknown: 'Fight training today too — say in your check-in whether you’re lifting first or after.',
  liftBefore: 'Training after this — heavy legs swapped out so you’re fresh for it.',
  hardToday: 'Hard session already done today — legs stay light.',
  conflict: 'No clean slot for heavy legs this week — swapped to lighter strength-endurance.',
  amber: 'Bit beat up today — one less set and a little more in the tank.',
  red: 'You’re running on empty — today is recovery. You can still do the original if you’re sure.',
  sharpPain: 'Sharp pain is a reason to stop and get it checked. Today is mobility only.',
  postEvent: 'Fight’s done — a week of easy recovery before we build again.',
  fightWeekPrimer: 'Fight week — a few crisp jumps and throws, then mobility. Nothing loaded.',
  fightWeekRest: 'Right before the event — rest, or 10 minutes of mobility. Both are fine.',
  campCountdown: (weeks: number) => `Camp starts in ${weeks - 12} week${weeks - 12 === 1 ? '' : 's'}.`,
} as const;

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
