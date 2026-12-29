// Camp 2.0 §3.3: the compact onboarding demo that replaced the shadow reveal. Pure → tested.
// One hypothetical heavy-leg session the day before the athlete's first hard sport day, and what Camp's real week
// does on that day instead. No claims about injuries or guaranteed performance — only what the plan does.
import type { PlannedSession, SessionKind, SportSession, Weekday } from '../engine/types';

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const LABEL: Record<SessionKind, string> = {
  full_body: 'Full body', upper: 'Upper body', lower: 'Lower body', lower_light: 'Light legs', power: 'Power',
  strength_endurance: 'Strength-endurance', recovery: 'Recovery',
};
const HEAVY_LEGS: SessionKind[] = ['lower', 'full_body'];

export interface ConflictDemo {
  hardDay: string;
  /** The day before the hard session: where a generic plan would put heavy legs. */
  day: string;
  current: string;
  campAction: 'modified' | 'moved' | 'kept_off';
  camp: string;
  /** One sentence, no claims beyond what the plan does. */
  reason: string;
}

const weekdayOf = (iso: string): Weekday => ((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7) as Weekday;

/** null when there is no hard sport day to demonstrate with. `week` = Camp's generated Mon–Sun week. */
export function conflictDemo(sport: readonly SportSession[], week: readonly PlannedSession[], hardWord: string): ConflictDemo | null {
  const hard = [...new Set(sport.filter((s) => s.intensity === 'hard').map((s) => s.weekday))].sort((a, b) => a - b)[0];
  if (hard === undefined) return null;
  const before = ((hard + 6) % 7) as Weekday;
  const onBefore = week.find((s) => weekdayOf(s.date) === before);
  const legs = week.find((s) => HEAVY_LEGS.includes(s.kind) && weekdayOf(s.date) !== before);
  const base = { hardDay: DAY[hard], day: DAY[before], current: `Heavy legs on ${DAY[before]}` };
  const reason = `Hard ${hardWord} on ${DAY[hard]}, so Camp keeps heavy leg work off ${DAY[before]}.`;
  if (onBefore && !HEAVY_LEGS.includes(onBefore.kind)) {
    return { ...base, campAction: 'modified', camp: `${LABEL[onBefore.kind]} on ${DAY[before]}`, reason };
  }
  if (onBefore) {
    return { ...base, campAction: 'modified', camp: `${LABEL[onBefore.kind]} on ${DAY[before]}, legs kept light`, reason };
  }
  if (legs) return { ...base, campAction: 'moved', camp: `${LABEL[legs.kind]} moved to ${DAY[weekdayOf(legs.date)]}`, reason };
  return { ...base, campAction: 'kept_off', camp: `No heavy legs on ${DAY[before]}`, reason };
}
