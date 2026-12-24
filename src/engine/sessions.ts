// Build a session's exercises / sets / targets from a template, fitted to the session length.
import { render } from './annotate';
import { applyHard, HARD, hardApplies } from './hard';
import { reason, say } from './reasons';
import { available, getExercise, isBodyweightOnly, isLoaded, type Athlete } from './select';
import {
  BASE_RX, BODYWEIGHT_STRENGTH_REPS, bucketFor, COUNT_BOUNDS, FIXED_MINUTES, GOAL_RX, goalDriven, PHASE_RX, POWER_BLOCK, ROLE_NOTES,
  SLOT_COUNT, TEMPLATES, TIME_FITTED, VOLUME, WARMUP_MINUTES, WARMUPS, type Role, type Rx, type Slot, type TemplateKey,
} from './templates';
import { seasonDefaults } from './season';
import { getSport } from '../sports';
import type {
  AdjustmentReason, BodyRegion, Exercise, Goal, Phase, PlannedExercise, PlannedSession, Profile, Reason, SessionKind, Variant, Pattern } from './types';

export interface BuildArgs {
  date: string;
  kind: SessionKind;
  variant?: Variant;
  phase: Phase;
  profile: Profile;
  template?: TemplateKey;
  /** Changes week to week → accessory variety. */
  rotation: number;
  /** Changes every 4 weeks → stable main lift for progression. */
  mainRotation: number;
  why: Reason;
  notes?: Reason[];
  adjustedBy?: AdjustmentReason[];
  avoidRegions?: readonly BodyRegion[];
  id?: string;
  /** Strength-pattern counts already planned this week: multi-pattern slots pick the least-covered one. */
  weekPatterns?: Readonly<Partial<Record<Pattern, number>>>;
}

export const goalOf = (p: Pick<Profile, 'goal'>): Goal => p.goal ?? 'all_round';

export function templateFor(kind: SessionKind, variant?: Variant): TemplateKey {
  if (kind === 'full_body') return variant === 'B' ? 'full_b' : variant === 'C' ? 'full_c' : 'full_a';
  if (kind === 'upper') return variant === 'push' ? 'push' : variant === 'pull' ? 'pull' : 'upper';
  return kind;
}

/** Highest-priority slots up to the count, in display order. */
export function pickSlots(key: TemplateKey, minutes: Profile['sessionMinutes']): Slot[] {
  const slots = TEMPLATES[key];
  const b = bucketFor(minutes);
  const count = TIME_FITTED.includes(key) ? COUNT_BOUNDS[b].max : SLOT_COUNT[key]?.[b] ?? slots.length;
  const keep = [...slots].sort((a, b) => a.priority - b.priority).slice(0, count);
  return slots.filter((s) => keep.includes(s));
}

/** Goal power block (jumps/throws first), replacing the lowest-priority slots so the count holds. */
export function withPowerBlock(key: TemplateKey, slots: Slot[], goal: Goal, phase: Phase): Slot[] {
  const block = POWER_BLOCK[goal];
  if (!goalDriven(phase) || !block || !block.templates.includes(key)) return slots;
  const legs = key === 'lower' || key === 'full_a' || key === 'full_b';
  const order: Slot['patterns'][] = legs ? [['jump'], ['throw']] : [['throw'], ['jump']];
  const power = order.slice(0, block.size).map((patterns, i): Slot => ({ patterns, types: ['power'], role: 'power', priority: -2 + i }));
  const kept = [...slots].sort((a, b) => a.priority - b.priority).slice(0, slots.length - power.length);
  return [...power, ...slots.filter((s) => kept.includes(s))];
}

/** Narrow to the best tier: real power lifts for speed work, equipment-based lifts over bodyweight swaps. */
export function preferTier(pool: Exercise[], role: Role): Exercise[] {
  const tiers: Array<(e: Exercise) => boolean> = [];
  if (role === 'speed') tiers.push((e) => e.type === 'power');
  if (role === 'speed' || role === 'main' || role === 'secondary' || role === 'endurance') tiers.push((e) => !isBodyweightOnly(e));
  for (const t of tiers) {
    const narrowed = pool.filter(t);
    if (narrowed.length > 0) return narrowed;
  }
  return pool;
}

/** Beginner-friendly versions an experienced lifter has outgrown (used only when a stronger option fits the slot). */
const NOVICE = new Set(['goblet_squat', 'bw_squat', 'band_row', 'band_pulldown', 'incline_push_up', 'table_row', 'reverse_lunge_bw', 'split_squat_bw']);
/** Trimmed to 2 sets per exercise on 4+ lifting days. */
const TRUNK_NECK_GRIP = new Set<Pattern>(['core_anti_rotation', 'core_anti_extension', 'core_flexion', 'carry', 'neck', 'grip']);
const SIZE_REPS = '6-12';

/** Body areas for week-level balance. */
const FAMILY: Partial<Record<Pattern, string>> = {
  squat: 'knee', lunge: 'knee', hinge: 'hip', carry: 'trunk', core_anti_rotation: 'trunk', core_anti_extension: 'trunk', core_flexion: 'trunk',
};

function pickExercise(slot: Slot, a: BuildArgs, used: string[], slotIndex: number, never: readonly string[] = a.profile.never ?? []): Exercise | undefined {
  const athlete: Athlete = a.profile;
  let pool = available(athlete, {
    patterns: slot.patterns, types: slot.types, heavy: slot.heavy === 'avoid' ? false : undefined,
    avoidRegions: a.avoidRegions, exclude: [...used, ...never],
  });
  pool = preferTier(pool, slot.role);
  if (a.profile.experience === 'experienced' && (slot.role === 'main' || slot.role === 'secondary')) {
    const advanced = pool.filter((e) => !NOVICE.has(e.id));
    if (advanced.length > 0) pool = advanced;
  }
  if (slot.patterns.length > 1) {
    // Prefer a pattern this session hasn't used yet (no RDL + DB RDL on one day).
    const usedPatterns = used.map((id) => getExercise(id).pattern);
    const fresh = pool.filter((e) => !usedPatterns.includes(e.pattern));
    if (fresh.length > 0) pool = fresh;
    // …and the body area the WEEK has trained least (knee / hip / push / pull…), so nothing is left out.
    // Ties go to the template's own pattern order.
    if (a.weekPatterns) {
      const family = (p: Pattern) => FAMILY[p] ?? p;
      const load = (p: Pattern) => Object.entries(a.weekPatterns ?? {})
        .filter(([q]) => family(q as Pattern) === family(p)).reduce((n, [, v]) => n + (v ?? 0), 0);
      const candidates = slot.patterns.filter((p) => pool.some((e) => e.pattern === p));
      const best = [...candidates].sort((x, y) => load(x) - load(y) || slot.patterns.indexOf(x) - slot.patterns.indexOf(y))[0];
      if (best) pool = pool.filter((e) => e.pattern === best);
    }
  }
  if (slot.heavy === 'prefer') {
    const heavy = pool.filter((e) => e.lowerBodyHeavy);
    if (heavy.length > 0) pool = heavy;
  }
  if (pool.length === 0) return undefined;
  const rot = slot.role === 'main' ? a.mainRotation : a.rotation + slotIndex;
  return pool[rot % pool.length];
}

/** Camp / season phases drive prescriptions; outside them ('general', 'off_season') the goal does. */
export function rxFor(role: Role, phase: Phase, goal: Goal = 'all_round'): Rx {
  const over = goalDriven(phase) ? GOAL_RX[goal]?.[role] : PHASE_RX[phase]?.[role];
  return { ...BASE_RX[role], ...(over ?? {}) };
}

export function prescribe(role: Role, phase: Phase, kind: SessionKind, ex: Exercise, goal: Goal = 'all_round'): PlannedExercise {
  const rx = rxFor(role, phase, goal);
  const strengthRole = role === 'main' || role === 'secondary' || role === 'endurance';
  const bodyweightStrength = strengthRole && !ex.dose && !isLoaded(ex) && ex.type === 'strength';
  // Size: a fixed low-rep strength dose (e.g. pull-ups 3–6) moves into a muscle-building range.
  const sizeRange = goal === 'size' && strengthRole && ex.type === 'strength' && ex.dose !== undefined && /^\d+-\d+$/.test(ex.dose);
  const reps = sizeRange ? SIZE_REPS : ex.dose ?? (bodyweightStrength && role !== 'endurance' ? BODYWEIGHT_STRENGTH_REPS : rx.reps);
  const goalNote = goalDriven(phase) && role === 'main' && goal === 'power' ? reason('ex_goal_power') : undefined;
  const roleNote = ROLE_NOTES[role];
  const note = roleNote ? reason(roleNote) : goalNote ?? (bodyweightStrength ? reason('ex_tempo') : undefined);
  return {
    exerciseId: ex.id,
    sets: rx.sets,
    reps,
    targetRir: kind === 'recovery' ? Math.max(rx.rir, 4) : rx.rir,
    restSec: rx.restSec,
    ...(note ? { note, notes: say(note) } : {}),
  };
}

/** Phase volume changes (power −30%, taper −50%, in-season by sport). `factor` overrides the table's (in-season). */
export function applyVolume(exercises: PlannedExercise[], phase: Phase, kind: SessionKind, factor?: number): { exercises: PlannedExercise[]; note?: Reason } {
  const v = VOLUME[phase];
  if (!v || !v.kinds.includes(kind)) return { exercises };
  const f = factor ?? v.factor;
  return { exercises: exercises.map((e) => ({ ...e, sets: Math.max(1, Math.round(e.sets * f)) })), note: reason(v.note) };
}

/** Warm-up + Σ sets × (work + rest), in minutes. */
export function estimateMinutes(exercises: readonly PlannedExercise[], warmup: number = WARMUP_MINUTES): number {
  const sec = exercises.reduce((t, pe) => t + pe.sets * (getExercise(pe.exerciseId).timePerSetSec + pe.restSec), 0);
  return Math.round(warmup + sec / 60);
}

export const TRIM_ORDER: readonly Role[] = ['mobility', 'accessory', 'secondary', 'endurance', 'speed'];
type Item = { slot: Slot; pe: PlannedExercise };

/** Drop accessories first (then secondaries) until the session fits, never below the count minimum. */
export function fitToTime(items: Item[], minutes: number): Item[] {
  let out = [...items];
  const { min } = COUNT_BOUNDS[bucketFor(minutes)];
  while (out.length > min && estimateMinutes(out.map((i) => i.pe)) > minutes) {
    const victim = TRIM_ORDER
      .map((role) => out.filter((i) => i.slot.role === role).sort((a, b) => b.slot.priority - a.slot.priority)[0])
      .find((i) => i !== undefined);
    if (!victim) break;
    out = out.filter((i) => i !== victim);
  }
  return out;
}

const FILL_ORDER: readonly Role[] = ['main', 'secondary', 'endurance', 'accessory'];
const MAX_EXTRA_SETS = 2;
const MAX_SETS = 6;

/**
 * Long sessions (75–90 min): templates top out at 6–7 exercises, so add sets — main lifts first, then
 * secondaries, then accessories, at most +2 each — until the time is used. Shorter buckets never get here,
 * so 30 / 45 / 60 plans are unchanged.
 */
export function fillToTime(items: Item[], minutes: number): Item[] {
  if (bucketFor(minutes) !== 90) return items;
  const out = items.map((i) => ({ ...i, pe: { ...i.pe } }));
  const added = new Map<number, number>();
  for (let round = 0; round < MAX_EXTRA_SETS; round++) {
    for (const role of FILL_ORDER) {
      out.forEach((it, idx) => {
        if (it.slot.role !== role || it.pe.sets >= MAX_SETS || (added.get(idx) ?? 0) > round) return;
        const next = { ...it.pe, sets: it.pe.sets + 1 };
        if (estimateMinutes(out.map((x, j) => (j === idx ? next : x.pe))) > minutes) return;
        out[idx] = { ...it, pe: next };
        added.set(idx, (added.get(idx) ?? 0) + 1);
      });
    }
  }
  return out;
}

/** Hard's extra accessory slots: the template's unused accessory slots first, then repeats of its accessory slots. Lowest priority. */
function extraSlots(key: TemplateKey, picked: readonly Slot[]): Slot[] {
  const accessory = (s: Slot) => s.role === 'accessory';
  const pool = [...TEMPLATES[key].filter((s) => accessory(s) && !picked.includes(s)), ...picked.filter(accessory)];
  return pool.slice(0, HARD.extraAccessorySlots).map((s, i) => ({ ...s, priority: 100 + i }));
}

/**
 * Neck work is for sports that take it (combat, or a config that protects the neck, e.g. football, rugby). Every
 * other sport gets grip or trunk work in those accessory slots instead (all-sports Part 4).
 */
export function wantsNeck(sport: string): boolean {
  const c = getSport(sport);
  return c.family === 'combat' || c.emphasis.includes('neck');
}
export function forSport(slots: Slot[], sport: string): Slot[] {
  if (wantsNeck(sport)) return slots;
  return slots.map((s) => {
    if (!s.patterns.includes('neck')) return s;
    const rest = s.patterns.filter((p) => p !== 'neck');
    return { ...s, patterns: rest.length > 0 ? rest : ['core_anti_rotation'] };
  });
}

export function buildSession(a: BuildArgs): PlannedSession {
  const key = a.template ?? templateFor(a.kind, a.variant);
  const goal = goalOf(a.profile);
  const used: string[] = [];
  const neverNotes: Reason[] = [];
  let items: Item[] = [];
  // Hard: up to 2 extra accessory slots (trimmed first when time runs out). Fixed-length sessions stay as they are.
  const hard = hardApplies(a.profile, a.phase, a.kind) && FIXED_MINUTES[key] === undefined;
  const baseSlots = forSport(withPowerBlock(key, pickSlots(key, a.profile.sessionMinutes), goal, a.phase), a.profile.sport);
  const slots = hard ? [...baseSlots, ...extraSlots(key, baseSlots)] : baseSlots;
  slots.forEach((slot, i) => {
    const ex = pickExercise(slot, a, used, i);
    if (!ex) {
      // Empty only because of the Never list? Say so (once per pattern word). Hard's extra slots just stay empty.
      if (i < baseSlots.length && (a.profile.never ?? []).length > 0 && pickExercise(slot, a, used, i, [])) {
        const note = reason('never_slot_dropped', { what: slot.patterns[0].replace(/_/g, ' ') });
        if (!neverNotes.some((n) => n.params?.what === note.params?.what)) neverNotes.push(note);
      }
      return;
    }
    used.push(ex.id);
    items.push({ slot, pe: prescribe(slot.role, a.phase, a.kind, ex, goal) });
  });
  const vol = applyVolume(items.map((i) => i.pe), a.phase, a.kind, a.phase === 'in_season' ? seasonDefaults(a.profile.sport).inSeasonVolumeFactor : undefined);
  items = items.map((it, i) => ({ ...it, pe: vol.exercises[i] }));
  if (a.profile.liftingDaysPerWeek >= 4) {
    items = items.map((it) => (TRUNK_NECK_GRIP.has(getExercise(it.pe.exerciseId).pattern) && it.pe.sets > 2 ? { ...it, pe: { ...it.pe, sets: 2 } } : it));
  }
  if (hard) items = items.map((it) => ({ ...it, pe: applyHard({ ...it.pe, role: it.slot.role }, a.profile) }));
  const fitted = TIME_FITTED.includes(key) || hard;
  if (fitted) items = fitToTime(items, a.profile.sessionMinutes);
  // More time (75–90 min) adds sets on every session that isn't a fixed-length one (primer / mobility).
  const long = bucketFor(a.profile.sessionMinutes) === 90 && FIXED_MINUTES[key] === undefined;
  if (long) items = fillToTime(items, a.profile.sessionMinutes);
  // Role travels with each exercise: only main/secondary strength work casts a heavy shadow (groups.ts).
  const exercises = items.map((i) => ({ ...i.pe, role: i.slot.role }));
  const warm = WARMUPS[key];
  return render({
    id: a.id ?? `${a.date}-${a.kind}`,
    date: a.date,
    kind: a.kind,
    ...(a.variant ? { variant: a.variant } : {}),
    phase: a.phase,
    exercises,
    ...(a.adjustedBy && a.adjustedBy.length > 0 ? { adjustedBy: [...a.adjustedBy] } : {}),
    why: '',
    notes: [],
    reasons: [a.why, ...(a.notes ?? []), ...(vol.note ? [vol.note] : []), ...neverNotes],
    warmup: { minutes: warm.length > 0 ? WARMUP_MINUTES : 0, items: [...warm] },
    minutes: FIXED_MINUTES[key] ?? (fitted || long ? Math.min(a.profile.sessionMinutes, estimateMinutes(exercises)) : a.profile.sessionMinutes),
  });
}
