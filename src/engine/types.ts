// Core domain types for the plan engine. Pure data — no React, no I/O.
import type { Role } from './templates';
import type { EventTypeId, SportId } from '../sports';

/** A sport id from the registry (src/sports). Adding a sport = adding a config file; no engine change. */
export type Sport = SportId;
/**
 * hard = live sparring / rolling / competition pace.
 * varies = "I train this day; how hard is decided on the day" (the check-in asks).
 */
export type Intensity = 'technical' | 'moderate' | 'hard' | 'varies';
export type LiftingDays = 2 | 3 | 4 | 5 | 6;
/** What the lifting is for. Changes rep ranges and emphasis, not the split shape. Camp phases override it. */
export type Goal = 'strength' | 'power' | 'size' | 'all_round';
/** How lifting days are split. Recommended from lifting days (§4.3); push/pull/legs is an override only. */
export type Split = 'full_body' | 'upper_lower' | 'ppl';
/** Lifting experience. */
export type Experience = 'new' | 'intermediate' | 'experienced';
export type AgeBand = '13_15' | '16_17' | '18_plus';
export type Equipment =
  | 'barbell' | 'trap_bar' | 'dumbbells' | 'kettlebells' | 'landmine' | 'pullup_bar'
  | 'bench' | 'box' | 'med_ball' | 'cable' | 'bands' | 'bodyweight';
export type Units = 'kg' | 'lb';
/** 0 = Monday … 6 = Sunday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** One pinned day in the weekly layout: a session (with push/pull for push-pull-legs) or a rest day. */
export type LayoutSlot = { kind: SessionKind; variant?: Variant } | 'rest';
export type WeekLayout = Partial<Record<Weekday, LayoutSlot>>;

export interface Profile {
  id: string;
  sport: Sport;
  experience: Experience;
  ageBand: AgeBand;
  /** Optional, used only for bodyweight exercise display. */
  bodyweightKg?: number;
  units: Units;
  equipment: Equipment[];
  liftingDaysPerWeek: LiftingDays;
  /** Default 'all_round'. */
  goal?: Goal;
  /** Override of the recommended split. Absent = use recommendSplit(). */
  split?: Split;
  /** Fixed weekly layout: a weekday pinned to a session or to rest. Missing days are Camp's pick. */
  layout?: WeekLayout;
  /** Training intensity (Pro). Absent = 'normal'. Ignored for age band 13_15. */
  intensity?: 'normal' | 'hard';
  /** Every week (Pro): exercise ids placed at least once a week when safe. Absent and empty mean the same. */
  favourites?: string[];
  /** Never (Pro): exercise ids Camp never picks. Absent and empty mean the same. */
  never?: string[];
  /**
   * Onboarding "How do you want to lift?". 'own': the athlete builds their workouts (and picks the weights); the
   * plan puts them on the lifting days instead of Camp's sessions, and every safety pass still runs. Absent = 'camp'.
   */
  planStyle?: PlanStyle;
  /** 20–90 min. 30 / 45 / 60 are the classic buckets; anything else maps to the nearest (templates.ts → bucketFor). */
  sessionMinutes: number;
}

/** Recurring weekly sport training. Multiple per day allowed. */
export interface SportSession {
  id: string;
  weekday: Weekday;
  intensity: Intensity;
  timeOfDay: 'am' | 'pm';
}

/** A one-week change to the recurring schedule. */
export interface WeekOverride {
  id: string;
  /** Monday of the week it applies to. */
  weekStart: string;
  /**
   * move/drop: act on a recurring session (sportSessionId). add: a new session for that week.
   * replace_week: legacy MVP override — `sessions` is the whole week's schedule.
   */
  op: 'move' | 'add' | 'drop' | 'replace_week';
  sportSessionId?: string;
  weekday?: Weekday;
  intensity?: Intensity;
  timeOfDay?: 'am' | 'pm';
  sessions?: SportSession[];
}

/**
 * One day of the lifting the athlete does BEFORE Camp (onboarding "Do you lift already?").
 * DIAGNOSTIC ONLY: it feeds the shadow comparison and is never an input to generatePlan.
 */
export type PriorDayType = 'legs' | 'push' | 'pull' | 'full';
export interface PriorLiftingDay {
  day: Weekday;
  /** What the day was (fatigue groups §3.7). */
  type: PriorDayType;
  /** Main lifts close to the limit. Off by default; only heavy days cast a shadow. */
  heavy: boolean;
}

/** Fight-camp mode. */
export interface Camp {
  id: string;
  /** ISO date (YYYY-MM-DD) */
  eventDate: string;
  /** Stable id (src/sports/types.ts EventTypeId); the label comes from the sport config. */
  eventType: EventTypeId;
  createdAt: string;
  active: boolean;
  /** Set when the athlete ends camp early: recovery week starts that day. */
  endedAt?: string;
}

/**
 * Season mode (all-sports Part 4) for sports whose config says periodization: 'season'. Stored and synced like Camp.
 * Pre-season runs before startDate, post-season after endDate (or after endedAt when ended early).
 */
export interface Season {
  id: string;
  /** ISO dates (YYYY-MM-DD): first and last game of the season. */
  startDate: string;
  endDate: string;
  createdAt: string;
  active: boolean;
  /** Set when the athlete ends the season early: post-season starts the day after. */
  endedAt?: string;
}

/** Body parts a heavy lift tires and a sport session needs fresh (spec 2026-11-16 §3.1). */
export type FatigueGroup = 'legs' | 'press' | 'pull' | 'grip' | 'neck';

export type BodyRegion =
  | 'neck' | 'shoulder' | 'elbow' | 'wrist_hand' | 'lower_back' | 'hip' | 'knee' | 'ankle' | 'other';

export interface CheckIn {
  id: string;
  date: string;
  /** Hard training in the last 24h (prefilled from the schedule, user can correct). */
  hardSportLast24h: boolean;
  /** Hard training later today or tomorrow (prefilled from the schedule, user can correct). */
  hardSoon?: boolean;
  /** 5 = very sore */
  soreness: 1 | 2 | 3 | 4 | 5;
  /** 5 = great */
  energy: 1 | 2 | 3 | 4 | 5;
  pain: null | { region: BodyRegion; severity: 'mild' | 'sharp' };
  /** Legacy (pre-v1 check-ins): fight training relative to the lift. Still honoured. */
  training?: 'none' | 'before' | 'after';
  /** Legacy: how hard today's training was when lifting after it. */
  trainingIntensity?: Intensity | 'unknown' | null;
}

export type SessionKind =
  | 'full_body' | 'upper' | 'lower' | 'power' | 'lower_light' | 'strength_endurance' | 'recovery';
/** Full-body A/B/C (C is power-biased); push/pull for push/pull/legs upper days. */
export type Variant = 'A' | 'B' | 'C' | 'push' | 'pull';
export type Phase = 'general' | 'base' | 'max_strength' | 'power' | 'taper' | 'fight_week' | 'recovery'
  // season mode (all-sports Part 4): sports whose config says periodization: 'season'
  | 'off_season' | 'pre_season' | 'in_season' | 'post_season';

/** Machine-readable adjustments applied to a session (analytics + UI badges). */
export type AdjustmentReason =
  | 'schedule_conflict'
  | 'many_hard_days'
  | 'low_readiness'
  | 'very_low_readiness'
  | 'pain'
  | 'sharp_pain'
  | 'hard_training_soon'
  | 'lift_before_training'
  | 'hard_sport_today'
  | 'camp_phase'
  | 'post_event'
  | 'deload_scheduled'
  | 'deload_early'
  | 'safety_age'
  | 'safety_new_lifter'
  | 'safety_weekly_cap'
  | 'safety_event_proximity'
  | 'safety_jump_cap'
  | 'safety_neck'
  | 'safety_recovery';

/** Every explanation the engine gives. Copy lives in reasons.ts — the UI never invents its own. */
export type ReasonCode =
  // placement (the "why" of a lifting day)
  | 'heavy_before_hard' | 'heavy_rest_day' | 'heavy_training_day' | 'light_before_hard'
  | 'upper_day' | 'lower_light_day' | 'power_rest_day' | 'power_training_day' | 'power_skill_day'
  | 'full_body_c_day' | 'se_day' | 'recovery_day' | 'schedule_conflict' | 'schedule_conflict_light' | 'many_hard_days'
  // fatigue groups: blocked groups kept light (week.ts content step)
  | 'groups_light_today' | 'groups_light_spacing' | 'no_clean_slot_group'
  // same-day timing notes
  | 'same_day' | 'same_day_hard' | 'same_day_varies'
  // camp
  | 'phase_purpose' | 'post_event' | 'fight_week_primer' | 'fight_week_rest' | 'power_phase_volume' | 'taper_volume'
  // season
  | 'in_season_volume' | 'post_season_volume'
  // check-in
  | 'low_readiness' | 'very_low_readiness' | 'sharp_pain' | 'pain_region' | 'hard_training_soon'
  | 'lift_before_training' | 'hard_sport_today'
  // deloads
  | 'deload_scheduled' | 'deload_early'
  // safety
  | 'safety_youth' | 'safety_teen' | 'safety_new_lifter' | 'safety_min_age' | 'safety_neck' | 'safety_heavy_legs'
  | 'safety_no_loading' | 'safety_jumps' | 'safety_recovery' | 'safety_weekly_cap' | 'safety_phase'
  // rest days
  | 'rest_hard_today' | 'rest_hard_tomorrow' | 'rest_varies_today' | 'rest_skill_today' | 'rest_plain' | 'rest_before_start'
  // split recommendation
  | 'split_2' | 'split_3' | 'split_4' | 'split_5' | 'split_6'
  // exercise notes
  | 'ex_power' | 'ex_speed' | 'ex_tempo' | 'ex_goal_power' | 'ex_swapped'
  // nutrition (fuel ranges)
  | 'fuel_rest' | 'fuel_light' | 'fuel_moderate' | 'fuel_hard'
  // the athlete's own call for the day
  | 'chosen_today' | 'layout_day'
  // training preferences: the Never list
  | 'never_slot_dropped' | 'never_safety_fallback'
  // training preferences: Every week favourites
  | 'favourite_skipped' | 'favourite_unavailable'
  // saved workouts used by the plan
  | 'saved_workout'
  // shadow timeline: heavy legs casting fatigue forward onto fight training (shadow.ts)
  | 'shadow_severe' | 'shadow_moderate' | 'shadow_same_day' | 'shadow_clear' | 'shadow_moved' | 'shadow_removed'
  | 'shadow_none_possible' | 'shadow_none_possible_week'
  // pre-v1 snapshots: the original sentence, kept verbatim
  | 'legacy_text';

export type ReasonParams = Record<string, string | number>;
export interface Reason { code: ReasonCode; params?: ReasonParams }

/** A workout the athlete built and saved (My workouts). `planUse`: the planner may use it (Pro). */
export interface SavedWorkout {
  id: string;
  name: string;
  exercises: PlannedExercise[];
  planUse: boolean;
  /** The split day it's assigned to (Workouts tab). Any split's day; it's used while that split is the athlete's. */
  day?: SplitDayId;
}

/** Every day of every split (Workouts tab): full body A/B/C, upper / lower, push / pull / legs. */
export type SplitDayId = 'fb_a' | 'fb_b' | 'fb_c' | 'ul_upper' | 'ul_lower' | 'ppl_push' | 'ppl_pull' | 'ppl_legs';

export interface PlannedExercise {
  exerciseId: string;
  sets: number;
  /** e.g. "5", "3-5", "20s", "8/side", "20s/side" */
  reps: string;
  /** Reps in reserve. */
  targetRir: number;
  /** In profile units, from progression. */
  suggestedLoad?: number;
  restSec: number;
  /** Rendered from `note` via reasons.ts. */
  notes?: string;
  note?: Reason;
  /** Session finished early before any set of this exercise was logged. Progression ignores it. */
  skipped?: boolean;
  /** How it was prescribed. Only main/secondary strength work casts a heavy shadow. Absent on rows saved before v11. */
  role?: Role;
}

export interface Warmup {
  minutes: number;
  items: string[];
}

export interface PlannedSession {
  /** 'custom' = logged off-plan by the athlete (the engine never generates these). 'saved' = one of the athlete's saved workouts, placed by the plan. */
  origin?: 'custom' | 'saved';
  /** The saved workout a 'saved' session came from. In memory only (not persisted). */
  savedWorkoutId?: string;
  /** Deterministic: `${date}-${kind}` */
  id: string;
  date: string;
  kind: SessionKind;
  variant?: Variant;
  phase: Phase;
  exercises: PlannedExercise[];
  adjustedBy?: AdjustmentReason[];
  /** One plain sentence: why this session is on this day (rendered from reasons[0]). */
  why: string;
  /** Extra plain sentences (rendered from reasons[1..]). */
  notes: string[];
  /** Machine-readable reasons: [why, ...notes]. */
  reasons: Reason[];
  warmup: Warmup;
  /** Estimated minutes (warm-up + sets × (work + rest)). */
  minutes: number;
  deload?: 'scheduled' | 'early';
}

/** A session the athlete started (history). Immutable to the engine. */
/** The athlete's call for one day (D17): a shorter session and/or a different session type. */
export interface DayChoice { date: string; minutes?: number; kind?: SessionKind; /** push / pull for a push-pull-legs swap. */ variant?: Variant }

export interface PastSession {
  id: string;
  date: string;
  status: 'started' | 'finished' | 'skipped';
  plan: PlannedSession;
}

export interface LoggedSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  setIndex: number;
  reps: number;
  load?: number;
  /** The unit `load` was logged in. Shown in the athlete's current unit (state/loadUnits.ts). */
  units?: Units;
  rir?: number;
  /** Absent = a working set. Warm-ups never count toward progression, bests or volume. */
  kind?: SetKind;
  completedAt: string;
}

/** FormX set types (session screen): warm-up, drop set, to failure. A normal working set has no kind. */
export type SetKind = 'warmup' | 'drop' | 'fail';

/** Who builds the sessions: Camp, or the athlete (their saved workouts, scheduled by Camp). */
export type PlanStyle = 'camp' | 'own';
export const SET_KINDS: readonly SetKind[] = ['warmup', 'drop', 'fail'];

// ---------- Exercise library ----------

export type Pattern =
  | 'hinge' | 'squat' | 'lunge' | 'push_h' | 'push_v' | 'pull_h' | 'pull_v' | 'carry'
  | 'core_anti_rotation' | 'core_anti_extension' | 'core_flexion'
  | 'jump' | 'throw' | 'neck' | 'grip' | 'mobility';

export type ExerciseType = 'strength' | 'power' | 'accessory' | 'recovery';

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  /** Body regions this exercise loads. */
  regions: BodyRegion[];
  /** All listed equipment is required. 'bodyweight' is always available. */
  equipment: Equipment[];
  type: ExerciseType;
  lowerBodyHeavy: boolean;
  impact: 'low' | 'high';
  minAgeBand: AgeBand;
  /** Typical working time of one set (excl. rest), for session time estimates. */
  timePerSetSec: number;
  cues: string[];
  /** Fixed prescription that overrides phase rep schemes (carries, core, jumps, mobility…). */
  dose?: string;
  /** Neck work: isometric holds only. */
  isometric?: boolean;
}
