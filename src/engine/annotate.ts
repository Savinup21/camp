// Attach explained adjustments to a session. Keeps `why`/`notes` in sync with `reasons` (rendered via reasons.ts).
import { say } from './reasons';
import type { AdjustmentReason, PlannedSession, Reason } from './types';

const same = (a: Reason, b: Reason): boolean => a.code === b.code && JSON.stringify(a.params ?? {}) === JSON.stringify(b.params ?? {});

/** Re-render `why` and `notes` from `reasons`. */
export function render(s: PlannedSession): PlannedSession {
  const [why, ...notes] = s.reasons;
  return { ...s, why: why ? say(why) : '', notes: notes.map(say) };
}

/** Add an adjustment code (deduped) and an explanation note (deduped). Idempotent. */
export function annotate(s: PlannedSession, adjustment: AdjustmentReason | null, note: Reason | null): PlannedSession {
  const adjustedBy = s.adjustedBy ?? [];
  const nextAdj = adjustment && !adjustedBy.includes(adjustment) ? [...adjustedBy, adjustment] : adjustedBy;
  const reasons = note && !s.reasons.some((r) => same(r, note)) ? [...s.reasons, note] : s.reasons;
  const out: PlannedSession = { ...s, reasons, ...(nextAdj.length > 0 ? { adjustedBy: nextAdj } : {}) };
  return render(out);
}
