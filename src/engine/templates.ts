// Session templates and prescriptions — DATA ONLY.
import type { ExerciseType, Goal, Pattern, Phase, ReasonCode, SessionKind } from './types';

export type Role = 'main' | 'secondary' | 'accessory' | 'power' | 'speed' | 'endurance' | 'mobility';

export type TemplateKey =
  | 'full_a' | 'full_b' | 'full_c' | 'upper' | 'push' | 'pull' | 'lower' | 'lower_light'
  | 'power' | 'strength_endurance' | 'recovery' | 'primer' | 'mobility_short' | 'mobility_only';

export interface Slot {
  patterns: readonly Pattern[];
  /** Preferred types first. */
  types: readonly ExerciseType[];
  role: Role;
  heavy?: 'prefer' | 'avoid';
  impact?: 'low';
  /** Lower = kept first when the session is trimmed to fit the time. */
  priority: number;
}

const CORE: readonly Pattern[] = ['core_anti_rotation', 'core_anti_extension', 'core_flexion'];
const ACC: readonly ExerciseType[] = ['accessory'];
const STR: readonly ExerciseType[] = ['strength'];
const MOB: Slot = { patterns: ['mobility'], types: ['recovery'], role: 'mobility', priority: 1 };
const acc = (patterns: readonly Pattern[], priority: number): Slot => ({ patterns, types: ACC, role: 'accessory', priority });

export const TEMPLATES: Record<TemplateKey, readonly Slot[]> = {
  /** Full body A — hinge-led. */
  full_a: [
    { patterns: ['hinge'], types: STR, role: 'main', heavy: 'prefer', priority: 1 },
    { patterns: ['pull_h', 'pull_v'], types: STR, role: 'secondary', priority: 2 },
    { patterns: ['push_h', 'push_v'], types: STR, role: 'secondary', priority: 3 },
    acc(CORE, 4),
    { patterns: ['lunge', 'carry'], types: ['strength', 'accessory'], role: 'secondary', heavy: 'avoid', priority: 5 },
    acc(['neck', 'grip'], 6),
  ],
  /** Full body B — squat-led. */
  full_b: [
    { patterns: ['squat'], types: STR, role: 'main', heavy: 'prefer', priority: 1 },
    { patterns: ['pull_v', 'pull_h'], types: STR, role: 'secondary', priority: 2 },
    { patterns: ['push_v', 'push_h'], types: STR, role: 'secondary', priority: 3 },
    acc(CORE, 4),
    { patterns: ['hinge', 'lunge'], types: STR, role: 'secondary', heavy: 'avoid', priority: 5 },
    acc(['grip', 'neck'], 6),
  ],
  /** Full body C — power first, lighter lifting after. */
  full_c: [
    { patterns: ['jump'], types: ['power'], role: 'power', priority: 1 },
    { patterns: ['throw'], types: ['power'], role: 'power', priority: 2 },
    { patterns: ['hinge', 'push_v', 'push_h'], types: ['power', 'strength'], role: 'speed', heavy: 'avoid', priority: 3 },
    { patterns: ['pull_h', 'pull_v'], types: STR, role: 'secondary', priority: 4 },
    acc(CORE, 5),
    acc(['neck', 'grip'], 6),
  ],
  upper: [
    { patterns: ['push_h', 'push_v'], types: STR, role: 'main', priority: 1 },
    { patterns: ['pull_v', 'pull_h'], types: STR, role: 'secondary', priority: 2 },
    { patterns: ['pull_h', 'pull_v'], types: STR, role: 'secondary', priority: 3 },
    { patterns: ['push_v', 'push_h'], types: STR, role: 'secondary', priority: 4 },
    acc(CORE, 5),
    acc(['grip', 'neck'], 6),
  ],
  push: [
    { patterns: ['push_h'], types: STR, role: 'main', priority: 1 },
    { patterns: ['push_v'], types: STR, role: 'secondary', priority: 2 },
    { patterns: ['push_h', 'push_v'], types: STR, role: 'secondary', priority: 3 },
    acc(['core_anti_rotation'], 4),
    acc(['neck'], 5),
    acc(['core_anti_extension', 'core_flexion'], 6),
  ],
  pull: [
    { patterns: ['pull_v'], types: STR, role: 'main', priority: 1 },
    { patterns: ['pull_h'], types: STR, role: 'secondary', priority: 2 },
    { patterns: ['pull_h', 'pull_v'], types: ['strength', 'accessory'], role: 'secondary', priority: 3 },
    acc(['carry'], 4),
    acc(['grip'], 5),
    acc(['core_flexion', 'core_anti_extension'], 6),
  ],
  /** Lower / legs day — one heavy main lift, everything else non-heavy. */
  lower: [
    { patterns: ['hinge', 'squat'], types: STR, role: 'main', heavy: 'prefer', priority: 1 },
    { patterns: ['lunge'], types: STR, role: 'secondary', heavy: 'avoid', priority: 2 },
    { patterns: ['squat', 'hinge'], types: STR, role: 'secondary', heavy: 'avoid', priority: 3 },
    acc(CORE, 4),
    acc(['carry'], 5),
    acc(['neck', 'grip'], 6),
  ],
  /** Light legs — power and single-leg work, nothing heavy. */
  lower_light: [
    { patterns: ['jump'], types: ['power'], role: 'power', priority: 1 },
    { patterns: ['lunge'], types: STR, role: 'secondary', heavy: 'avoid', priority: 2 },
    { patterns: ['hinge'], types: ['strength', 'power'], role: 'secondary', heavy: 'avoid', priority: 3 },
    acc(['core_anti_rotation'], 4),
    acc(['carry'], 5),
    { ...MOB, priority: 6 },
  ],
  power: [
    { patterns: ['jump'], types: ['power'], role: 'power', priority: 1 },
    { patterns: ['throw'], types: ['power'], role: 'power', priority: 2 },
    { patterns: ['hinge', 'push_v', 'push_h'], types: ['power', 'strength'], role: 'speed', heavy: 'avoid', priority: 3 },
    acc(CORE, 4),
    acc(['neck'], 5),
    acc(['grip'], 6),
  ],
  strength_endurance: [
    { patterns: ['squat', 'lunge'], types: STR, role: 'endurance', heavy: 'avoid', priority: 1 },
    { patterns: ['push_h', 'push_v'], types: STR, role: 'endurance', priority: 2 },
    { patterns: ['pull_h', 'pull_v'], types: STR, role: 'endurance', priority: 3 },
    acc(['carry', ...CORE], 4),
  ],
  recovery: [MOB, acc(['carry'], 2), acc(CORE, 3), { ...MOB, priority: 4 }, { ...MOB, priority: 5 }],
  primer: [
    MOB,
    { patterns: ['jump'], types: ['power'], role: 'power', priority: 2 },
    { patterns: ['throw'], types: ['power'], role: 'power', priority: 3 },
    { ...MOB, priority: 4 },
  ],
  mobility_short: [MOB, { ...MOB, priority: 2 }, { ...MOB, priority: 3 }],
  mobility_only: [MOB, { ...MOB, priority: 2 }, { ...MOB, priority: 3 }, { ...MOB, priority: 4 }, { ...MOB, priority: 5 }],
};

/** Templates fitted to the session length by time (warm-up + sets × (work + rest)). */
export const TIME_FITTED: readonly TemplateKey[] = ['full_a', 'full_b', 'full_c', 'upper', 'push', 'pull', 'lower', 'lower_light', 'power'];
/** Exercise count bounds per session-length bucket (§4.4). 90 = 75 min and up. */
export const COUNT_BOUNDS: Record<Bucket, { min: number; max: number }> = {
  30: { min: 3, max: 4 }, 45: { min: 4, max: 5 }, 60: { min: 5, max: 6 }, 90: { min: 6, max: 7 },
};
export type Bucket = 30 | 45 | 60 | 90;
/** Any length 20–90 → its bucket. 30 / 45 / 60 map to themselves, so their plans are unchanged. */
export const bucketFor = (minutes: number): Bucket => (minutes <= 37 ? 30 : minutes <= 52 ? 45 : minutes <= 74 ? 60 : 90);
export const SESSION_MINUTES = { min: 20, max: 90, step: 5 } as const;
/** Slots to fill for templates that are NOT time-fitted. */
export const SLOT_COUNT: Partial<Record<TemplateKey, Record<Bucket, number>>> = {
  strength_endurance: { 30: 3, 45: 4, 60: 4, 90: 5 },
  recovery: { 30: 3, 45: 4, 60: 5, 90: 5 },
  primer: { 30: 4, 45: 4, 60: 4, 90: 4 },
  mobility_short: { 30: 3, 45: 3, 60: 3, 90: 3 },
  mobility_only: { 30: 3, 45: 4, 60: 5, 90: 6 },
};

export const FIXED_MINUTES: Partial<Record<TemplateKey, number>> = { mobility_short: 10, primer: 25 };
export const WARMUP_MINUTES = 5;

export interface Rx { sets: number; reps: string; rir: number; restSec: number }

/** all_round = these defaults. */
export const BASE_RX: Record<Role, Rx> = {
  main: { sets: 4, reps: '4-6', rir: 2, restSec: 150 },
  // 6–8 at 2 in reserve: strength + muscle without frying a fighter; 2 min so the reps are good ones.
  secondary: { sets: 3, reps: '6-8', rir: 2, restSec: 120 },
  accessory: { sets: 3, reps: '10', rir: 3, restSec: 45 },
  power: { sets: 3, reps: '3', rir: 3, restSec: 90 },
  speed: { sets: 3, reps: '5', rir: 4, restSec: 90 },
  endurance: { sets: 3, reps: '8-12', rir: 3, restSec: 60 },
  mobility: { sets: 1, reps: '60s', rir: 4, restSec: 15 },
};

/** Phases where the athlete's goal and split drive the plan (no camp or season block shaping it). */
export const GOAL_PHASES: readonly Phase[] = ['general', 'off_season'];
export const goalDriven = (phase: Phase): boolean => GOAL_PHASES.includes(phase);

/** Phase-specific overrides (camp; season ones are DRAFT — coach review). */
export const PHASE_RX: Partial<Record<Phase, Partial<Record<Role, Partial<Rx>>>>> = {
  base: { main: { sets: 3, reps: '5-6', rir: 2 }, secondary: { reps: '5-6' } },
  max_strength: {
    main: { sets: 4, reps: '3-5', rir: 1, restSec: 180 },
    secondary: { reps: '4-6', rir: 2 },
    accessory: { sets: 2 },
  },
  taper: { main: { reps: '3-5', rir: 2 } },
  fight_week: { power: { sets: 2 } },
  // DRAFT — coach review (season mode, Part 4)
  pre_season: { main: { reps: '3-5', rir: 2 } },
  in_season: { main: { sets: 3, reps: '3-5', rir: 2 }, accessory: { sets: 2 } },
  post_season: { main: { sets: 2, reps: '6-8', rir: 3 }, secondary: { rir: 3 } },
};

/** Goal overrides — general phase only (camp phases take over). Safety clamps still win. (§4.3) */
export const GOAL_RX: Partial<Record<Goal, Partial<Record<Role, Partial<Rx>>>>> = {
  strength: { main: { sets: 5, reps: '3-5', rir: 2, restSec: 180 }, secondary: { reps: '4-6', rir: 2, restSec: 120 } },
  size: {
    main: { sets: 4, reps: '6-10', rir: 2, restSec: 120 },
    secondary: { sets: 4, reps: '8-12', rir: 1, restSec: 90 },
    accessory: { sets: 3, reps: '12-15' },
  },
  power: { main: { sets: 4, reps: '3-5', rir: 3 }, secondary: { reps: '4-6', rir: 3 } },
};

/** Goals that open lifting sessions with a power block (jumps/throws) — §4.3. */
export const POWER_BLOCK: Record<Goal, { templates: readonly TemplateKey[]; size: 1 | 2 } | null> = {
  power: { templates: ['full_a', 'full_b', 'upper', 'push', 'pull', 'lower'], size: 2 },
  all_round: { templates: ['upper', 'push', 'pull', 'lower'], size: 1 },
  strength: null,
  size: null,
};

/** Bodyweight-only strength work uses higher reps with a slow tempo. */
export const BODYWEIGHT_STRENGTH_REPS = '8-12';

/** Set multiplier per phase, for the session kinds listed. */
export const VOLUME: Partial<Record<Phase, { factor: number; kinds: readonly SessionKind[]; note: ReasonCode }>> = {
  power: { factor: 0.7, kinds: ['full_body', 'upper', 'lower'], note: 'power_phase_volume' },
  taper: { factor: 0.5, kinds: ['full_body', 'upper', 'lower', 'lower_light', 'power', 'strength_endurance'], note: 'taper_volume' },
  // DRAFT — coach review. in_season's factor is the sport's seasonDefaults.inSeasonVolumeFactor when it has one.
  in_season: { factor: 0.7, kinds: ['full_body', 'upper', 'lower', 'lower_light'], note: 'in_season_volume' },
  post_season: { factor: 0.6, kinds: ['full_body', 'upper', 'lower', 'lower_light', 'power', 'strength_endurance'], note: 'post_season_volume' },
};

/** Deload: volume −40%, RIR +2 (§4.8). */
export const DELOAD = { factor: 0.6, rirPlus: 2, everyNthWeek: 4, earlyRoughCheckIns: 3, earlyWindowDays: 7 } as const;

export const ROLE_NOTES: Partial<Record<Role, ReasonCode>> = { power: 'ex_power', speed: 'ex_speed' };

const W_FULL = ['2 min skipping or an easy jog', 'Hip 90/90 + world’s greatest stretch', 'Two ramp-up sets of your first lift'];
const W_UPPER = ['2 min skipping or an easy jog', 'Band pull-aparts + arm circles', 'Two ramp-up sets of your first lift'];
const W_POWER = ['3 min skipping', 'Leg swings + ankle rocks', 'A few build-up jumps at half effort'];

export const WARMUPS: Record<TemplateKey, readonly string[]> = {
  full_a: W_FULL, full_b: W_FULL, full_c: W_POWER, lower: W_FULL, lower_light: W_POWER,
  upper: W_UPPER, push: W_UPPER, pull: ['2 min skipping or an easy jog', 'Band pull-aparts + dead hang', 'Two ramp-up sets of your first lift'],
  power: W_POWER,
  strength_endurance: ['2 min skipping or an easy jog', 'World’s greatest stretch', 'One light set of each movement'],
  recovery: ['3 min easy walk or bike', 'Slow nasal breathing'],
  primer: ['3 min skipping', 'Leg swings + ankle rocks'],
  mobility_short: [],
  mobility_only: ['Easy breathing — nothing that hurts'],
};
