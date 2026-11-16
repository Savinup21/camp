// "Do you lift already?" (shadow brief §4) — pure grid edits + copy for the onboarding step.
// The result is DIAGNOSTIC ONLY: it feeds the shadow reveal and is never planned from (plannerIsolation.test.ts).
import type { PriorDayType, PriorLiftingDay, Sport, Weekday } from '../engine/types';
import { sessionWord } from '../ui/sportCopy';

type Prior = readonly PriorLiftingDay[] | null;

const sorted = (p: PriorLiftingDay[]): PriorLiftingDay[] => [...p].sort((a, b) => a.day - b.day);

/** Tap a day: mark it (a light full-body day) or clear it. */
export function togglePriorDay(p: Prior, day: Weekday): PriorLiftingDay[] {
  const list = p ?? [];
  return list.some((x) => x.day === day) ? list.filter((x) => x.day !== day) : sorted([...list, { day, type: 'full', heavy: false }]);
}

/** Pick what a marked day was. Unmarked days are left alone. */
export function setPriorType(p: Prior, day: Weekday, type: PriorDayType): PriorLiftingDay[] {
  return (p ?? []).map((x) => (x.day === day ? { ...x, type } : x));
}

/** Tap "Heavy": flip it; on an unmarked day it marks a heavy full-body day. Off by default. */
export function togglePriorHeavy(p: Prior, day: Weekday): PriorLiftingDay[] {
  const list = p ?? [];
  if (!list.some((x) => x.day === day)) return sorted([...list, { day, type: 'full', heavy: true }]);
  return list.map((x) => (x.day === day ? { ...x, heavy: !x.heavy } : x));
}

/** `onboarding_prior_lifting` props. */
export function priorLiftingProps(p: Prior): { entered: boolean; days: number; heavyDays: number; legs: number; push: number; pull: number; full: number } {
  const list = finalizePrior(p) ?? [];
  const n = (t: PriorDayType) => list.filter((x) => x.type === t).length;
  return { entered: list.length > 0, days: list.length, heavyDays: list.filter((x) => x.heavy).length, legs: n('legs'), push: n('push'), pull: n('pull'), full: n('full') };
}

/** What gets saved: nothing marked means the same as skipping. */
export function finalizePrior(p: Prior): PriorLiftingDay[] | null {
  return p && p.length > 0 ? sorted([...p]) : null;
}

export function priorSubtitle(sport: Sport | null | undefined): string {
  return `Tap the days you lift now, pick what each was, and switch on Heavy for your hard ones. We’ll show how they line up with your ${sessionWord(sport)}.`;
}

/** What "Heavy" means — shown once under the grid. No sport words. */
export const HEAVY_HINT = 'Heavy = your main lifts for that day, close to your limit. Leave it off for light or technique days.';

export const PRIOR_TYPE_LABEL: Record<PriorDayType, string> = { legs: 'legs', push: 'push', pull: 'pull', full: 'full body' };

export function priorSummary(p: Prior): string {
  if (!p || p.length === 0) return '';
  const heavy = p.filter((x) => x.heavy).length;
  const days = `${p.length} lifting day${p.length === 1 ? '' : 's'}`;
  return heavy > 0 ? `${days} · ${heavy} heavy` : days;
}

export function priorRowLabel(dayLabel: string, entry: PriorLiftingDay | undefined): string {
  if (!entry) return `${dayLabel}: no lifting. Tap to add`;
  return `${dayLabel}: ${PRIOR_TYPE_LABEL[entry.type]}${entry.heavy ? ', heavy' : ''}. Tap to remove`;
}
