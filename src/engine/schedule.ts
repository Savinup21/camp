// Weekly placement of lifting sessions around fight training (§4.2) and split recommendation (§4.3).
import { SESSION_HOUR, UNKNOWN_HOUR } from './clock';
import { HARD_WORD } from './copy';
import { MAIN_GROUPS, SPORT_NEEDS } from './groups';
import { templateFor } from './sessions';
import { TEMPLATES } from './templates';
import { WEEKDAY_NAMES } from './dates';
import { reason } from './reasons';
import type {
  FatigueGroup, Goal, Intensity, LiftingDays, Phase, Profile, Reason, SessionKind, Split, SportSession, Variant, Weekday,
} from './types';

export interface Slotted { kind: SessionKind; variant?: Variant }
export interface Placement extends Slotted {
  weekday: Weekday;
  why: Reason;
  notes: Reason[];
  conflict: boolean;
  /** Lightened because of 5+ hard days. */
  lightened: boolean;
}
/** A session already started/finished this week — immutable, but it counts for spacing and the weekly mix. */
export interface FixedDay { weekday: Weekday; slot: Slotted }

const FA: Slotted = { kind: 'full_body', variant: 'A' };
const FB: Slotted = { kind: 'full_body', variant: 'B' };
const FC: Slotted = { kind: 'full_body', variant: 'C' };
const UP: Slotted = { kind: 'upper' };
const PUSH: Slotted = { kind: 'upper', variant: 'push' };
const PULL: Slotted = { kind: 'upper', variant: 'pull' };
const LOW: Slotted = { kind: 'lower' };
const LL: Slotted = { kind: 'lower_light' };
const P: Slotted = { kind: 'power' };
const SE: Slotted = { kind: 'strength_endurance' };
const R: Slotted = { kind: 'recovery' };

/** §4.3: recommended split from lifting days (goal changes reps and emphasis, not the shape). */
export function recommendSplit(_goal: Goal, liftingDays: number): { split: Split; reason: Reason } {
  const days = Math.min(6, Math.max(2, liftingDays));
  return { split: days <= 3 ? 'full_body' : 'upper_lower', reason: reason(`split_${days}` as 'split_2') };
}

/** §4.3 split table. Push/pull/legs is an override only. */
export function splitMix(split: Split, days: LiftingDays): Slotted[] {
  if (split === 'full_body') return Array.from({ length: days }, (_, i) => [FA, FB, FC][i % 3]);
  if (split === 'ppl') return Array.from({ length: days }, (_, i) => [LOW, PUSH, PULL][i % 3]);
  const table: Record<LiftingDays, Slotted[]> = {
    2: [UP, LOW], 3: [UP, LOW, UP], 4: [UP, LOW, UP, LOW], 5: [UP, LOW, P, UP, LL], 6: [UP, LOW, P, UP, LL, R],
  };
  return [...table[days]];
}

/** Camp phases take over the split (§4.6). */
const CAMP_MIX: Record<Exclude<Phase, 'general'>, { 2: Slotted[]; 3: Slotted[]; extra: Slotted[] }> = {
  base: { 2: [SE, FA], 3: [FA, SE, UP], extra: [SE, R, R] },
  max_strength: { 2: [FA, P], 3: [FA, P, UP], extra: [SE, R, R] },
  power: { 2: [P, FA], 3: [P, FA, P], extra: [SE, R, R] },
  taper: { 2: [P, UP], 3: [P, UP, R], extra: [R, R, R] },
  fight_week: { 2: [R, R], 3: [R, R, R], extra: [R, R, R] },
  recovery: { 2: [R, R], 3: [R, R, R], extra: [R, R, R] },
};

/** Heavy-leg sessions: full body A/B and lower days. */
export const isHeavy = (s: Slotted): boolean => (s.kind === 'full_body' && s.variant !== 'C') || s.kind === 'lower';

const PREF: Record<Intensity | 'none', number> = { none: 10, technical: 6, varies: 4, moderate: 3, hard: -60 };
const RANK: Record<Intensity, number> = { varies: 0, technical: 1, moderate: 2, hard: 3 };
/** Days apart within one dated week (Sunday → next Monday is handled across weeks, not by wrapping). */
const gap = (a: number, b: number): number => Math.abs(a - b);

export function dayIntensity(sessions: readonly SportSession[], d: number): Intensity | 'none' {
  return sessions
    .filter((s) => s.weekday === d)
    .reduce<Intensity | 'none'>((acc, s) => (acc === 'none' || RANK[s.intensity] > RANK[acc] ? s.intensity : acc), 'none');
}

/** Hard session in the evening → lifting that day would come first. Never planned (§4.2). */
const hardPm = (sessions: readonly SportSession[], d: number): boolean =>
  sessions.some((s) => s.weekday === d && s.intensity === 'hard' && s.timeOfDay === 'pm');

export function hardDayCount(sessions: readonly SportSession[]): number {
  return new Set(sessions.filter((s) => s.intensity === 'hard').map((s) => s.weekday)).size;
}

/** The session mix for this week, before placement. */
export function kindMix(phase: Phase, days: LiftingDays, profile: Pick<Profile, 'goal' | 'split'>): Slotted[] {
  if (phase === 'general') return splitMix(profile.split ?? recommendSplit(profile.goal ?? 'all_round', days).split, days);
  const m = CAMP_MIX[phase];
  return days > 3 ? [...m[3], ...m.extra.slice(0, days - 3)] : [...m[days as 2 | 3]];
}

/** §4.2: 5+ hard days → keep the days, but all but 2 become upper / power / recovery. */
export function lightenForHardWeek(mix: Slotted[], hardDays: number): { mix: Slotted[]; lightened: boolean[] } {
  if (hardDays < 5) return { mix, lightened: mix.map(() => false) };
  // New objects (not the shared constants) so a lightened slot stays identifiable through permutation.
  const light = (s: Slotted): Slotted => (s.kind === 'full_body' || s.kind === 'lower' ? { ...UP } : s.kind === 'lower_light' || s.kind === 'strength_endurance' ? { ...P } : s);
  const out = mix.map((s, i) => (i < 2 ? s : light(s)));
  return { mix: out, lightened: out.map((s, i) => s !== mix[i]) };
}

export interface PlaceContext {
  sessions: readonly SportSession[];
  fixed: readonly FixedDay[];
  /** Weekdays where heavy legs are blocked from outside the week (e.g. heavy legs last Sunday → not Monday). */
  blockedHeavy: readonly Weekday[];
  /** Training load of the neighbouring days outside this week. Default: this week's own Monday/Sunday (recurring). */
  nextMonday?: Intensity | 'none';
  prevSunday?: Intensity | 'none';
  /** Next week's schedule (with its one-week changes), for hard mornings early next week. Default: this week's (recurring). */
  nextWeek?: readonly SportSession[];
  /** Groups the athlete's sport needs fresh (SPORT_NEEDS). */
  needs?: readonly FatigueGroup[];
  /** Groups loaded heavily on last week's last days, per weekday they still touch (spacing across the boundary). */
  blockedFromLastWeek?: Partial<Record<Weekday, FatigueGroup[]>>;
}

/** Sport sessions on day x of this week (0–6) or next week (7+). */
function sessionsOn(ctx: Pick<PlaceContext, 'sessions' | 'nextWeek'>, x: number): readonly SportSession[] {
  const list = x >= 7 ? ctx.nextWeek ?? ctx.sessions : ctx.sessions;
  return list.filter((s) => s.weekday === x % 7);
}

/**
 * Groups a lift on day d (0–6) may not load heavily (spec 2026-11-16 §3.3), all-or-nothing per sport:
 * hard on d or d+1, or hard in the MORNING of d+2 → every need; moderate / varies on d or d+1 → every need;
 * technical → nothing. Days past Sunday read next week's schedule (recurring when not given).
 */
export function blockedGroups(ctx: Pick<PlaceContext, 'sessions' | 'nextWeek'>, d: number, needs: readonly FatigueGroup[]): FatigueGroup[] {
  const near = [...sessionsOn(ctx, d), ...sessionsOn(ctx, d + 1)];
  const blocked = near.some((s) => s.intensity !== 'technical')
    || sessionsOn(ctx, d + 2).some((s) => s.intensity === 'hard' && s.timeOfDay === 'am');
  return blocked ? [...needs].sort() : [];
}

/** Main groups the sport needs for which no weekday of the recurring week is free (never grip or neck). */
export function groupsWithoutCleanDay(sessions: readonly SportSession[], needs: readonly FatigueGroup[]): FatigueGroup[] {
  const blockedEveryDay = [0, 1, 2, 3, 4, 5, 6].every((d) => blockedGroups({ sessions }, d, needs).length > 0);
  return blockedEveryDay ? MAIN_GROUPS.filter((g) => needs.includes(g)).sort() : [];
}

/** Load on day d of this week; -1 = last Sunday, 7 = next Monday. */
export function loadAt(ctx: Pick<PlaceContext, 'sessions' | 'nextMonday' | 'prevSunday'>, d: number): Intensity | 'none' {
  if (d === 7) return ctx.nextMonday ?? dayIntensity(ctx.sessions, 0);
  if (d === -1) return ctx.prevSunday ?? dayIntensity(ctx.sessions, 6);
  return dayIntensity(ctx.sessions, d);
}

/** Hard session in the morning of day d (0–6 this week, 7+ next week). */
function hardAmAt(ctx: Pick<PlaceContext, 'sessions' | 'nextWeek'>, d: number): boolean {
  const list = d >= 7 ? ctx.nextWeek ?? ctx.sessions : ctx.sessions;
  return list.some((s) => s.weekday === d % 7 && s.intensity === 'hard' && s.timeOfDay === 'am');
}

/**
 * Heavy legs on `day` (assumed 18:00, see shadow.ts) must not shadow hard training: not that day, not the next,
 * and not a hard MORNING two days later (18:00 → 07:00 is 37h, inside the 48h shadow). Hard evening two days later is 48h: clear.
 */
function heavyViolations(day: number, ctx: PlaceContext): number {
  return (loadAt(ctx, day) === 'hard' ? 1 : 0) + (loadAt(ctx, day + 1) === 'hard' ? 1 : 0) + (hardAmAt(ctx, day + 2) ? 1 : 0);
}

/** Weekdays where heavy legs would clear every hard session of a recurring week (the same check placement uses). */
export function cleanHeavyDays(sessions: readonly SportSession[]): Weekday[] {
  const ctx: PlaceContext = { sessions, fixed: [], blockedHeavy: [] };
  return ([0, 1, 2, 3, 4, 5, 6] as Weekday[]).filter((d) => heavyViolations(d, ctx) === 0);
}

const SLOT_GROUPS = new Map<string, FatigueGroup[]>();
/**
 * Groups a session kind's template loads heavily (main/secondary strength slots), for placement only — the
 * content step in week.ts reads the ACTUAL built session. Squat/lunge → legs; hinge → legs + grip; pushing →
 * press; pulling → pull + grip; a slot that avoids heavy legs adds neither legs nor grip.
 */
export function slotGroups(slot: Slotted): FatigueGroup[] {
  const key = `${slot.kind}-${slot.variant ?? ''}`;
  const hit = SLOT_GROUPS.get(key);
  if (hit) return hit;
  const out = new Set<FatigueGroup>();
  for (const s of TEMPLATES[templateFor(slot.kind, slot.variant)]) {
    if ((s.role !== 'main' && s.role !== 'secondary') || !s.types.includes('strength')) continue;
    for (const p of s.patterns) {
      if ((p === 'squat' || p === 'lunge') && s.heavy !== 'avoid') out.add('legs');
      if (p === 'hinge' && s.heavy !== 'avoid') { out.add('legs'); out.add('grip'); }
      if (p === 'push_h' || p === 'push_v') out.add('press');
      if (p === 'pull_h' || p === 'pull_v') { out.add('pull'); out.add('grip'); }
    }
  }
  const groups = [...out].sort();
  SLOT_GROUPS.set(key, groups);
  return groups;
}

// Placement runs violations() for every permutation, so groups are bitmasks here (same results, cheap counts).
const BIT: Record<FatigueGroup, number> = { legs: 1, press: 2, pull: 4, grip: 8, neck: 16 };
const LEGS = BIT.legs;
const maskOf = (gs: readonly FatigueGroup[]): number => gs.reduce((m, g) => m | BIT[g], 0);
const pop = (m: number): number => { let c = 0; for (let x = m; x; x &= x - 1) c++; return c; };
const SLOT_MASK = new Map<string, number>();
const slotMask = (slot: Slotted): number => {
  const key = `${slot.kind}-${slot.variant ?? ''}`;
  let m = SLOT_MASK.get(key);
  if (m === undefined) { m = maskOf(slotGroups(slot)); SLOT_MASK.set(key, m); }
  return m;
};

interface DayMasks { blocked: number[]; lastWeek: number[]; hardPm: boolean[] }
const MASKS = new WeakMap<PlaceContext, DayMasks>();
/** Per-day masks for days 0–6, computed once per placement context. */
function dayMasks(ctx: PlaceContext): DayMasks {
  let m = MASKS.get(ctx);
  if (!m) {
    const days = [0, 1, 2, 3, 4, 5, 6];
    m = {
      blocked: days.map((d) => maskOf(blockedGroups(ctx, d, ctx.needs ?? []))),
      lastWeek: days.map((d) => maskOf(ctx.blockedFromLastWeek?.[d as Weekday] ?? [])),
      hardPm: days.map((d) => hardPm(ctx.sessions, d)),
    };
    MASKS.set(ctx, m);
  }
  return m;
}

/**
 * Hard-rule violations for an assignment (0 = valid), per fatigue group (spec §3.3, §5a.3–4): one per heavy group on
 * a day a nearby session blocks (or last week's carry-over blocks); heavy legs on two days less than 2 apart
 * (incl. logged days); any lifting before same-day hard evening training.
 */
export function violations(days: readonly number[], mix: readonly Slotted[], ctx: PlaceContext): number {
  const m = dayMasks(ctx);
  let v = 0;
  const legDays: number[] = [];
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    if (m.hardPm[d]) v++; // never lift before marked evening hard training
    const g = slotMask(mix[i]);
    v += pop(g & m.blocked[d]) + pop(g & m.lastWeek[d]);
    if (g & LEGS) legDays.push(d);
  }
  for (const f of ctx.fixed) if (slotMask(f.slot) & LEGS) legDays.push(f.weekday);
  // Spacing steers placement for legs only (today's rule). Other groups' spacing is enforced by the content step
  // (week.ts lightens the repeat), so placement never trades a free day for a hard-session day just to avoid
  // back-to-back pressing.
  for (let i = 0; i < legDays.length; i++) {
    for (let j = i + 1; j < legDays.length; j++) if (gap(legDays[i], legDays[j]) < 2) v++;
  }
  return v;
}

/** Soft preference score (higher is better). */
export function score(days: readonly number[], mix: readonly Slotted[], ctx: PlaceContext): number {
  const load = (d: number) => loadAt(ctx, d);
  const all = [...days, ...ctx.fixed.map((f) => f.weekday)];
  let s = 0;
  days.forEach((d, i) => {
    s += PREF[load(d)];
    if (isHeavy(mix[i]) && load(d - 1) === 'hard') s -= 1; // heavy legs the day after hard sport
    if (!isHeavy(mix[i]) && load(d + 1) === 'hard') s -= 1; // anything the day before hard sport
  });
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (gap(all[i], all[j]) === 1) s -= 4;
  return s;
}

export function combos(k: number, from: readonly number[] = [0, 1, 2, 3, 4, 5, 6]): Weekday[][] {
  const out: Weekday[][] = [];
  const walk = (start: number, acc: Weekday[]) => {
    if (acc.length === k) { out.push(acc); return; }
    for (let i = start; i < from.length; i++) walk(i + 1, [...acc, from[i] as Weekday]);
  };
  walk(0, []);
  return out;
}

/**
 * Distinct orderings of a multiset, in the same order as "every permutation, first occurrence kept":
 * an item equal to one earlier in the list would only repeat orderings already produced, so it is skipped.
 */
export function permutations<T>(items: readonly T[]): T[][] {
  const keys = items.map((x) => JSON.stringify(x));
  const walk = (idx: readonly number[]): number[][] => {
    if (idx.length <= 1) return [[...idx]];
    const out: number[][] = [];
    idx.forEach((i, pos) => {
      if (idx.slice(0, pos).some((j) => keys[j] === keys[i])) return;
      for (const rest of walk([...idx.slice(0, pos), ...idx.slice(pos + 1)])) out.push([i, ...rest]);
    });
    return out;
  };
  return walk(items.map((_, i) => i)).map((p) => p.map((i) => items[i]));
}

/** Remove from the mix whatever was already done this week (by kind, then any). */
export function remainingMix(mix: readonly Slotted[], fixed: readonly FixedDay[]): Slotted[] {
  const left = [...mix];
  for (const f of fixed) {
    const i = left.findIndex((s) => s.kind === f.slot.kind);
    left.splice(i >= 0 ? i : left.length - 1, 1);
  }
  return left;
}

/** Brute-force the best placement over the open days. Ties: earlier weekdays, then mix order. */
export function placeSessions(
  sessions: readonly SportSession[], profile: Profile, phase: Phase,
  opts: {
    fixed?: readonly FixedDay[]; openDays?: readonly number[];
    /** Groups that may not be heavy on a weekday because of last week (e.g. heavy last Sunday → not Monday). */
    blockedFromLastWeek?: Partial<Record<Weekday, FatigueGroup[]>>;
    nextMonday?: Intensity | 'none'; prevSunday?: Intensity | 'none'; nextWeek?: readonly SportSession[];
  } = {},
): Placement[] {
  const ctx: PlaceContext = {
    sessions, fixed: opts.fixed ?? [], blockedHeavy: [], needs: SPORT_NEEDS[profile.sport],
    blockedFromLastWeek: opts.blockedFromLastWeek ?? {},
    ...(opts.nextMonday ? { nextMonday: opts.nextMonday } : {}), ...(opts.prevSunday ? { prevSunday: opts.prevSunday } : {}),
    ...(opts.nextWeek ? { nextWeek: opts.nextWeek } : {}),
  };
  const full = lightenForHardWeek(kindMix(phase, profile.liftingDaysPerWeek, profile), hardDayCount(sessions));
  const open = (opts.openDays ?? [0, 1, 2, 3, 4, 5, 6]).filter((d) => !ctx.fixed.some((f) => f.weekday === d));
  const mix = remainingMix(full.mix, ctx.fixed).slice(0, open.length);
  if (mix.length === 0) return [];
  let best: { days: Weekday[]; mix: Slotted[]; key: number } | undefined;
  const perms = permutations(mix); // independent of the days — compute once
  for (const days of combos(mix.length, open)) {
    for (const perm of perms) {
      const key = score(days, perm, ctx) - 100 * violations(days, perm, ctx);
      if (!best || key > best.key) best = { days, mix: perm, key };
    }
  }
  const chosen = best as { days: Weekday[]; mix: Slotted[] };
  const lightKinds = full.mix.filter((_, i) => full.lightened[i]);
  return chosen.days.map((d, i) => finalize(d, chosen.mix[i], ctx, profile, lightKinds.includes(chosen.mix[i])));
}

/**
 * Kinds are never downgraded (spec §5a.4): a kind that still lands where some of its groups are blocked keeps
 * its name; week.ts lightens exactly the blocked groups in the built session and says why.
 */
function finalize(d: Weekday, slot: Slotted, ctx: PlaceContext, profile: Profile, lightened: boolean): Placement {
  const load = dayIntensity(ctx.sessions, d);
  const notes: Reason[] = load === 'none' ? [] : [reason(load === 'hard' ? 'same_day_hard' : load === 'varies' ? 'same_day_varies' : 'same_day')];
  if (lightened) notes.push(reason('many_hard_days', { count: hardDayCount(ctx.sessions) }));
  return { ...slot, weekday: d, why: explain(d, slot, ctx.sessions, profile), notes, conflict: false, lightened };
}

/** Days until the next hard sport session after `d` (1–7), or undefined. */
export function daysToNextHard(d: number, sessions: readonly SportSession[]): number | undefined {
  for (let k = 1; k <= 7; k++) if (dayIntensity(sessions, (d + k) % 7) === 'hard') return k;
  return undefined;
}

/** Hours from a lift on `d` (assumed UNKNOWN_HOUR) to the earliest hard session `k` days later. */
function hoursToHard(d: number, k: number, sessions: readonly SportSession[]): number {
  const hard = sessions.filter((s) => s.weekday === (d + k) % 7 && s.intensity === 'hard').map((s) => SESSION_HOUR[s.timeOfDay]);
  return k * 24 + Math.min(...hard) - UNKNOWN_HOUR;
}

const UPPER_LABEL: Record<string, string> = { push: 'Push day', pull: 'Pull day', none: 'Upper day' };

export function explain(d: Weekday, slot: Slotted, sessions: readonly SportSession[], profile: Profile): Reason {
  const day = WEEKDAY_NAMES[d];
  const hard = HARD_WORD[profile.sport];
  const k = daysToNextHard(d, sessions);
  const load = dayIntensity(sessions, d);
  if (isHeavy(slot)) {
    const what = slot.kind === 'lower' ? 'Leg day' : 'Heavy legs';
    if (k !== undefined) return reason('heavy_before_hard', { what, day, hours: hoursToHard(d, k, sessions), next: WEEKDAY_NAMES[(d + k) % 7], hard });
    return reason(load === 'none' ? 'heavy_rest_day' : 'heavy_training_day', { what, day });
  }
  if (k === 1 && slot.kind !== 'recovery') return reason('light_before_hard', { hard });
  if (slot.kind === 'upper') return reason('upper_day', { label: UPPER_LABEL[slot.variant ?? 'none'], day, for: k === undefined ? 'training' : hard });
  if (slot.kind === 'full_body') return reason('full_body_c_day', { day });
  if (slot.kind === 'lower_light') return reason('lower_light_day', { day });
  if (slot.kind === 'power') return reason(load === 'none' ? 'power_rest_day' : load === 'varies' ? 'power_training_day' : 'power_skill_day', { day });
  if (slot.kind === 'strength_endurance') return reason('se_day', { day });
  return reason('recovery_day', { day });
}

/** Reason for a day with no lifting. */
export function restDayReason(d: Weekday, sessions: readonly SportSession[], profile: Pick<Profile, 'sport'>): Reason {
  const hard = HARD_WORD[profile.sport];
  const load = dayIntensity(sessions, d);
  if (load === 'hard') return reason('rest_hard_today', { hard });
  if (daysToNextHard(d, sessions) === 1) return reason('rest_hard_tomorrow', { hard });
  if (load === 'varies') return reason('rest_varies_today');
  if (load !== 'none') return reason('rest_skill_today');
  return reason('rest_plain');
}
