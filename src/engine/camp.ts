// Fight-camp phase logic (§4.6).
import { addDays, daysBetween } from './dates';
import type { AgeBand, Camp, Experience, Phase } from './types';

export interface CampOptions {
  experience?: Experience;
  ageBand?: AgeBand;
}

export interface CampStatus {
  /** Days from `date` to the event (negative after it). */
  daysOut: number;
  weeksOut: number;
  phase: Phase;
  /** In the 7-day recovery week (after the event, or after ending camp early). */
  postEventRecovery: boolean;
  /** Inside the 12-week camp window, event not yet passed, camp not ended. */
  inCamp: boolean;
}

export const CAMP_WEEKS = 12;
export const RECOVERY_DAYS = 7;

/** New lifters and under-16s never run a max-strength block. */
export function skipsMaxStrength(opts: CampOptions = {}): boolean {
  return opts.experience === 'new' || opts.ageBand === '13_15';
}

/**
 * Phase by days out (before the event). Starting a camp late compresses from the front
 * naturally: base goes first, then max_strength shortens. Taper and fight week always run.
 */
export function phaseForDaysOut(daysOut: number, opts: CampOptions = {}): Phase {
  if (daysOut < 0) return 'general';
  if (daysOut <= 3) return 'fight_week';
  if (daysOut <= 7) return 'taper';
  const weeksOut = Math.ceil(daysOut / 7);
  if (weeksOut <= 3) return 'power';
  if (weeksOut <= 7) return skipsMaxStrength(opts) ? 'base' : 'max_strength';
  if (weeksOut <= CAMP_WEEKS) return 'base';
  return 'general';
}

/** First day of the recovery week: the day after the event, or the day camp was ended early. */
export function recoveryStart(camp: Camp): string {
  return camp.endedAt && camp.endedAt <= camp.eventDate ? camp.endedAt : addDays(camp.eventDate, 1);
}

const OFF: CampStatus = { daysOut: Infinity, weeksOut: Infinity, phase: 'general', postEventRecovery: false, inCamp: false };

export function campStatus(camp: Camp | undefined, date: string, opts: CampOptions = {}): CampStatus {
  if (!camp || (!camp.active && !camp.endedAt)) return OFF;
  const daysOut = daysBetween(date, camp.eventDate);
  const fromRecovery = daysBetween(recoveryStart(camp), date);
  const weeksOut = Math.ceil(daysOut / 7);
  if (fromRecovery >= 0 && fromRecovery < RECOVERY_DAYS) {
    return { daysOut, weeksOut, phase: 'recovery', postEventRecovery: true, inCamp: false };
  }
  if (fromRecovery >= RECOVERY_DAYS) return { ...OFF, daysOut, weeksOut };
  const phase = phaseForDaysOut(daysOut, opts);
  return { daysOut, weeksOut, phase, postEventRecovery: false, inCamp: daysOut >= 0 && phase !== 'general' };
}

export function campPhase(camp: Camp, date: string, opts: CampOptions = {}): Phase {
  return campStatus(camp, date, opts).phase;
}

export interface PhaseBlock { phase: Phase; start: string; end: string; days: number }
/** @deprecated name kept for the app; same as PhaseBlock. */
export type PhaseSegment = PhaseBlock;

/** Phase blocks from camp creation (or `from`) through the recovery week — for the timeline bar. */
export function campTimeline(camp: Camp, opts: CampOptions = {}, from: string = camp.createdAt): PhaseBlock[] {
  const end = addDays(recoveryStart(camp), RECOVERY_DAYS - 1);
  const total = daysBetween(from, end);
  const out: PhaseBlock[] = [];
  for (let i = 0; i <= total; i++) {
    const date = addDays(from, i);
    const phase = campStatus({ ...camp, active: true }, date, opts).phase;
    const last = out[out.length - 1];
    if (last && last.phase === phase) {
      last.end = date;
      last.days++;
    } else {
      out.push({ phase, start: date, end: date, days: 1 });
    }
  }
  return out;
}

/** Up to the event (no recovery week) — the original MVP timeline. */
export function phaseTimeline(camp: Camp, opts: CampOptions = {}, from: string = camp.createdAt): PhaseBlock[] {
  return campTimeline(camp, opts, from).filter((b) => b.phase !== 'recovery' && b.start <= camp.eventDate);
}

/** Week markers for the timeline: every 7 days back from the event, labelled with weeks out. */
export function campWeekMarkers(camp: Camp, from: string = camp.createdAt): { date: string; weeksOut: number }[] {
  const out: { date: string; weeksOut: number }[] = [];
  for (let w = 1; ; w++) {
    const date = addDays(camp.eventDate, -7 * w);
    if (date < from) break;
    out.push({ date, weeksOut: w });
  }
  return out.reverse();
}
