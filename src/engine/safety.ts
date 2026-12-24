// Safety guardrails. Applied LAST to every generated or adjusted session.
// Idempotent: applySafety(applySafety(s)) deep-equals applySafety(s).
import { heavyGroups } from './groups';
import { capContacts, clampMinReps, contactsPerSet, parseReps } from './reps';
import { ageAllows, findSubstitute, getExercise, isLoaded, type ExerciseFilter } from './select';
import { annotate } from './annotate';
import { reason, say } from './reasons';
import type { AdjustmentReason, Exercise, PlannedExercise, PlannedSession, Profile, ReasonCode } from './types';

export interface SafetyContext {
  profile: Profile;
  /** 0-based weeks since the plan started. */
  weekIndex: number;
  /** Days until an active camp's event (undefined = no camp). */
  daysToEvent?: number;
  /** The event word for notes ("fight", "tournament"). Absent = the generic word. */
  event?: string;
}

interface GuardHit { session: PlannedSession; reason: AdjustmentReason; note: ReasonCode }
type Guard = (s: PlannedSession, ctx: SafetyContext) => GuardHit | null;

export const TECHNIQUE_WEEKS = 3;
export const JUMP_CAP = { youth: 30, default: 40 } as const;
export const NO_HEAVY_LEGS_DAYS = 5;
export const NO_LOADING_DAYS = 3;

/** Reason codes for each guard (copy in reasons.ts). */
export const SAFETY_NOTES = {
  youth: 'safety_youth', teen: 'safety_teen', newLifter: 'safety_new_lifter', minAge: 'safety_min_age',
  neck: 'safety_neck', heavyLegs: 'safety_heavy_legs', noLoading: 'safety_no_loading', jumps: 'safety_jumps',
  recovery: 'safety_recovery', weeklyCap: 'safety_weekly_cap', phase: 'safety_phase',
} as const satisfies Record<string, ReasonCode>;

export const WEIGHT_CUT_MESSAGE =
  'Weight cutting is outside what this app does — talk to your coach or a medical professional.';
export const DISCLAIMER =
  'General fitness guidance, not medical advice. Stop and see a professional if you’re injured.';

const WEIGHT_CUT_PATTERNS: readonly RegExp[] = [
  /weight[\s-]*cut/i, /cut(ting)?\s+weight/i, /make\s+weight/i, /weigh[\s-]*ins?\b/i, /dehydrat/i,
  /water\s*(load|cut|manipulat)/i, /sauna\s*suit/i, /sweat(ing)?\s+(it\s+)?(out|off)/i, /calori/i,
  /drop\s+(a\s+)?weight\s*class/i, /(lose|drop|shed)\s+\d+(\.\d+)?\s*(kg|kgs|kilos?|lbs?|pounds?)/i,
];

/** True if free text asks about weight cutting / dehydration / calories. */
export function mentionsWeightCut(text: string): boolean {
  return WEIGHT_CUT_PATTERNS.some((re) => re.test(text));
}

// ---------- helpers ----------

/** Notes that name the event ("Fight's close…"): they carry the event word as a param. */
const EVENT_NOTES: readonly ReasonCode[] = [SAFETY_NOTES.heavyLegs, SAFETY_NOTES.noLoading];

function withHit(s: PlannedSession, adj: AdjustmentReason, note: ReasonCode, ctx: SafetyContext): PlannedSession {
  return annotate(s, adj, reason(note, ctx.event && EVENT_NOTES.includes(note) ? { event: ctx.event } : undefined));
}

function changed(a: PlannedSession, b: PlannedSession): boolean {
  return JSON.stringify(a) !== JSON.stringify(b);
}

function hit(before: PlannedSession, after: PlannedSession, adj: AdjustmentReason, note: ReasonCode): GuardHit | null {
  return changed(before, after) ? { session: after, reason: adj, note } : null;
}

/**
 * Re-prescribe a substitute. keepRx (logger swap, §3.3): keep the slot's sets/reps/RIR exactly.
 * Otherwise (engine substitutions) adapt reps to the substitute (its fixed dose, or 8–12 for bodyweight strength).
 */
export function swapIn(pe: PlannedExercise, sub: Exercise, old: Exercise, keepRx = false): PlannedExercise {
  const note = reason('ex_swapped', { name: old.name });
  const base = { exerciseId: sub.id, restSec: pe.restSec, note, notes: say(note), ...(pe.role ? { role: pe.role } : {}) };
  if (keepRx) return { ...base, sets: pe.sets, reps: pe.reps, targetRir: pe.targetRir };
  const mobility = sub.pattern === 'mobility';
  return {
    ...base,
    sets: mobility ? Math.min(pe.sets, 2) : pe.sets,
    reps: sub.dose ?? (isLoaded(sub) || sub.type !== 'strength' ? pe.reps : '8-12'),
    targetRir: mobility ? Math.max(pe.targetRir, 4) : pe.targetRir,
  };
}

/** Replace exercises failing `bad` with a substitute matching `filter`; drop if none. */
export function replaceWhere(
  s: PlannedSession, profile: Profile, bad: (ex: Exercise) => boolean, filter: ExerciseFilter,
): PlannedSession {
  const used = s.exercises.map((e) => e.exerciseId);
  const never = profile.never ?? [];
  const out: PlannedExercise[] = [];
  let next: PlannedSession = s;
  for (const pe of s.exercises) {
    const ex = getExercise(pe.exerciseId);
    if (!bad(ex)) { out.push(pe); continue; }
    const sub = findSubstitute(ex, profile, { ...filter, exclude: used }, never);
    if (sub && !bad(sub)) {
      used.push(sub.id);
      out.push(swapIn(pe, sub, ex));
      if (never.includes(sub.id)) next = annotate(next, null, reason('never_safety_fallback', { what: sub.name }));
    }
  }
  return { ...next, exercises: out };
}

function clamp(s: PlannedSession, minReps: number, minRir: number): PlannedSession {
  const exercises = s.exercises.map((pe) => {
    const ex = getExercise(pe.exerciseId);
    const repsApply = (ex.type === 'strength' || ex.type === 'accessory') && parseReps(pe.reps).unit === 'reps';
    return {
      ...pe,
      reps: repsApply ? clampMinReps(pe.reps, minReps) : pe.reps,
      targetRir: Math.max(pe.targetRir, minRir),
    };
  });
  return { ...s, exercises };
}

// ---------- guards (order matters: substitutions first, clamps last) ----------

const guardMinAge: Guard = (s, { profile }) =>
  hit(s, replaceWhere(s, profile, (ex) => !ageAllows(profile.ageBand, ex.minAgeBand), {}), 'safety_age', SAFETY_NOTES.minAge);

const guardNeck: Guard = (s, { profile }) => {
  const isNeck = (ex: Exercise) => ex.pattern === 'neck';
  const kept = s.exercises.filter((pe) => !isNeck(getExercise(pe.exerciseId)) || getExercise(pe.exerciseId).isometric);
  const maxSets = profile.ageBand === '13_15' ? 2 : 3;
  const exercises = kept.map((pe) => (isNeck(getExercise(pe.exerciseId)) ? { ...pe, sets: Math.min(pe.sets, maxSets) } : pe));
  return hit(s, { ...s, exercises }, 'safety_neck', SAFETY_NOTES.neck);
};

const guardHeavyNearEvent: Guard = (s, { profile, daysToEvent: d }) => {
  if (d === undefined || d < 0 || d > NO_HEAVY_LEGS_DAYS) return null;
  const after = replaceWhere(s, profile, (ex) => ex.lowerBodyHeavy, { heavy: false });
  return hit(s, after, 'safety_event_proximity', SAFETY_NOTES.heavyLegs);
};

const guardNoLoadingNearEvent: Guard = (s, { profile, daysToEvent: d }) => {
  if (d === undefined || d < 0 || d > NO_LOADING_DAYS) return null;
  const after = replaceWhere(s, profile, (ex) => isLoaded(ex) || ex.lowerBodyHeavy, { heavy: false, loaded: false });
  return hit(s, after, 'safety_event_proximity', SAFETY_NOTES.noLoading);
};

const guardPhase: Guard = (s, { profile }) => {
  if (s.phase !== 'max_strength') return null;
  if (profile.ageBand === '13_15') return hit(s, { ...s, phase: 'base' }, 'safety_age', SAFETY_NOTES.phase);
  if (profile.experience === 'new') return hit(s, { ...s, phase: 'base' }, 'safety_new_lifter', SAFETY_NOTES.phase);
  return null;
};

const guardYouth: Guard = (s, { profile }) =>
  profile.ageBand === '13_15' ? hit(s, clamp(s, 6, 3), 'safety_age', SAFETY_NOTES.youth) : null;

const guardTeen: Guard = (s, { profile }) =>
  profile.ageBand === '16_17' ? hit(s, clamp(s, 3, 2), 'safety_age', SAFETY_NOTES.teen) : null;

const guardNewLifter: Guard = (s, { profile, weekIndex }) =>
  profile.experience === 'new' && weekIndex < TECHNIQUE_WEEKS
    ? hit(s, clamp(s, 6, 3), 'safety_new_lifter', SAFETY_NOTES.newLifter)
    : null;

const guardRecovery: Guard = (s) => (s.kind === 'recovery' ? hit(s, clamp(s, 0, 4), 'safety_recovery', SAFETY_NOTES.recovery) : null);

const guardJumps: Guard = (s, { profile }) => {
  const capTotal = profile.ageBand === '13_15' ? JUMP_CAP.youth : JUMP_CAP.default;
  return hit(s, capJumps(s, capTotal), 'safety_jump_cap', SAFETY_NOTES.jumps);
};

const GUARDS: readonly Guard[] = [
  guardMinAge, guardNeck, guardHeavyNearEvent, guardNoLoadingNearEvent, guardPhase,
  guardYouth, guardTeen, guardNewLifter, guardRecovery, guardJumps,
];

export function isHighImpactJump(ex: Exercise): boolean {
  return ex.pattern === 'jump' && ex.impact === 'high';
}

export function jumpContacts(s: PlannedSession): number {
  return s.exercises.reduce((sum, pe) => {
    const ex = getExercise(pe.exerciseId);
    return isHighImpactJump(ex) ? sum + pe.sets * contactsPerSet(pe.reps) : sum;
  }, 0);
}

/** Trim sets, then reps, then whole exercises (last first) until total contacts ≤ cap. */
export function capJumps(s: PlannedSession, capTotal: number): PlannedSession {
  let exercises = s.exercises.map((pe) => ({ ...pe }));
  for (let i = exercises.length - 1; i >= 0 && jumpContacts({ ...s, exercises }) > capTotal; i--) {
    const pe = exercises[i];
    if (!isHighImpactJump(getExercise(pe.exerciseId))) continue;
    const budget = capTotal - (jumpContacts({ ...s, exercises }) - pe.sets * contactsPerSet(pe.reps));
    if (budget < 1) { exercises = exercises.filter((_, j) => j !== i); continue; }
    while (pe.sets > 1 && pe.sets * contactsPerSet(pe.reps) > budget) pe.sets--;
    if (pe.sets * contactsPerSet(pe.reps) > budget) pe.reps = capContacts(pe.reps, budget);
  }
  return { ...s, exercises };
}

/** Apply every per-session guardrail. Wins over every other rule. */
export function applySafety(session: PlannedSession, ctx: SafetyContext): PlannedSession {
  return GUARDS.reduce((s, guard) => {
    const r = guard(s, ctx);
    return r ? withHit(r.session, r.reason, r.note, ctx) : s;
  }, session);
}

/** Heavy legs as PRESCRIBED (spec 2026-11-16 §5a.1): a lightened squat no longer counts toward the weekly cap. */
export function hasHeavyLegs(s: PlannedSession): boolean {
  return heavyGroups(s).includes('legs');
}

export const MAX_HEAVY_SESSIONS_PER_WEEK = 2;

/** Weekly cap on heavy-leg sessions, then per-session guards. */
export function applyWeeklySafety(
  sessions: readonly PlannedSession[], ctxFor: (s: PlannedSession) => SafetyContext, alreadyHeavy = 0,
): PlannedSession[] {
  let heavy = alreadyHeavy; // heavy-leg sessions already logged this week count toward the cap
  const capped = [...sessions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((s) => {
    if (!hasHeavyLegs(s)) return s;
    heavy++;
    if (heavy <= MAX_HEAVY_SESSIONS_PER_WEEK) return s;
    const ctx = ctxFor(s);
    const after = replaceWhere(s, ctx.profile, (ex) => ex.lowerBodyHeavy, { heavy: false });
    return withHit(after, 'safety_weekly_cap', SAFETY_NOTES.weeklyCap, ctx);
  });
  return capped.map((s) => applySafety(s, ctxFor(s)));
}
