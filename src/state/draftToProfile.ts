import type { Camp } from '../engine/types';
import type { StoredProfile } from '../db/repos';
import { localToday, newId } from '../lib/ids';
import type { OnboardingResult } from './AppData';
import type { Draft } from './onboarding';

/** Turn the onboarding draft into what gets saved. Missing answers get safe defaults. */
export function draftToResult(d: Draft, today = localToday()): OnboardingResult {
  const profile: StoredProfile = {
    id: newId(),
    sport: d.sport ?? 'other',
    experience: d.experience ?? 'new',
    // The UI requires an answer; if it's ever missing, fall back to the MOST protective guardrails.
    ageBand: d.ageBand === null || d.ageBand === 'under_13' ? '13_15' : d.ageBand, // under-13 is blocked earlier; never reaches here
    units: d.units,
    equipment: d.equipment.includes('bodyweight') ? d.equipment : [...d.equipment, 'bodyweight'],
    liftingDaysPerWeek: d.liftingDaysPerWeek,
    goal: d.goal,
    ...(d.split !== 'recommended' ? { split: d.split } : {}),
    sessionMinutes: d.sessionMinutes,
    planStartDate: d.startDate && d.startDate > today ? d.startDate : today,
  };
  const camp: Camp | null = d.eventDate
    ? { id: newId(), eventDate: d.eventDate, eventType: d.eventType, createdAt: today, active: true }
    : null;
  // Prior lifting rides alongside the profile, never inside it: the planner must not be able to see it.
  const priorLifting = d.priorLifting && d.priorLifting.length > 0 ? d.priorLifting : null;
  return { profile, sport: d.sportSessions, camp, priorLifting };
}
