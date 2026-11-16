// "Do you lift already?" (shadow brief §4) — pure grid edits + copy for the onboarding step.
// The result is DIAGNOSTIC ONLY: it feeds the shadow reveal and is never planned from (plannerIsolation.test.ts).
import type { PriorLiftingDay, Sport, Weekday } from '../engine/types';
import { sessionWord } from '../ui/sportCopy';

type Prior = readonly PriorLiftingDay[] | null;

const sorted = (p: PriorLiftingDay[]): PriorLiftingDay[] => [...p].sort((a, b) => a.day - b.day);

/** Tap a day: mark it (not heavy) or clear it. */
export function togglePriorDay(p: Prior, day: Weekday): PriorLiftingDay[] {
  const list = p ?? [];
  return list.some((x) => x.day === day) ? list.filter((x) => x.day !== day) : sorted([...list, { day, heavyLegs: false }]);
}

/** Tap "Heavy legs": flip it; on an unmarked day it marks the day as heavy. */
export function togglePriorHeavy(p: Prior, day: Weekday): PriorLiftingDay[] {
  const list = p ?? [];
  if (!list.some((x) => x.day === day)) return sorted([...list, { day, heavyLegs: true }]);
  return list.map((x) => (x.day === day ? { ...x, heavyLegs: !x.heavyLegs } : x));
}

/** `onboarding_prior_lifting` props. */
export function priorLiftingProps(p: Prior): { entered: boolean; days: number; heavyLegDays: number } {
  const list = finalizePrior(p) ?? [];
  return { entered: list.length > 0, days: list.length, heavyLegDays: list.filter((x) => x.heavyLegs).length };
}

/** What gets saved: nothing marked means the same as skipping. */
export function finalizePrior(p: Prior): PriorLiftingDay[] | null {
  return p && p.length > 0 ? sorted([...p]) : null;
}

export function priorSubtitle(sport: Sport | null | undefined): string {
  return `Tap the days you lift now, and mark the ones with heavy legs. We’ll show how they line up with your ${sessionWord(sport)}.`;
}

/** What counts as heavy legs — shown once under the grid. No sport words. */
export const HEAVY_LEGS_HINT = 'Heavy legs = loaded squats, deadlifts or lunges. Leave it off for upper body or light work.';

export function priorSummary(p: Prior): string {
  if (!p || p.length === 0) return '';
  const heavy = p.filter((x) => x.heavyLegs).length;
  const days = `${p.length} lifting day${p.length === 1 ? '' : 's'}`;
  return heavy > 0 ? `${days} · ${heavy} with heavy legs` : days;
}

export function priorRowLabel(dayLabel: string, entry: PriorLiftingDay | undefined): string {
  if (!entry) return `${dayLabel}: no lifting. Tap to add`;
  return `${dayLabel}: lifting${entry.heavyLegs ? ', heavy legs' : ''}. Tap to remove`;
}
