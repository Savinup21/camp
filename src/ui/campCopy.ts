import { campStatus, PHASE_LABEL, type CampStatus } from '../engine';
import type { Camp } from '../engine/types';
import { localToday } from '../lib/ids';

/** One line on how far out an event is and where camp starts. */
export function campLine(eventDate: string, today = localToday()): string {
  const s = campStatus({ id: 'draft', eventDate, eventType: 'fight', createdAt: today, active: true }, today);
  if (s.phase === 'general') return `${s.weeksOut} weeks out — we’ll train normally and start camp at 12 weeks.`;
  return `${s.weeksOut <= 1 ? 'Under a week' : `${s.weeksOut} weeks`} out — camp starts in the ${PHASE_LABEL[s.phase].toLowerCase()} phase.`;
}

export const EVENT_LABEL: Record<Camp['eventType'], string> = { fight: 'Fight', tournament: 'Tournament', match: 'Match' };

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
