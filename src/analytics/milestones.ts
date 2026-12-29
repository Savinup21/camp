// Camp 2.0 §11: lifecycle milestones, computed from local data. Pure → tested. Each fires once per install
// (trackOnce); nothing here nudges the athlete — it only measures.
import { addDays, startOfWeek } from '../engine';

export type Milestone = 'first_week_completed' | 'week3_active';

/**
 * first_week_completed: the plan's first week is over and at least one lift in it was finished.
 * week3_active: a lift finished in the plan's third week (days 14–20 from its first Monday).
 */
export function milestonesDue(planStartDate: string, today: string, completedDates: readonly string[]): Milestone[] {
  const w1 = startOfWeek(planStartDate);
  const w2 = addDays(w1, 7);
  const w3 = addDays(w1, 14);
  const w4 = addDays(w1, 21);
  const out: Milestone[] = [];
  if (today >= w2 && completedDates.some((d) => d >= planStartDate && d < w2)) out.push('first_week_completed');
  if (completedDates.some((d) => d >= w3 && d < w4 && d <= today)) out.push('week3_active');
  return out;
}
