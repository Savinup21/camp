// Public API of the plan engine. Pure + deterministic.
export * from './types';
export { generatePlan, generateWeek, applyOverrides, phaseStatus, safetyContext, type PlanInput, type WeekInput } from './week';
export {
  DEFAULT_SEASON, POST_SEASON_VOLUME, seasonDefaults, seasonLastDay, seasonOver, seasonPhase, seasonStatus, seasonTimeline,
  type SeasonBlock, type SeasonDefaults, type SeasonPhase,
} from './season';
export {
  adjustForCheckIn, adjustToday, hardRecently, readinessScore, readinessLevel, trainingAdjustment,
  type Readiness, type AdjustContext,
} from './readiness';
export {
  campPhase, campStatus, campTimeline, campWeekMarkers, phaseTimeline, phaseForDaysOut, recoveryStart,
  type CampStatus, type PhaseBlock, type PhaseSegment,
} from './camp';
export { recommendSplit, restDayReason, dayIntensity } from './schedule';
export { BODYWEIGHT_KG, dayLoad, fuelRange, portion, sumTotals, type DayLoad, type FuelRange, type Range, type Totals } from './fuel';
export { alternatives, getExercise, available } from './select';
export { EXERCISES } from './exercises';
export { loadHint, estimate1RM, topSetHistory, suggestLoad } from './progression';
export { applyDeload, deloadFor, isDeloadWeek, roughCheckIns } from './deload';
export { placeFavourites, noteSkippedFavourites } from './favourites';
export { applySafety, mentionsWeightCut, WEIGHT_CUT_MESSAGE, DISCLAIMER, jumpContacts } from './safety';
export { REASONS, REASON_CODES, reason, say } from './reasons';
export { normalizeGoal, normalizeIntensity, normalizeKind, normalizeSession, normalizeSplit, type LegacySession } from './legacy';
export { PHASE_LABEL, PHASE_PURPOSE, phaseLabel, phasePurpose } from './copy';
export { formatWeek, formatSession } from './format';
export { addDays, daysBetween, weekdayOf, startOfWeek, weekIndexFor } from './dates';
export {
  daysOf, isSplitDay, matchAssigned, splitDay, SPLIT_BLURB, SPLIT_DAYS, SPLIT_LABEL, SPLIT_ORDER, STARTERS, unassigned, type SplitDay,
} from './splitDays';
export { customExercise, customSession, defaultDose, findExercises, inferKind } from './custom';
export { castsHeavy, groupPhrase, heavyCapable, heavyGroups, lightenGroups, MAIN_GROUPS, GROUP_NOUN, SPORT_NEEDS } from './groups';
export { explainSession, changeKind, type SessionExplanation, type ChangeKind } from './explain';
