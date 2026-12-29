import { addDays } from '../engine/dates';
import type { Camp, Season } from '../engine/types';
import { getSport } from '../sports';
import type { StoredProfile } from '../db/repos';
import { localToday, newId } from '../lib/ids';
import type { OnboardingResult } from './AppData';
import type { Draft } from './onboarding';
import { preferredLayout } from './onboardingDraft';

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
    ...(d.planStyle === 'own' ? { planStyle: 'own' as const } : {}),
    ...(d.split !== 'recommended' ? { split: d.split } : {}),
    sessionMinutes: d.sessionMinutes,
    ...(Object.keys(preferredLayout(d.preferredDays ?? [], d.liftingDaysPerWeek)).length ? { layout: preferredLayout(d.preferredDays ?? [], d.liftingDaysPerWeek) } : {}),
    planStartDate: d.startDate && d.startDate > today ? d.startDate : today,
  };
  // Season sports (Part 4): eventDate is the season's first game and seasonEnd its last; otherwise it's the event.
  const season = getSport(profile.sport).periodization === 'season';
  const camp: Camp | null = d.eventDate && !season
    ? { id: newId(), eventDate: d.eventDate, eventType: d.eventType, createdAt: today, active: true }
    : null;
  const seasonRow: Season | null = d.eventDate && season
    ? { id: newId(), startDate: d.eventDate, endDate: seasonEndFor(d.eventDate, d.seasonEnd), createdAt: today, active: true }
    : null;
  // Prior lifting rides alongside the profile, never inside it: the planner must not be able to see it.
  const priorLifting = d.priorLifting && d.priorLifting.length > 0 ? d.priorLifting : null;
  return { profile, sport: d.sportSessions, camp, season: seasonRow, priorLifting };
}

/** Default season length when the last game isn't known yet: 12 weeks. Never before the first game. */
export const DEFAULT_SEASON_WEEKS = 12;
export function seasonEndFor(start: string, end: string | null | undefined): string {
  return end && end >= start ? end : addDays(start, DEFAULT_SEASON_WEEKS * 7 - 1);
}
