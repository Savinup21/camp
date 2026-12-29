// Daily check-in → today's adjustment (§4.7).
import { groupPhrase, heavyGroups, lightenGroups, SPORT_NEEDS } from './groups';
import { annotate } from './annotate';
import { REGION_NAME } from './copy';
import { reason } from './reasons';
import { applySafety, isHighImpactJump, replaceWhere, swapIn, type SafetyContext } from './safety';
import { findSubstitute, getExercise, loadsAny } from './select';
import { buildSession } from './sessions';
import type { AdjustmentReason, BodyRegion, CheckIn, PlannedSession, ReasonCode } from './types';

export type Readiness = 'green' | 'amber' | 'red';

export interface AdjustContext extends SafetyContext {
  /** User confirmed "Do the original anyway" on a red day. Never applies to sharp pain. */
  forceOriginal?: boolean;
  /** false = skip amber fine-tuning (free tier). Safety adjustments always run. Default true. */
  amber?: boolean;
}

const SORENESS: Record<CheckIn['soreness'], number> = { 1: 0, 2: 0, 3: 0, 4: -1, 5: -2 };
const ENERGY: Record<CheckIn['energy'], number> = { 1: -2, 2: -1, 3: 0, 4: 0, 5: 1 };

/** Hard training in the last 24h — answered directly, or (legacy check-ins) done earlier today. */
export function hardRecently(c: Pick<CheckIn, 'hardSportLast24h' | 'training' | 'trainingIntensity'>): boolean {
  return c.hardSportLast24h || (c.training === 'after' && c.trainingIntensity === 'hard');
}

export function readinessScore(c: Pick<CheckIn, 'hardSportLast24h' | 'soreness' | 'energy' | 'training' | 'trainingIntensity'>): number {
  return (hardRecently(c) ? -2 : 0) + SORENESS[c.soreness] + ENERGY[c.energy];
}

export function readinessLevel(score: number): Readiness {
  if (score >= -1) return 'green';
  if (score >= -3) return 'amber';
  return 'red';
}

/** Replace the session with recovery, keeping id and date. (Sharp pain then drops every exercise: rest.) */
export function toRecovery(
  s: PlannedSession, ctx: AdjustContext, adj: AdjustmentReason, why: ReasonCode, avoid: BodyRegion[], params?: Record<string, string>,
): PlannedSession {
  return buildSession({
    id: s.id,
    date: s.date,
    kind: 'recovery',
    phase: s.phase,
    template: adj === 'sharp_pain' ? 'mobility_only' : 'recovery',
    profile: ctx.profile,
    rotation: ctx.weekIndex,
    mainRotation: 0,
    why: reason(why, params),
    adjustedBy: [...(s.adjustedBy ?? []), adj],
    avoidRegions: avoid,
  });
}

/** Amber: −1 set (min 1), +1 RIR, high-impact jumps → low-impact options. */
export function applyAmber(s: PlannedSession, ctx: AdjustContext): PlannedSession {
  const used = s.exercises.map((e) => e.exerciseId);
  const fellBack: string[] = [];
  const exercises = s.exercises.map((pe) => {
    const eased = { ...pe, sets: Math.max(1, pe.sets - 1), targetRir: pe.targetRir + 1 };
    const ex = getExercise(pe.exerciseId);
    if (!isHighImpactJump(ex)) return eased;
    const sub = findSubstitute(ex, ctx.profile, { patterns: ['jump', 'throw'], impact: 'low', exclude: used }, ctx.profile.never ?? []);
    if (!sub) return eased;
    used.push(sub.id);
    if ((ctx.profile.never ?? []).includes(sub.id)) fellBack.push(sub.name);
    return swapIn(eased, sub, ex);
  });
  const out = annotate({ ...s, exercises }, 'low_readiness', reason('low_readiness'));
  return fellBack.reduce((acc, what) => annotate(acc, null, reason('never_safety_fallback', { what })), out);
}

/** Mild pain: remove anything that loads the region; substitute or drop. */
export function avoidRegion(s: PlannedSession, region: BodyRegion, ctx: AdjustContext): PlannedSession {
  const bad = (ex: ReturnType<typeof getExercise>) => loadsAny(ex, [region]);
  if (!s.exercises.some((pe) => bad(getExercise(pe.exerciseId)))) return s;
  const after = replaceWhere(s, ctx.profile, bad, { avoidRegions: [region] });
  const params = { region: REGION_NAME[region] };
  if (after.exercises.length > 0) return annotate(after, 'pain', reason('pain_region', params));
  return toRecovery(s, ctx, 'pain', 'pain_region', [region], params);
}

/** Which fight-training protection applies today, if any (§4.7). */
export function trainingAdjustment(
  c: Pick<CheckIn, 'hardSoon' | 'training' | 'trainingIntensity'>,
): 'hard_training_soon' | 'lift_before_training' | 'hard_sport_today' | null {
  if (c.hardSoon) return 'hard_training_soon';
  if (c.training === 'before') return 'lift_before_training'; // legacy: what's coming is unknown → protect it
  if (c.training === 'after' && c.trainingIntensity === 'hard') return 'hard_sport_today';
  return null;
}

/**
 * Hard training coming up (or legacy: lifting first / after a hard session): every group the sport needs fresh is
 * kept light (spec 2026-11-16 §3.6) — same movements, lighter prescription. Unchanged → the same object.
 */
export function aroundTraining(s: PlannedSession, c: CheckIn, ctx: AdjustContext): PlannedSession {
  const adj = trainingAdjustment(c);
  if (!adj) return s;
  const hit = heavyGroups(s).filter((g) => SPORT_NEEDS[ctx.profile.sport].includes(g));
  if (hit.length === 0) return s;
  return annotate(lightenGroups(s, hit, ctx.profile), adj, reason(adj, { what: groupPhrase(hit) }));
}

/** Adjust a planned session to the day's check-in. Safety limits run last. */
export function adjustForCheckIn(session: PlannedSession, checkIn: CheckIn, ctx: AdjustContext): PlannedSession {
  const pain = checkIn.pain;
  if (pain && pain.severity === 'sharp') {
    // Camp 2.0 §6: sharp pain → rest and a qualified assessment. No exercise is offered as treatment (no mobility).
    const rest = applySafety(toRecovery(session, ctx, 'sharp_pain', 'sharp_pain', [pain.region]), ctx);
    return { ...rest, exercises: [], minutes: 0 };
  }
  const level = readinessLevel(readinessScore(checkIn));
  let out = session;
  if (level === 'red' && !ctx.forceOriginal) {
    out = toRecovery(session, ctx, 'very_low_readiness', 'very_low_readiness', pain ? [pain.region] : []);
  } else if (level === 'amber' && ctx.amber !== false) {
    out = applyAmber(session, ctx);
  }
  out = aroundTraining(out, checkIn, ctx);
  if (pain) out = avoidRegion(out, pain.region, ctx);
  return applySafety(out, ctx);
}

/** @deprecated MVP name. */
export const adjustToday = adjustForCheckIn;
