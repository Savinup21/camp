// Guidance under the lifting-days picker (onboarding + Settings). §3.1: when the requested days meet a heavy
// training week, say what the engine will actually do and why — computed from the engine, not guessed.
import { SESSION_WORD } from '../engine/copy';
import { hardDayCount, kindMix, lightenForHardWeek } from '../engine/schedule';
import type { Goal, LiftingDays, Sport, SportSession } from '../engine/types';
import type { SplitChoice } from './labels';

export const DAY_OPTIONS = ([2, 3, 4, 5, 6] as const).map((v) => ({ value: v, label: String(v) }));

export interface DaysContext { sport: Sport; sessions: readonly SportSession[]; goal: Goal }

export function daysHint(days: LiftingDays, split: SplitChoice, ctx: DaysContext): { text: string; warn: boolean } {
  const ppl = split === 'ppl' && days !== 3 && days !== 6 ? ' Push/pull/legs works best at 3 or 6 days.' : '';
  const hard = hardDayCount(ctx.sessions);
  // Engine rule (lightenForHardWeek): with 5+ hard days, every slot after the first two is upper body / power only.
  const mix = kindMix('general', days, { goal: ctx.goal, ...(split === 'recommended' ? {} : { split }) });
  const light = lightenForHardWeek(mix, hard).mix.slice(2).length * (hard >= 5 ? 1 : 0);
  if (light > 0) {
    return {
      text: `You do hard ${SESSION_WORD[ctx.sport]} ${hard} days a week, so ${light} of your ${days} lifting days will be light.${ppl}`,
      warn: true,
    };
  }
  if (days <= 3) {
    return { text: `${days === 2 ? `Two is plenty alongside your ${SESSION_WORD[ctx.sport]}.` : 'Three works if you recover well.'}${ppl}`, warn: false };
  }
  const trainingDays = new Set(ctx.sessions.map((s) => s.weekday)).size;
  const load = trainingDays > 0 ? ` on top of ${trainingDays} training day${trainingDays === 1 ? '' : 's'}` : '';
  return { text: `${days} lifting days${load} is a lot. Heavy legs stay at 2 a week; the rest are kept lighter.${ppl}`, warn: true };
}
