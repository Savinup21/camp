import { getSport, listSports } from '../sports';
import type { AdjustmentReason, AgeBand, Equipment, Experience, Goal, Reason, SessionKind, Sport, Variant } from '../engine/types';

/** Every sport the build offers (src/sports registry: production sports in production, all configs in TestFlight). */
export const SPORTS: { value: Sport; label: string }[] = listSports().map((c) => ({ value: c.id, label: c.displayName }));
/** Label for any stored sport id, offered or not (e.g. a draft sport picked in TestFlight). */
export const sportName = (id: Sport): string => getSport(id).displayName;

export const EXPERIENCE: { value: Experience; label: string; short: string; detail: string }[] = [
  { value: 'new', label: 'Beginner', short: 'Beginner', detail: 'Under a year, or never followed a plan' },
  { value: 'intermediate', label: 'Intermediate', short: 'Intermediate', detail: '1–3 years, comfortable with the main lifts' },
  { value: 'experienced', label: 'Experienced', short: 'Experienced', detail: '3+ years of consistent lifting' },
];

/** Onboarding also offers 'Under 13', which blocks (§3.1). */
export const AGE_OPTIONS: { value: AgeBand | 'under_13'; label: string }[] = [
  { value: 'under_13', label: 'Under 13' },
  { value: '13_15', label: '13–15' },
  { value: '16_17', label: '16–17' },
  { value: '18_plus', label: '18+' },
];

export const AGE_BANDS: { value: AgeBand; label: string }[] = [
  { value: '13_15', label: '13–15' },
  { value: '16_17', label: '16–17' },
  { value: '18_plus', label: '18+' },
];

export const EQUIPMENT: { value: Exclude<Equipment, 'bodyweight'>; label: string }[] = [
  { value: 'barbell', label: 'Barbell + plates' },
  { value: 'trap_bar', label: 'Trap bar' },
  { value: 'dumbbells', label: 'Dumbbells' },
  { value: 'kettlebells', label: 'Kettlebells' },
  { value: 'bench', label: 'Bench' },
  { value: 'pullup_bar', label: 'Pull-up bar' },
  { value: 'box', label: 'Box / step' },
  { value: 'med_ball', label: 'Med ball' },
  { value: 'landmine', label: 'Landmine' },
  { value: 'cable', label: 'Cable machine' },
  { value: 'bands', label: 'Bands' },
];
export const FULL_GYM: Equipment[] = [...EQUIPMENT.map((e) => e.value), 'bodyweight'];
/** Camp 2.0 §3.1 step 5 presets. */
export const BASIC_GYM: Equipment[] = ['barbell', 'dumbbells', 'bench', 'pullup_bar', 'bodyweight'];
export const HOME_EQUIPMENT: Equipment[] = ['dumbbells', 'kettlebells', 'bands', 'pullup_bar', 'bodyweight'];

export const GOALS: { value: Goal; label: string; detail: string }[] = [
  { value: 'strength', label: 'Strength', detail: 'Heavier lifts, lower reps' },
  { value: 'power', label: 'Power', detail: 'Explosive jumps, throws and fast lifts' },
  { value: 'all_round', label: 'General athletic development', detail: 'Balanced strength and power alongside your sport' },
  { value: 'size', label: 'Muscle development', detail: 'Moderate weights, more reps and sets' },
];

import type { SplitChoice } from '../state/onboardingDraft';

export type { SplitChoice };
export const SPLITS: { value: SplitChoice; label: string; detail: string }[] = [
  { value: 'recommended', label: 'Recommended', detail: 'Full body at 2–3 days, upper/lower from 4' },
  { value: 'full_body', label: 'Full body', detail: 'Legs, push and pull every session' },
  { value: 'upper_lower', label: 'Upper / Lower', detail: 'Alternating upper and leg days' },
  { value: 'ppl', label: 'Push / Pull / Legs', detail: 'Best at 3 or 6 days a week' },
];


export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DAY_LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** "Nov 9" from an ISO date. */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

/** "Monday, Nov 9". weekday 0 = Monday. */
export function longDate(iso: string, weekday: number): string {
  return `${DAYS_LONG[weekday]}, ${shortDate(iso)}`;
}

/** "Training" for a days-only session; "Hard · PM" for one with a known intensity (older schedules). */
export function sportLabel(s: { intensity: import('../engine/types').Intensity; timeOfDay: 'am' | 'pm' }): string {
  if (s.intensity === 'varies') return `Varies · ${s.timeOfDay.toUpperCase()}`;
  const name = { technical: 'Technical', moderate: 'Moderate', hard: 'Hard' }[s.intensity];
  return `${name} · ${s.timeOfDay.toUpperCase()}`;
}

const KIND_TITLE: Record<SessionKind, string> = {
  full_body: 'Full body', upper: 'Upper', lower: 'Legs', lower_light: 'Light legs', power: 'Power',
  strength_endurance: 'Strength-endurance', recovery: 'Recovery',
};

/** "Full body A", "Push", "Legs", "Power"… */
export function sessionTitle(s: { kind: SessionKind; variant?: Variant; reasons?: readonly Reason[] }): string {
  // A saved workout the plan placed carries its name (persisted in reasons). A recovery swap is no longer that workout.
  const saved = s.kind !== 'recovery' ? s.reasons?.find((r) => r.code === 'saved_workout')?.params?.name : undefined;
  if (typeof saved === 'string' && saved) return saved;
  if (s.variant === 'push') return 'Push';
  if (s.variant === 'pull') return 'Pull';
  return s.variant ? `${KIND_TITLE[s.kind]} ${s.variant}` : KIND_TITLE[s.kind];
}

/** Short labels for "adjustments applied" in the Log (§3.6). */
export const ADJUST_LABEL: Record<AdjustmentReason, string> = {
  schedule_conflict: 'Moved around training', many_hard_days: 'Lighter — busy week', low_readiness: 'Eased off',
  very_low_readiness: 'Recovery day', pain: 'Pain swap', sharp_pain: 'Sharp pain', hard_training_soon: 'Fresh for training',
  lift_before_training: 'Fresh for training', hard_sport_today: 'Hard training today', camp_phase: 'Camp', post_event: 'After the event',
  deload_scheduled: 'Deload', deload_early: 'Early deload', safety_age: 'Age limits', safety_new_lifter: 'New-lifter limits',
  safety_weekly_cap: 'Weekly cap', safety_event_proximity: 'Close to the event', safety_jump_cap: 'Jump cap', safety_neck: 'Neck limits',
  safety_recovery: 'Recovery limits',
};

/** Shown wherever a change regenerates the plan (§3.7). */
export const REBUILD_NOTE = 'This rebuilds your plan from today. Your history stays.';
