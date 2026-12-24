// Today as the hub (D17): one place that reads the schedule, the check-ins and the training log together.
// Pure → tested. "Do" lives on Today; Week plans; Log records.
import { addDays, applyOverrides, dayIntensity, startOfWeek, weekdayOf, type Intensity, type SessionKind, type Split, type SportSession, type Variant } from '../engine';
import { SESSION_WORD } from '../engine/copy';
import type { CardioEntry } from '../db/repos';
import { INTENSITY_FROM_SCHEDULE, sportCardio, type CardioIntensity, type CardioType } from '../nutrition/goals';
import type { PlanData } from './planCore';

type HubData = PlanData & { cardio: readonly CardioEntry[] };

// ---------- check-in prefill, with the reason shown under each answer ----------
export interface Prefill { value: boolean; because: string | null }

export function trainingContext(data: HubData, date: string): { recent: Prefill; soon: Prefill } {
  const sport = data.profile?.sport ?? 'other';
  // "hard {session}": HARD_WORD already says "hard" for some sports ("hard rolling"), so it can't follow "hard".
  const hard = SESSION_WORD[sport];
  const scheduledHard = (d: string) => dayIntensity(applyOverrides(data.sport, data.overrides, startOfWeek(d)), weekdayOf(d)) === 'hard';
  const yesterday = addDays(date, -1);
  const loggedHard = data.cardio.some((c) => c.date === yesterday && c.intensity === 'vigorous');
  const loggedEasy = data.cardio.some((c) => c.date === yesterday && c.sportSessionId && c.intensity !== 'vigorous');
  const saidSoon = data.checkIns.some((c) => c.date === yesterday && c.hardSoon === true);
  // What actually happened beats the plan: an easier logged session yesterday clears the scheduled "hard".
  const recent: Prefill = loggedHard ? { value: true, because: `You logged hard ${hard} yesterday.` }
    : loggedEasy ? { value: false, because: 'You logged yesterday’s training as easier than hard.' }
    : scheduledHard(yesterday) ? { value: true, because: `From your schedule: hard ${hard} yesterday.` }
    : saidSoon ? { value: true, because: 'Yesterday’s check-in said hard training was coming.' }
    : { value: false, because: null };
  const soon: Prefill = scheduledHard(date) ? { value: true, because: `From your schedule: hard ${hard} today.` }
    : scheduledHard(addDays(date, 1)) ? { value: true, because: `From your schedule: hard ${hard} tomorrow.` }
    : { value: false, because: null };
  return { recent, soon };
}

// ---------- today's scheduled training ----------
export type TrainingStatus = { kind: 'pending' } | { kind: 'logged'; entry: CardioEntry } | { kind: 'skipped'; overrideId: string };
export interface TodayTraining { session: SportSession; status: TrainingStatus }

/** Every session scheduled that day (this week's changes applied), including ones marked skipped. */
export function trainingOn(data: HubData, date: string): TodayTraining[] {
  const ws = startOfWeek(date);
  const wd = weekdayOf(date);
  const drops = data.overrides.filter((o) => o.weekStart === ws && o.op === 'drop');
  const withoutDrops = applyOverrides(data.sport, data.overrides.filter((o) => !(o.weekStart === ws && o.op === 'drop')), ws);
  return withoutDrops
    .filter((s) => s.weekday === wd)
    .sort((a, b) => (a.timeOfDay === b.timeOfDay ? 0 : a.timeOfDay === 'am' ? -1 : 1))
    .map((s) => {
      const drop = drops.find((o) => o.sportSessionId === s.id);
      if (drop) return { session: s, status: { kind: 'skipped', overrideId: drop.id } };
      const entry = data.cardio.find((c) => c.date === date && c.sportSessionId === s.id);
      return { session: s, status: entry ? { kind: 'logged', entry } : { kind: 'pending' } };
    });
}

const EASIER: Record<CardioIntensity, CardioIntensity> = { vigorous: 'moderate', moderate: 'light', light: 'light' };

/** "Done" / "Easier": the one training record (it feeds the Log, Fuel burn and tomorrow's check-in). */
export function trainingEntry(args: {
  id: string; date: string; session: SportSession; sport: string | undefined; result: 'done' | 'easier';
  /** Required when the schedule says "Varies". */
  intensity?: Intensity; minutes: number; kcal: number; loggedAt: string;
}): CardioEntry {
  const fromSchedule = INTENSITY_FROM_SCHEDULE[args.intensity ?? args.session.intensity];
  const type: CardioType = sportCardio(args.sport) ?? 'other';
  return {
    id: args.id, date: args.date, type, ...(type === 'other' ? { customName: 'Training' } : {}), durationMin: args.minutes,
    intensity: args.result === 'easier' ? EASIER[fromSchedule] : fromSchedule, kcal: args.kcal, manual: false,
    loggedAt: args.loggedAt, sportSessionId: args.session.id, burn: true,
  };
}

/** Minutes for a one-tap log: what this session took last time, else an hour. */
export function usualMinutes(cardio: readonly CardioEntry[], sportSessionId: string): number {
  const last = [...cardio].filter((c) => c.sportSessionId === sportSessionId).sort((a, b) => (a.loggedAt < b.loggedAt ? 1 : -1))[0];
  return last ? Math.round(last.durationMin) : 60;
}

// ---------- today's lift: swap + short on time ----------
export interface SwapOption { kind: SessionKind; variant?: Variant; label: string }

/** What a swap can turn today into, per split — the same menu the athlete's plan is built from. */
export const SPLIT_SWAPS: Record<Split, SwapOption[]> = {
  full_body: [{ kind: 'full_body', label: 'Full body' }, { kind: 'power', label: 'Power' }, { kind: 'recovery', label: 'Recovery' }],
  upper_lower: [
    { kind: 'upper', label: 'Upper' }, { kind: 'lower', label: 'Lower' }, { kind: 'lower_light', label: 'Light legs' },
    { kind: 'power', label: 'Power' }, { kind: 'recovery', label: 'Recovery' },
  ],
  ppl: [
    { kind: 'upper', variant: 'push', label: 'Push' }, { kind: 'upper', variant: 'pull', label: 'Pull' },
    { kind: 'lower', label: 'Legs' }, { kind: 'recovery', label: 'Recovery' },
  ],
};
const HEAVY: SessionKind[] = ['lower', 'full_body'];

/**
 * Sessions the athlete can switch today to, tailored to their split (full body / upper-lower / push-pull-legs),
 * minus today's own session. Heavy legs only when there's no hard training today or tomorrow (planner rule);
 * anything else heavy is kept light by the planner's fatigue-group step.
 */
export function swapOptions(
  data: Pick<PlanData, 'sport' | 'overrides'>, date: string, current: { kind: SessionKind; variant?: Variant }, split: Split,
): SwapOption[] {
  const hard = (d: string) => dayIntensity(applyOverrides(data.sport, data.overrides, startOfWeek(d)), weekdayOf(d)) === 'hard';
  const hardNear = hard(date) || hard(addDays(date, 1));
  const same = (o: SwapOption) => o.kind === current.kind && (split !== 'ppl' || o.kind !== 'upper' || o.variant === current.variant);
  return SPLIT_SWAPS[split].filter((o) => !same(o) && !(hardNear && HEAVY.includes(o.kind)));
}

/** Time options for today: any other length, shorter (trims) or longer (adds sets). */
export const DAY_LENGTHS = [20, 30, 45, 60, 75, 90] as const;
export const lengthOptions = (planned: number): number[] => DAY_LENGTHS.filter((m) => m !== planned);
