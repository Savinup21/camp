// Season mode (all-sports Part 4): pre / in / post season around a season's first and last game, for sports whose
// config says periodization: 'season'. Pure and deterministic, like camp.ts.
//
// DRAFT — coach review. Every number here (weeks, volume factors, the phase table) is a starting point a coach for
// each sport must read before that sport goes to production (rule 11). Nothing here is coaching authority.
import { getSport } from '../sports';
import type { CampStatus } from './camp';
import { addDays, daysBetween } from './dates';
import type { Phase, Season } from './types';

export type SeasonPhase = Extract<Phase, 'off_season' | 'pre_season' | 'in_season' | 'post_season'>;

export interface SeasonDefaults { preSeasonWeeks: number; postSeasonWeeks: number; inSeasonVolumeFactor: number }

/** Used when a season sport's config has no seasonDefaults of its own. DRAFT — coach review. */
export const DEFAULT_SEASON: SeasonDefaults = { preSeasonWeeks: 6, postSeasonWeeks: 3, inSeasonVolumeFactor: 0.7 };

/** Post-season volume factor (all season sports). DRAFT — coach review. */
export const POST_SEASON_VOLUME = 0.6;

export const seasonDefaults = (sport: string | null | undefined): SeasonDefaults => getSport(sport).seasonDefaults ?? DEFAULT_SEASON;

/** Last in-season day: the end date, or the day it was ended early (if before the end date). */
export function seasonLastDay(season: Season): string {
  return season.endedAt && season.endedAt < season.endDate ? season.endedAt : season.endDate;
}

/**
 * The season phase on `date`:
 * - no season (or one neither active nor ended) → off_season
 * - within preSeasonWeeks before startDate → pre_season; startDate…last day → in_season
 * - within postSeasonWeeks after the last day → post_season; otherwise off_season
 */
export function seasonPhase(sport: string | null | undefined, season: Season | undefined | null, date: string): SeasonPhase {
  if (!season || (!season.active && !season.endedAt)) return 'off_season';
  const d = seasonDefaults(sport);
  const last = seasonLastDay(season);
  if (date > last) return daysBetween(last, date) <= d.postSeasonWeeks * 7 ? 'post_season' : 'off_season';
  if (date >= season.startDate) return 'in_season';
  return daysBetween(date, season.startDate) <= d.preSeasonWeeks * 7 ? 'pre_season' : 'off_season';
}

/** Same shape as campStatus so the week builder treats both alike. Seasons have no single event date. */
export function seasonStatus(sport: string | null | undefined, season: Season | undefined | null, date: string): CampStatus {
  const phase = seasonPhase(sport, season, date);
  return { daysOut: Infinity, weeksOut: Infinity, phase, postEventRecovery: false, inCamp: phase !== 'off_season' };
}

export interface SeasonBlock { phase: SeasonPhase; start: string; end: string }

/** Pre-season, in-season and post-season blocks with their dates (for the Season tab). */
export function seasonTimeline(sport: string | null | undefined, season: Season): SeasonBlock[] {
  const d = seasonDefaults(sport);
  const last = seasonLastDay(season);
  return [
    { phase: 'pre_season', start: addDays(season.startDate, -d.preSeasonWeeks * 7), end: addDays(season.startDate, -1) },
    { phase: 'in_season', start: season.startDate, end: last },
    { phase: 'post_season', start: addDays(last, 1), end: addDays(last, d.postSeasonWeeks * 7) },
  ];
}

/** The season is over: past post-season, or ended and its post-season is done. */
export function seasonOver(sport: string | null | undefined, season: Season, date: string): boolean {
  return date > addDays(seasonLastDay(season), seasonDefaults(sport).postSeasonWeeks * 7);
}
