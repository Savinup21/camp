// Read MVP-shaped data as v1.0 types. Used by the v4 data migration (Milestone 2) and by any reader of old snapshots.
import { render } from './annotate';
import type { Goal, Intensity, PlannedSession, Reason, SessionKind, Split, Variant } from './types';

/** MVP kinds/fields that may appear in stored snapshots. */
export interface LegacySession extends Omit<PlannedSession, 'kind' | 'reasons' | 'variant'> {
  kind: SessionKind | 'strength';
  variant?: Variant;
  reasons?: Reason[];
  upperBias?: boolean;
  focus?: 'full' | 'upper_mix' | 'upper' | 'lower' | 'push' | 'pull';
}

export function normalizeIntensity(i: Intensity | 'unknown'): Intensity {
  return i === 'unknown' ? 'varies' : i;
}

export function normalizeGoal(g: Goal | 'fight' | null | undefined): Goal | undefined {
  if (!g) return undefined;
  return g === 'fight' ? 'all_round' : g;
}

/** MVP 'auto' meant "recommend" → no override. */
export function normalizeSplit(s: Split | 'full' | 'auto' | null | undefined): Split | undefined {
  if (!s || s === 'auto') return undefined;
  return s === 'full' ? 'full_body' : s;
}

/** MVP strength + focus/upperBias → v1 kinds (§4.4). */
export function normalizeKind(
  kind: SessionKind | 'strength', focus?: LegacySession['focus'], upperBias?: boolean,
): { kind: SessionKind; variant?: Variant } {
  if (kind !== 'strength') return { kind };
  if (focus === 'lower') return { kind: 'lower' };
  if (focus === 'push' || focus === 'pull') return { kind: 'upper', variant: focus };
  if (focus === 'upper' || focus === 'upper_mix' || upperBias) return { kind: 'upper' };
  return { kind: 'full_body', variant: 'A' };
}

/** An MVP snapshot (sentences, old kinds) → a v1 PlannedSession. Text is preserved verbatim. */
export function normalizeSession(s: LegacySession): PlannedSession {
  const { upperBias, focus, ...rest } = s;
  const k = normalizeKind(s.kind, focus, upperBias);
  const reasons: Reason[] = s.reasons && s.reasons.length > 0
    ? s.reasons
    : [s.why, ...s.notes].map((text) => ({ code: 'legacy_text', params: { text } }));
  // Exercise notes from MVP snapshots were plain text — keep them as legacy reasons so they survive storage.
  const exercises = s.exercises.map((pe) => (pe.notes && !pe.note ? { ...pe, note: { code: 'legacy_text' as const, params: { text: pe.notes } } } : pe));
  return render({ ...rest, ...k, exercises, reasons });
}
