// Onboarding draft persistence — pure (de)serialisation, tested. Stored in kv so a killed app resumes where it stopped.
import type { EventTypeId } from '../sports';
import type { AgeBand, Equipment, Experience, Goal, LiftingDays, PlanStyle, PriorLiftingDay, Sport, SportSession, Units, Weekday } from '../engine/types';

export type SplitChoice = 'recommended' | 'full_body' | 'upper_lower' | 'ppl';

/** "What's hardest right now?" (D21) — shapes defaults and copy, never the engine directly. */
export type Pain = 'flat_for_sparring' | 'what_to_lift' | 'making_weight' | 'short_on_time' | 'fight_coming';
/** "How did you hear about Camp?" (D21) — anonymous attribution. */
export type Source = 'tiktok' | 'instagram' | 'youtube' | 'friend_coach' | 'app_store' | 'other';

export interface Draft {
  sport: Sport | null;
  sportSessions: SportSession[];
  experience: Experience | null;
  /** 'under_13' blocks onboarding ("Camp is for ages 13 and up."). */
  ageBand: AgeBand | 'under_13' | null;
  equipment: Equipment[];
  liftingDaysPerWeek: LiftingDays;
  goal: Goal;
  /** "How do you want to lift?": Camp builds the sessions, or the athlete builds their own (Camp schedules them). */
  planStyle: PlanStyle;
  split: SplitChoice;
  sessionMinutes: 30 | 45 | 60;
  units: Units;
  /** null = no event booked (season sports: no season dates). */
  eventDate: string | null;
  /** Stable event type id (src/sports EventTypeId). */
  eventType: EventTypeId;
  /** Season sports: eventDate is the first game, this the last (null = not known; 12 weeks by default). */
  seasonEnd: string | null;
  /** Plan start. null = today. */
  startDate: string | null;
  pains: Pain[];
  source: Source | null;
  /** "Do you lift already?" — DIAGNOSTIC ONLY (shadow reveal). null = skipped / doesn't lift. Never planned from. */
  priorLifting: PriorLiftingDay[] | null;
  /** Camp 2.0 step 6: preferred lifting days (empty = any day). The other days become rest pins in the layout. */
  preferredDays: Weekday[];
}

export const INITIAL_DRAFT: Draft = {
  sport: null, sportSessions: [], experience: null, ageBand: null, equipment: ['bodyweight'],
  liftingDaysPerWeek: 2, goal: 'all_round', planStyle: 'camp', split: 'recommended', sessionMinutes: 45, units: 'kg',
  eventDate: null, eventType: 'fight', seasonEnd: null, startDate: null, pains: [], source: null, priorLifting: null, preferredDays: [],
};

/**
 * Camp 2.0 §3: seven short steps. Index drives the progress bar. Everything else (event date, reminders, colours,
 * who builds the sessions, split) has a default and lives in Settings / the Workouts tab.
 */
export const STEPS = ['sport', 'schedule', 'experience', 'goal', 'equipment', 'days', 'review'] as const;
export type Step = (typeof STEPS)[number];
/** Where a fresh install starts. */
export const FIRST_STEP: Step = STEPS[0];

export { ONBOARDING_DRAFT_KEY as DRAFT_KEY } from '../db/repos';

export interface SavedOnboarding { draft: Draft; step: Step }

export function serializeDraft(s: SavedOnboarding): string {
  return JSON.stringify({ v: 1, ...s });
}

/** Tolerant parse: unknown/missing fields fall back to defaults; garbage → null (start over). */
export function parseDraft(raw: string | null): SavedOnboarding | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as { v?: number; draft?: Partial<Draft>; step?: string };
    if (o.v !== 1 || !o.draft) return null;
    const step = (STEPS as readonly string[]).includes(o.step ?? '') ? (o.step as Step) : FIRST_STEP;
    return { draft: { ...INITIAL_DRAFT, ...o.draft }, step };
  } catch {
    return null;
  }
}

/** Where back goes when the screen was opened by resuming (no history to pop). */
export function previousStep(step: Step): Step | null {
  const i = STEPS.indexOf(step);
  return i > 0 ? STEPS[i - 1] : null;
}

/** Can the draft continue past a step? (Age gate, required answers.) */
export function canContinue(draft: Draft, step: Step): boolean {
  if (step === 'sport') return draft.sport !== null;
  if (step === 'experience') return draft.experience !== null && draft.ageBand !== null && draft.ageBand !== 'under_13';
  return true;
}

/** Even progress: seven steps, each a seventh of the bar. */
export function progressFor(step: Step): number {
  const i = STEPS.indexOf(step);
  if (i < 0) return 0;
  return (i + 1) / STEPS.length;
}

/** Preferred days → rest pins on every other day (empty = any day). Never fewer open days than lifting days. */
export function preferredLayout(days: readonly Weekday[], liftingDays: number): Partial<Record<Weekday, 'rest'>> {
  const keep = [...new Set(days)];
  if (keep.length === 0 || keep.length < liftingDays) return {};
  const out: Partial<Record<Weekday, 'rest'>> = {};
  for (let d = 0 as Weekday; d < 7; d = (d + 1) as Weekday) if (!keep.includes(d)) out[d] = 'rest';
  return out;
}
