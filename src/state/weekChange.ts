// "What changed" after a one-week change (§3.4): "Moved Thursday sparring to Friday — legs moved to Tuesday."
// Pure; compares the week before and after the change. Only unstarted, future lifts can move.
import { HARD_WORD } from '../engine/copy';
import type { PlannedSession, SessionKind, Sport, SportSession, Weekday, WeekOverride } from '../engine/types';
import { weekdayOf } from '../engine';

const DAY: readonly string[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const LIFT_WORD: Record<SessionKind, string> = {
  full_body: 'full body', upper: 'upper body', lower: 'legs', lower_light: 'light legs',
  power: 'power', strength_endurance: 'conditioning', recovery: 'recovery',
};

const sportWord = (s: SportSession | undefined, sport: Sport) => (s?.intensity === 'hard' ? HARD_WORD[sport] : 'training');

function sportPart(o: Omit<WeekOverride, 'id' | 'weekStart'>, before: readonly SportSession[], sport: Sport): string {
  const s = before.find((x) => x.id === o.sportSessionId);
  if (o.op === 'move' && s && o.weekday !== undefined) return `Moved ${DAY[s.weekday]} ${sportWord(s, sport)} to ${DAY[o.weekday]}`;
  if (o.op === 'drop' && s) return `Dropped ${DAY[s.weekday]} ${sportWord(s, sport)}`;
  if (o.op === 'add' && o.weekday !== undefined) return `Added ${o.intensity === 'hard' ? HARD_WORD[sport] : 'training'} on ${DAY[o.weekday]}`;
  return 'Training changed this week';
}

/** Lifts that moved day or changed kind, in the order they appear after the change. */
function liftPart(before: readonly PlannedSession[], after: readonly PlannedSession[]): string {
  const changes: string[] = [];
  const unmatched = [...before];
  for (const a of after) {
    const same = unmatched.findIndex((b) => b.date === a.date && b.kind === a.kind);
    if (same !== -1) { unmatched.splice(same, 1); continue; }
    const moved = unmatched.findIndex((b) => b.kind === a.kind);
    if (moved !== -1) {
      unmatched.splice(moved, 1);
      changes.push(`${LIFT_WORD[a.kind]} moved to ${DAY[weekdayOf(a.date) as Weekday]}`);
      continue;
    }
    const swapped = unmatched.findIndex((b) => b.date === a.date);
    if (swapped !== -1) {
      const b = unmatched.splice(swapped, 1)[0];
      changes.push(`${DAY[weekdayOf(a.date) as Weekday]} is ${LIFT_WORD[a.kind]} instead of ${LIFT_WORD[b.kind]}`);
      continue;
    }
    changes.push(`${LIFT_WORD[a.kind]} added on ${DAY[weekdayOf(a.date) as Weekday]}`);
  }
  for (const b of unmatched) changes.push(`${DAY[weekdayOf(b.date) as Weekday]} ${LIFT_WORD[b.kind]} dropped`);
  return changes.length ? changes.join(', ') : 'your lifting stays the same';
}

export function describeWeekChange(
  o: Omit<WeekOverride, 'id' | 'weekStart'>,
  sportBefore: readonly SportSession[],
  liftsBefore: readonly PlannedSession[],
  liftsAfter: readonly PlannedSession[],
  sport: Sport,
): string {
  return `${sportPart(o, sportBefore, sport)} — ${liftPart(liftsBefore, liftsAfter)}.`;
}
