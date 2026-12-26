// generatePlan: per week — overrides → placement (around history) → sessions → progression → deload → safety.
// Logged history is immutable: only dates ≥ fromDate with no started session are (re)generated.
import { campStatus, type CampOptions, type CampStatus } from './camp';
import { annotate } from './annotate';
import { PHASE_PURPOSE, SESSION_WORD } from './copy';
import { planVocab, type Vocab } from '../sports/tokens';
import { getSport } from '../sports';
import { seasonStatus } from './season';
import { addDays, startOfWeek, WEEKDAY_NAMES, weekdayOf, weekIndexFor } from './dates';
import { GROUP_NOUN, groupPhrase, heavyGroups, lightenGroups, MAIN_GROUPS, SPORT_NEEDS } from './groups';
import { applyDeload, deloadFor } from './deload';
import { noteSkippedFavourites, placeFavourites } from './favourites';
import { applyProgression } from './progression';
import { reason } from './reasons';
import { applyWeeklySafety, hasHeavyLegs, type SafetyContext } from './safety';
import { blockedGroups, dayIntensity, placeSessions, recommendSplit, type FixedDay, type Placement, type Slotted } from './schedule';
import { matchOwn, matchSaved, savedSession } from './saved';
import { matchAssigned, unassigned } from './splitDays';
import { buildSession, type BuildArgs } from './sessions';
import { getExercise } from './select';
import type { TemplateKey } from './templates';
import type {
  AdjustmentReason, Camp, CheckIn, Season, DayChoice, FatigueGroup, LoggedSet, PastSession, Phase, PlannedSession, Profile, Reason, SavedWorkout, SessionKind, SportSession, WeekOverride, Pattern, Variant, Weekday,
} from './types';

export interface PlanInput {
  profile: Profile;
  recurringSchedule: readonly SportSession[];
  weekOverrides: readonly WeekOverride[];
  camp?: Camp;
  /** Season sports (config periodization 'season') plan from this instead of the camp (Part 4). */
  season?: Season;
  logs: readonly LoggedSet[];
  sessions: readonly PastSession[];
  checkIns: readonly CheckIn[];
  /** Per-day choices (shorter / different session). The rest of the week re-plans around a chosen kind. */
  dayChoices?: readonly DayChoice[];
  /** First date to plan (usually today). */
  fromDate: string;
  horizonDays: number;
  /** Plan start (onboarding). Nothing planned before it. Drives technique weeks and rotation. */
  planStartDate?: string;
  /** My workouts: `planUse` ones may replace a matching regular session (Pro; gated by the caller). */
  savedWorkouts?: readonly SavedWorkout[];
  /** Pro features (§6.1). Default on. */
  features?: { deloads?: boolean; progression?: boolean };
}

interface DayPlan { kind: SessionKind; template?: TemplateKey; why: Reason; notes: Reason[]; adjustedBy: AdjustmentReason[] }

export function campOptions(profile: Profile): CampOptions {
  return { experience: profile.experience, ageBand: profile.ageBand };
}

/** Camp / recovery overrides on top of the weekly placement. */
export function dayPlan(p: Placement, status: CampStatus, v: Vocab): DayPlan {
  const adjustedBy: AdjustmentReason[] = [...(p.conflict ? ['schedule_conflict' as const] : []), ...(p.lightened ? ['many_hard_days' as const] : [])];
  const ev = { event: v.event };
  if (status.phase === 'recovery') return { kind: 'recovery', why: reason('post_event', ev), notes: [], adjustedBy: [...adjustedBy, 'post_event'] };
  if (status.phase === 'fight_week') {
    const rest = status.daysOut <= 1;
    return {
      kind: 'recovery', template: rest ? 'mobility_short' : 'primer',
      why: reason(rest ? 'fight_week_rest' : 'fight_week_primer', ev), notes: [], adjustedBy: [...adjustedBy, 'camp_phase'],
    };
  }
  const notes = status.inCamp ? [...p.notes, reason('phase_purpose', { text: PHASE_PURPOSE[status.phase], event: v.event, block: v.block })] : p.notes;
  return { kind: p.kind, why: p.why, notes, adjustedBy };
}

/**
 * The phase source for a day: season sports read the season (seasonPhase), every other sport reads the camp
 * (campPhase). The engine still takes the sport config as input, through profile.sport.
 */
export function phaseStatus(input: Pick<PlanInput, 'camp' | 'season' | 'profile'>, date: string): CampStatus {
  return getSport(input.profile.sport).periodization === 'season'
    ? seasonStatus(input.profile.sport, input.season, date)
    : campStatus(input.camp, date, campOptions(input.profile));
}

export function safetyContext(input: Pick<PlanInput, 'camp' | 'season' | 'profile'>, date: string, weekIndex: number): SafetyContext {
  const status = phaseStatus(input, date);
  if (!Number.isFinite(status.daysOut)) return { profile: input.profile, weekIndex };
  return { profile: input.profile, weekIndex, daysToEvent: status.daysOut, event: planVocab(input.profile.sport, input.camp).event };
}

/** The sport schedule for one week: recurring + that week's one-week changes, in order. */
export function applyOverrides(recurring: readonly SportSession[], overrides: readonly WeekOverride[], weekStart: string): SportSession[] {
  let out = [...recurring];
  for (const o of overrides.filter((x) => x.weekStart === weekStart)) {
    if (o.op === 'replace_week') out = [...(o.sessions ?? [])];
    else if (o.op === 'drop') out = out.filter((s) => s.id !== o.sportSessionId);
    else if (o.op === 'move') {
      out = out.map((s) => (s.id === o.sportSessionId
        ? { ...s, weekday: o.weekday ?? s.weekday, intensity: o.intensity ?? s.intensity, timeOfDay: o.timeOfDay ?? s.timeOfDay } : s));
    } else out = [...out, { id: o.id, weekday: o.weekday ?? 0, intensity: o.intensity ?? 'varies', timeOfDay: o.timeOfDay ?? 'pm' }];
  }
  return out;
}

/** Sessions already started this week: they occupy their day and count for spacing + the weekly mix. */
export function fixedDays(sessions: readonly PastSession[], weekStart: string): FixedDay[] {
  return sessions
    .filter((s) => startOfWeek(s.date) === weekStart)
    .map((s) => ({ weekday: weekdayOf(s.date), slot: { kind: s.plan.kind, ...(s.plan.variant ? { variant: s.plan.variant } : {}) } }));
}

const CHOICE_WORD: Record<SessionKind, string> = {
  full_body: 'full body', upper: 'upper body', lower: 'legs', lower_light: 'light legs', power: 'power',
  strength_endurance: 'conditioning', recovery: 'recovery',
};

/**
 * The content step (spec §3.4 step 4, §5a.4): in date order, lighten every group a built session loads heavily
 * where a nearby session needs it fresh, or where the same group was heavy the day before / after (logged days and
 * last Sunday included). Reads the ACTUAL session, so no heavy group ever lands on a blocked day. Kinds are kept.
 */
function protectGroups(
  built: readonly PlannedSession[], input: PlanInput, weekStart: string,
  ctx: { sessions: readonly SportSession[]; nextWeek: readonly SportSession[] }, lastSunday: readonly FatigueGroup[],
): PlannedSession[] {
  const needs = SPORT_NEEDS[input.profile.sport];
  const word = SESSION_WORD[input.profile.sport];
  const heavyAt = new Map<FatigueGroup, number[]>();
  const accept = (g: FatigueGroup, d: number) => heavyAt.set(g, [...(heavyAt.get(g) ?? []), d]);
  lastSunday.forEach((g) => accept(g, -1));
  input.sessions.filter((s) => startOfWeek(s.date) === weekStart).forEach((s) => heavyGroups(s.plan).forEach((g) => accept(g, weekdayOf(s.date))));
  return [...built].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((s) => {
    const d = weekdayOf(s.date);
    const hg = heavyGroups(s);
    // In-season: no heavy legs the day before or the day of a game or hard practice, whatever the sport's emphasis.
    const dayNeeds = s.phase === 'in_season' && !needs.includes('legs') ? [...needs, 'legs' as const] : needs;
    const blocked = blockedGroups(ctx, d, dayNeeds);
    const bySport = hg.filter((g) => blocked.includes(g));
    // Spacing is for the main movements only: grip rides on pulls and hinges, so spacing it would quietly strip
    // heavy pulling the day after a deadlift day.
    const bySpacing = hg.filter((g) => MAIN_GROUPS.includes(g) && !bySport.includes(g) && (heavyAt.get(g) ?? []).some((a) => Math.abs(a - d) < 2));
    let out = lightenGroups(s, [...bySport, ...bySpacing], input.profile);
    if (bySport.length > 0) {
      const next = nextBlockingDay(ctx, d);
      out = annotate(out, 'schedule_conflict', reason('groups_light_today', { what: groupPhrase(bySport), next: WEEKDAY_NAMES[next % 7], session: word }));
    }
    if (bySpacing.length > 0) out = annotate(out, null, reason('groups_light_spacing', { what: groupPhrase(bySpacing) }));
    heavyGroups(out).forEach((g) => accept(g, d));
    return out;
  });
}

/** The day (d, d+1 or d+2; may be 7+) of the session that blocks a lift on d — for the reason line. */
function nextBlockingDay(ctx: { sessions: readonly SportSession[]; nextWeek: readonly SportSession[] }, d: number): number {
  const on = (x: number) => (x >= 7 ? ctx.nextWeek : ctx.sessions).filter((s) => s.weekday === x % 7);
  if (on(d).some((s) => s.intensity !== 'technical')) return d;
  if (on(d + 1).some((s) => s.intensity !== 'technical')) return d + 1;
  return d + 2;
}

/** Safety adjustments that mean the week's shape was set by a guardrail — no coverage claim then. */
const SAFETY_SHAPED: readonly AdjustmentReason[] = ['safety_age', 'safety_new_lifter', 'safety_event_proximity', 'safety_recovery'];
const COVERED_PHASES: readonly Phase[] = ['general', 'base', 'max_strength', 'power', 'off_season', 'pre_season'];

/**
 * Spec §3.5: main groups (legs / press / pull) the week's sessions loaded heavily as BUILT (before protection — so
 * equipment, age and the hard-week mix are already accounted for) but no session does after it —
 * except when safety shaped the week, or the camp phase doesn't build strength (taper, fight week, recovery).
 * `week` = the week's sessions after safety, logged ones included.
 */
export function missingMainGroups(week: readonly PlannedSession[], couldBe: readonly FatigueGroup[], phase: Phase): FatigueGroup[] {
  if (!COVERED_PHASES.includes(phase)) return [];
  if (week.some((s) => (s.adjustedBy ?? []).some((a) => SAFETY_SHAPED.includes(a)))) return [];
  const loadable = new Set(couldBe);
  const done = new Set(week.flatMap(heavyGroups));
  return MAIN_GROUPS.filter((g) => loadable.has(g) && !done.has(g));
}

function buildWeek(input: PlanInput, weekStart: string, lastSunday: FatigueGroup[]): PlannedSession[] {
  const { profile } = input;
  const words = planVocab(profile.sport, getSport(profile.sport).periodization === 'season' ? null : input.camp);
  const start = input.planStartDate ?? input.fromDate;
  const weekIndex = weekIndexFor(start, weekStart);
  const fixed = fixedDays(input.sessions, weekStart);
  const openDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => { const date = addDays(weekStart, d); return date >= input.fromDate && date >= start; });
  const schedule = applyOverrides(input.recurringSchedule, input.weekOverrides, weekStart);
  // Real neighbours across the week boundary (Sunday → next Monday), including their one-week changes.
  const nextWeek = applyOverrides(input.recurringSchedule, input.weekOverrides, addDays(weekStart, 7));
  const nextMonday = dayIntensity(nextWeek, 0);
  const prevSunday = dayIntensity(applyOverrides(input.recurringSchedule, input.weekOverrides, addDays(weekStart, -7)), 6);
  const phase = phaseStatus(input, weekStart).phase;
  const seen: Partial<Record<string, number>> = {};
  // The athlete's per-day calls (D17): a chosen kind is a fixed slot, so the rest of the mix is placed around it.
  const choices = (input.dayChoices ?? []).filter((c) => startOfWeek(c.date) === weekStart && openDays.includes(weekdayOf(c.date)));
  const chosen = choices.filter((c) => c.kind && !fixed.some((f) => f.weekday === weekdayOf(c.date)));
  // The weekly layout: below logged sessions and today's own call, above Camp's pick. Rest days leave the open days.
  const taken = (d: number) => fixed.some((f) => f.weekday === d) || chosen.some((c) => weekdayOf(c.date) === d);
  const layout = profile.layout ?? {};
  const pinned = openDays.flatMap((d): { weekday: Weekday; slot: Slotted }[] => {
    const l = layout[d as Weekday];
    return l && l !== 'rest' && !taken(d) ? [{ weekday: d as Weekday, slot: { kind: l.kind, ...(l.variant ? { variant: l.variant } : {}) } }] : [];
  });
  const free = openDays.filter((d) => layout[d as Weekday] !== 'rest' || taken(d));
  const placed = placeSessions(schedule, profile, phase, {
    fixed: [
      ...fixed, ...chosen.map((c) => ({ weekday: weekdayOf(c.date), slot: { kind: c.kind!, ...(c.variant ? { variant: c.variant } : {}) } })), ...pinned,
    ],
    openDays: free, blockedFromLastWeek: lastSunday.length > 0 ? { 0: lastSunday } : {}, nextMonday, prevSunday, nextWeek,
  });
  const wordFor = (kind: SessionKind, variant?: Variant) => (variant === 'push' ? 'push' : variant === 'pull' ? 'pull' : CHOICE_WORD[kind]);
  const extra: Placement[] = [
    ...chosen.map((c) => ({
      weekday: weekdayOf(c.date), kind: c.kind!, ...(c.variant ? { variant: c.variant } : {}),
      why: reason('chosen_today', { what: wordFor(c.kind!, c.variant) }), notes: [], conflict: false, lightened: false,
    })),
    ...pinned.map((p) => ({
      weekday: p.weekday, ...p.slot,
      why: reason('layout_day', { what: wordFor(p.slot.kind, p.slot.variant), day: WEEKDAY_NAMES[p.weekday] }), notes: [], conflict: false, lightened: false,
    })),
  ];
  const all = extra.length ? [...placed, ...extra].sort((x, y) => x.weekday - y.weekday) : placed;
  const minutesOn = (date: string) => choices.find((c) => c.date === date && c.minutes)?.minutes;
  // Week-level pattern coverage: sessions already done this week count, then each built session adds its own.
  const weekPatterns: Partial<Record<Pattern, number>> = {};
  const countIn = (s: PlannedSession) => s.exercises.forEach((e) => {
    const ex = getExercise(e.exerciseId);
    if (ex.type === 'strength') weekPatterns[ex.pattern] = (weekPatterns[ex.pattern] ?? 0) + 1;
  });
  input.sessions.filter((s) => startOfWeek(s.date) === weekStart).forEach((s) => countIn(s.plan));
  const split = profile.split ?? recommendSplit(profile.goal ?? 'all_round', profile.liftingDaysPerWeek).split;
  const built = all.map((p, index) => {
    const date = addDays(weekStart, p.weekday);
    const mins = minutesOn(date);
    const dayProfile = mins !== undefined && mins !== profile.sessionMinutes ? { ...profile, sessionMinutes: Math.min(90, Math.max(20, mins)) } : profile;
    const status = phaseStatus(input, date);
    const plan = dayPlan(p, status, words);
    // A deload week is the same in Hard as in Normal: decide it first, and build it without Hard.
    const dl = input.features?.deloads === false ? null : deloadFor({ kind: plan.kind, date }, status.phase, weekIndex, input.checkIns);
    const buildProfile = dl && dayProfile.intensity === 'hard' ? { ...dayProfile, intensity: 'normal' as const } : dayProfile;
    const key = `${plan.kind}-${p.variant ?? ''}`;
    const occurrence = seen[key] ?? 0;
    seen[key] = occurrence + 1;
    const args: BuildArgs = {
      date, kind: plan.kind, phase: status.phase, profile: buildProfile, template: plan.template,
      ...(plan.kind === p.kind && p.variant ? { variant: p.variant } : {}),
      // accessories vary across the week and week to week; the main lift holds for a 4-week block
      rotation: weekIndex * 3 + index * 2, mainRotation: Math.floor(weekIndex / 4) + occurrence,
      why: plan.why, notes: plan.notes, adjustedBy: plan.adjustedBy, weekPatterns: { ...weekPatterns },
    };
    // A saved workout of the same kind replaces a regular session (never a fixed template: primer / mobility).
    // It runs as built, so a day the athlete made shorter or longer gets Camp's session, fitted to that time.
    const variant = plan.kind === p.kind ? p.variant : undefined;
    // A workout assigned to this split day wins (Workouts tab); unassigned ones fill by kind as before.
    const slotNow = { kind: plan.kind, ...(variant ? { variant } : {}) };
    const saved = input.savedWorkouts ?? [];
    const mine = plan.template === undefined && dayProfile === profile
      ? matchAssigned(slotNow, status.phase, split, saved, weekIndex, occurrence)
        ?? (profile.planStyle === 'own' ? matchOwn : matchSaved)(slotNow, status.phase, unassigned(saved), weekIndex, occurrence)
      : undefined;
    let s = mine
      ? savedSession(mine, { date, kind: plan.kind, ...(variant ? { variant } : {}), phase: status.phase, profile: buildProfile })
      : buildSession(args);
    // Week balance counts the day at its USUAL length, so a shorter/longer day choice changes only that day (D17).
    countIn(mine || dayProfile === profile ? s : buildSession({ ...args, profile: dl ? { ...profile, intensity: buildProfile.intensity } : profile }));
    if (input.features?.progression !== false) s = applyProgression(s, input.logs, dl ? buildProfile : profile);
    return dl ? applyDeload(s, dl) : s;
  });
  const alreadyHeavy = input.sessions.filter((s) => startOfWeek(s.date) === weekStart && hasHeavyLegs(s.plan)).length;
  // §3.5: say plainly when a main movement got no heavy slot this week; never drop it silently.
  const logged = input.sessions.filter((s) => startOfWeek(s.date) === weekStart).map((s) => s.plan);
  // Every week favourites go in before the fatigue and safety passes, so those still see (and may drop) them.
  const withFavourites = placeFavourites(built, profile, logged);
  const protectedWeek = protectGroups(withFavourites, input, weekStart, { sessions: schedule, nextWeek }, lastSunday);
  const favourites = profile.favourites ?? [];
  const safe = applyWeeklySafety(protectedWeek, (s) => safetyContext(input, s.date, weekIndex), alreadyHeavy)
    .map((s) => { const before = withFavourites.find((b) => b.id === s.id); return before ? noteSkippedFavourites(before, s, favourites) : s; });
  const couldBe = [...new Set([...built, ...logged].flatMap(heavyGroups))];
  const missing = safe.length === 0 ? [] : missingMainGroups([...logged, ...safe], couldBe, phase);
  if (missing.length === 0) return safe;
  const [first, ...rest] = safe;
  const noted = missing.reduce((s, g) => annotate(s, null, reason('no_clean_slot_group', { what: GROUP_NOUN[g] })), first);
  return [noted, ...rest];
}

/** §4.1: plan from `fromDate` for `horizonDays`. Returns only future, unstarted sessions. */
export function generatePlan(input: PlanInput): PlannedSession[] {
  const last = addDays(input.fromDate, input.horizonDays);
  const out: PlannedSession[] = [];
  const groupsOn = (date: string, plans: readonly PlannedSession[]): FatigueGroup[] =>
    [...new Set(plans.filter((s) => s.date === date).flatMap(heavyGroups))].sort();
  let lastSunday = groupsOn(addDays(startOfWeek(input.fromDate), -1), input.sessions.map((s) => s.plan));
  for (let ws = startOfWeek(input.fromDate); ws <= last; ws = addDays(ws, 7)) {
    const week = buildWeek(input, ws, lastSunday);
    out.push(...week.filter((s) => s.date >= input.fromDate && s.date <= last));
    lastSunday = groupsOn(addDays(ws, 6), [...week, ...input.sessions.map((s) => s.plan)]);
  }
  return out;
}

// ---------- MVP API (kept for the app until it moves to generatePlan) ----------

export interface WeekInput {
  profile: Profile;
  sportSessions: readonly SportSession[];
  camp?: Camp;
  season?: Season;
  logs: readonly LoggedSet[];
  /** Monday of the week. */
  weekStart: string;
  planStartDate?: string;
  checkIns?: readonly CheckIn[];
  sessions?: readonly PastSession[];
  features?: PlanInput['features'];
}

/** One week, Monday–Sunday. */
export function generateWeek(input: WeekInput): PlannedSession[] {
  return generatePlan({
    profile: input.profile, recurringSchedule: input.sportSessions, weekOverrides: [], logs: input.logs,
    sessions: input.sessions ?? [], checkIns: input.checkIns ?? [], fromDate: input.weekStart, horizonDays: 6,
    ...(input.camp ? { camp: input.camp } : {}),
    ...(input.season ? { season: input.season } : {}),
    planStartDate: input.planStartDate ?? input.weekStart,
    ...(input.features ? { features: input.features } : {}),
  });
}
