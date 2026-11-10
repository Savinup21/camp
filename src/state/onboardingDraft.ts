// Onboarding draft persistence — pure (de)serialisation, tested. Stored in kv so a killed app resumes where it stopped.
import type { AgeBand, Equipment, Experience, Goal, LiftingDays, Sport, SportSession, Units } from '../engine/types';

export type SplitChoice = 'recommended' | 'full_body' | 'upper_lower' | 'ppl';

export interface Draft {
  sport: Sport | null;
  sportSessions: SportSession[];
  experience: Experience | null;
  /** 'under_13' blocks onboarding ("Camp is for ages 13 and up."). */
  ageBand: AgeBand | 'under_13' | null;
  equipment: Equipment[];
  liftingDaysPerWeek: LiftingDays;
  goal: Goal;
  split: SplitChoice;
  sessionMinutes: 30 | 45 | 60;
  units: Units;
  /** null = no fight booked. */
  eventDate: string | null;
  eventType: 'fight' | 'tournament' | 'match';
  /** Plan start. null = today. */
  startDate: string | null;
}

export const INITIAL_DRAFT: Draft = {
  sport: null, sportSessions: [], experience: null, ageBand: null, equipment: ['bodyweight'],
  liftingDaysPerWeek: 2, goal: 'all_round', split: 'recommended', sessionMinutes: 45, units: 'kg',
  eventDate: null, eventType: 'fight', startDate: null,
};

/** Exactly 9 screens (§3.1). Index drives the progress bar. */
export const STEPS = ['welcome', 'sport', 'schedule', 'experience', 'goal', 'equipment', 'days', 'fight', 'building'] as const;
export type Step = (typeof STEPS)[number];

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
    const step = (STEPS as readonly string[]).includes(o.step ?? '') ? (o.step as Step) : 'welcome';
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
