// Onboarding reveal (shadow brief §5): their week → Camp's week → paywall. Pure: decides the case and every line.
// Rules: the prior schedule is diagnostic only; never invent a conflict; never claim a fix that wasn't made.
import { addDays, WEEKDAY_NAMES, weekdayOf } from '../engine/dates';
import { groupPhrase, SPORT_NEEDS } from '../engine/groups';
import { reason } from '../engine/reasons';
import { groupsWithoutCleanDay } from '../engine/schedule';
import {
  computeShadows, liftingFromPlan, liftingFromPrior, SHADOW_HOURS, type ShadowAnalysis, type ShadowConflict, type ShadowSource,
} from '../engine/shadow';
import type { Intensity, PlannedSession, PriorLiftingDay, Reason, Sport, SportSession } from '../engine/types';
import { sessionWord } from '../ui/sportCopy';

/**
 * skipped  — no prior lifting, or no hard sessions to compare against: show Camp's week as before.
 * clean    — their week already clears every hard session: say so, show what Camp adds instead.
 * moved    — Camp places heavy legs on a clean day.
 * removed  — Camp has no heavy legs this week (safety, equipment, camp phase): the conflict is gone, nothing was "moved".
 * no_slot  — their sport week has no clean day for heavy legs at all: say so; no fix is claimed.
 */
export type RevealCase = 'skipped' | 'clean' | 'moved' | 'removed' | 'no_slot';

export interface Reveal {
  case: RevealCase;
  weekStart: string;
  /** Their current week. null when skipped because they gave no schedule. */
  before: ShadowAnalysis | null;
  after: ShadowAnalysis;
  /** Dated lifts incl. the 2-day lookback (recurring week), so shadows wrap Sunday → Monday on both sides. */
  beforeLifts: ShadowSource[];
  afterLifts: ShadowSource[];
  /** The beat-two line (beat one for `clean`). null when skipped. */
  reason: Reason | null;
  /** `clean` only: what Camp adds instead of a fix. */
  adds: readonly string[];
}

/** No sport words, no medical claims. */
export const CAMP_ADDS: readonly string[] = [
  'Loads go up as you log, week to week.',
  'A lighter week when your check-ins say you’re worn down.',
  'Book a fight and the plan builds a camp toward it.',
];

export interface RevealInput {
  prior: readonly PriorLiftingDay[] | null;
  /** Camp's generated plan for the FULL week (Mon–Sun), so both sides cover the same seven days. */
  campWeek: readonly PlannedSession[];
  sportSessions: readonly SportSession[];
  sport: Sport;
  /** Monday. */
  weekStart: string;
}

const LOOKBACK_DAYS = SHADOW_HOURS / 24;

/** Camp's week as a recurring week: its last two days also cast into this Monday/Tuesday. */
function campLifts(week: readonly PlannedSession[], weekStart: string): ShadowSource[] {
  const lifts = liftingFromPlan(week);
  const tail = lifts
    .filter((l) => l.date >= addDays(weekStart, 7 - LOOKBACK_DAYS))
    .map((l) => ({ ...l, id: `${l.id}~prev`, date: addDays(l.date, -7) }));
  return [...tail, ...lifts];
}

export function buildReveal(input: RevealInput): Reveal {
  const { weekStart, sport, sportSessions } = input;
  const analyse = (liftingSessions: ShadowSource[]) => computeShadows({ liftingSessions, sportSessions, sport, fromDate: weekStart, days: 7 });
  const afterLifts = campLifts(input.campWeek, weekStart);
  const after = analyse(afterLifts);
  const session = sessionWord(sport);
  const base = { weekStart, after, afterLifts, adds: [] as readonly string[] };

  if (!input.prior || input.prior.length === 0) return { ...base, case: 'skipped', before: null, beforeLifts: [], reason: null };
  const beforeLifts = liftingFromPrior(input.prior, weekStart, 7);
  const before = analyse(beforeLifts);
  if (before.hardSessionsTotal === 0) return { ...base, case: 'skipped', before, beforeLifts, reason: null };
  if (before.hardSessionsShadowed === 0) {
    return { ...base, case: 'clean', before, beforeLifts, reason: reason('shadow_clear', { session }), adds: CAMP_ADDS };
  }
  // No slot: a main group that shadowed their week has no clean day in it at all (spec §3.6).
  const shadowedBy = new Set(before.conflicts.flatMap((c) => c.groups));
  const stuck = groupsWithoutCleanDay(sportSessions, SPORT_NEEDS[sport]).filter((g) => shadowedBy.has(g));
  if (stuck.length > 0 || after.hardSessionsShadowed > 0) {
    return { ...base, case: 'no_slot', before, beforeLifts, reason: reason('shadow_none_possible', { session }) };
  }
  const needs = SPORT_NEEDS[sport];
  const campHeavy = afterLifts.filter((l) => l.date >= weekStart && l.heavy.some((g) => needs.includes(g)));
  if (campHeavy.length === 0) return { ...base, case: 'removed', before, beforeLifts, reason: reason('shadow_removed', { session }) };
  const day = WEEKDAY_NAMES[weekdayOf(campHeavy[0].date)];
  const what = groupPhrase(campHeavy[0].heavy.filter((g) => needs.includes(g)));
  return { ...base, case: 'moved', before, beforeLifts, reason: reason('shadow_moved', { what, day, session }) };
}

/**
 * `reveal_shown` props. shadowedBefore is null without a prior schedule — never a fake 0, so the
 * premise view (how many athletes arrive with a conflict) only counts real answers.
 */
export function revealShownProps(r: Reveal): {
  hadPrior: boolean; shadowedBefore: number | null; shadowedAfter: number; totalHard: number; case: RevealCase;
} {
  return {
    hadPrior: r.before !== null,
    shadowedBefore: r.before ? r.before.hardSessionsShadowed : null,
    shadowedAfter: r.after.hardSessionsShadowed,
    totalHard: r.after.hardSessionsTotal,
    case: r.case,
  };
}

/** Beat one, large. The count is exact — it is the claim the feature rests on. */
export function revealHeadline(shadowed: number, total: number, sport: Sport): string {
  return `In ${shadowed} of your ${total} hard ${sessionWord(sport)} session${total === 1 ? '' : 's'}, you arrive under a shadow.`;
}

const INTENSITY_WORD: Record<Intensity, string> = { hard: 'hard ', moderate: 'moderate ', varies: '', technical: '' };

/** VoiceOver line for one shadowed session — the shadow is never the only carrier of meaning. */
export function shadowA11y(c: ShadowConflict, lifts: readonly ShadowSource[], sport: Sport): string {
  const what = `${WEEKDAY_NAMES[weekdayOf(c.date)]} ${INTENSITY_WORD[c.intensity]}${sessionWord(sport)}`;
  if (c.orderUnknown) return `${what}, same day as heavy legs — fine if you lift after it`;
  const src = lifts.find((l) => l.id === c.sourceSessionId);
  const from = src ? `${WEEKDAY_NAMES[weekdayOf(src.date)]}’s heavy legs` : 'heavy legs';
  return `${what}, arriving under a shadow from ${from}`;
}
