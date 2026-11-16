// Shadow timeline geometry, in hours from Monday 00:00 (0–168). Pure — the component only scales to pixels.
import { SESSION_HOUR, UNKNOWN_HOUR } from '../engine/clock';
import { daysBetween } from '../engine/dates';
import type { ShadowAnalysis, ShadowSource } from '../engine/shadow';
import type { FatigueGroup, Intensity, SportSession, Weekday } from '../engine/types';

export const WEEK_HOURS = 168;

/** One side of the timeline: the dated lifts (incl. lookback) and their analysis. */
export interface ShadowSide { lifts: ShadowSource[]; analysis: ShadowAnalysis }

export interface LiftMark { key: string; x: number; heavy: boolean; groups: FatigueGroup[] }
export interface SportMark { key: string; x: number; intensity: Intensity; weekday: Weekday }
/** One lifting block across the slide. null = not there on that side (fades). */
export interface Track { key: string; from: number | null; to: number | null; heavy: boolean; groups: FatigueGroup[] }
export type SportShadow = 'severe' | 'moderate' | 'warning';

/** Lifts inside the week, at their assumed start hour. Lookback lifts only matter for the wrapped shadow. */
export function liftMarks(lifts: readonly ShadowSource[], weekStart: string): LiftMark[] {
  return lifts
    .map((l) => ({ l, d: daysBetween(weekStart, l.date) }))
    .filter(({ d }) => d >= 0 && d < 7)
    .map(({ l, d }) => ({ key: l.id, x: d * 24 + (l.timeOfDay ? SESSION_HOUR[l.timeOfDay] : UNKNOWN_HOUR), heavy: l.heavy.length > 0, groups: l.heavy }))
    .sort((a, b) => a.x - b.x);
}

export function sportMarks(sessions: readonly SportSession[]): SportMark[] {
  return sessions
    .map((s) => ({ key: s.id, x: s.weekday * 24 + SESSION_HOUR[s.timeOfDay], intensity: s.intensity, weekday: s.weekday }))
    .sort((a, b) => a.x - b.x || a.key.localeCompare(b.key));
}

/** Pair before/after blocks for the slide: heavy with heavy, light with light, in day order. Leftovers fade. */
export function pairTracks(before: readonly LiftMark[], after: readonly LiftMark[]): Track[] {
  const out: Track[] = [];
  for (const heavy of [true, false]) {
    const b = before.filter((m) => m.heavy === heavy);
    const a = after.filter((m) => m.heavy === heavy);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      out.push({ key: `${heavy ? 'h' : 'l'}${i}`, from: b[i]?.x ?? null, to: a[i]?.x ?? null, heavy, groups: (a[i] ?? b[i]).groups });
    }
  }
  return out;
}

/** 3-letter label for a lifting block: FUL (legs, press and pull), MIX (two of them), LEG / PRS / PUL / GRP. */
export function blockLabel(groups: readonly FatigueGroup[]): string {
  const main = (['legs', 'press', 'pull'] as const).filter((g) => groups.includes(g));
  if (main.length === 3) return 'FUL';
  if (main.length === 2) return 'MIX';
  if (main.length === 1) return { legs: 'LEG', press: 'PRS', pull: 'PUL' }[main[0]];
  return groups.includes('grip') ? 'GRP' : '';
}

/** Per sport session id: how it sits under the shadow this week. Order-unknown same-day → 'warning' only. */
export function sportShadowState(a: ShadowAnalysis | null): Record<string, SportShadow> {
  const out: Record<string, SportShadow> = {};
  for (const c of a?.conflicts ?? []) out[c.sportSessionId] = c.orderUnknown ? 'warning' : c.severity;
  return out;
}
