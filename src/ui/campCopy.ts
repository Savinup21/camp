import { campStatus, daysBetween, phaseLabel, seasonPhase, seasonTimeline, type CampStatus } from '../engine';
import type { Camp, Sport } from '../engine/types';
import { localToday } from '../lib/ids';
import { eventLabel } from '../sports';
import { planVocab, sportFill } from '../sports/tokens';

/** One line on how far out an event is and where camp starts. */
export function campLine(eventDate: string, today = localToday(), sport: Sport | null = null, eventType: Camp['eventType'] = 'fight'): string {
  const s = campStatus({ id: 'draft', eventDate, eventType, createdAt: today, active: true }, today);
  if (s.phase === 'general') return sportFill(`${s.weeksOut} weeks out — we’ll train normally and start {block} at 12 weeks.`, sport);
  const phase = phaseLabel(s.phase, planVocab(sport, { eventType })).toLowerCase();
  return sportFill(`${s.weeksOut <= 1 ? 'Under a week' : `${s.weeksOut} weeks`} out — {block} starts in the ${phase} phase.`, sport);
}

/** "Fight", "Tournament", "Game": the stored event type in this sport's words. */
export const eventTypeLabel = (sport: Sport | null | undefined, id: Camp['eventType']): string => eventLabel(sport, id);

/** "6 weeks, 2 days" / "4 days" / "Tomorrow" / "Today". */
export function countdown(s: CampStatus): string {
  const d = s.daysOut;
  if (d <= 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d < 14) return `${d} days`;
  const w = Math.floor(d / 7);
  const r = d % 7;
  return r === 0 ? `${w} weeks` : `${w} weeks, ${r} day${r === 1 ? '' : 's'}`;
}

/**
 * One line on where a season stands (Part 4): "12-week season. Pre-season starts Mar 2: power first, then fresh
 * legs for games." / "In season now: fewer sets, fresh legs for games." Dates via `date` (default: as stored).
 */
export function seasonLine(start: string, end: string, today = localToday(), sport: Sport | null = null, date: (iso: string) => string = shortIso): string {
  const season = { id: 'draft', startDate: start, endDate: end, createdAt: today, active: true };
  const weeks = Math.max(1, Math.round((daysBetween(start, end) + 1) / 7));
  const phase = seasonPhase(sport, season, today);
  const pre = seasonTimeline(sport, season)[0].start;
  if (phase === 'in_season') return sportFill('In season now: fewer sets, and fresh legs for {events}.', sport);
  if (phase === 'pre_season') return sportFill(`${weeks}-week {block}. Pre-season now: power first, then fresh legs for {events}.`, sport);
  if (phase === 'post_season') return sportFill('Post-season: lighter lifting while you recover.', sport);
  return today < start
    ? sportFill(`${weeks}-week {block}. Pre-season starts ${date(pre)}: power first, then fresh legs for {events}.`, sport)
    : sportFill('This {block} is over. Add next season’s dates when you have them.', sport);
}

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Mar 2" from YYYY-MM-DD (no locale, so it's testable). */
export const shortIso = (iso: string): string => `${MONTH[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
