// Fixed weekly layout (Your plan → Weekly layout): pure helpers for the screen. The planner reads profile.layout.
import type { LayoutSlot, LiftingDays, Split, WeekLayout, Weekday } from '../engine/types';
import { SPLIT_SWAPS, type SwapOption } from './hub';

export type LayoutChoice = { value: string; label: string; slot: LayoutSlot | null };

const keyOf = (o: { kind: string; variant?: string }) => (o.variant ? `${o.kind}:${o.variant}` : o.kind);

/** What a day can be: Camp's pick, rest, or a session from the split (the same list as Swap). */
export function layoutOptions(split: Split): LayoutChoice[] {
  return [
    { value: 'auto', label: 'Camp picks', slot: null },
    { value: 'rest', label: 'Rest', slot: 'rest' },
    ...SPLIT_SWAPS[split].map((o: SwapOption) => ({ value: keyOf(o), label: o.label, slot: { kind: o.kind, ...(o.variant ? { variant: o.variant } : {}) } })),
  ];
}

export const layoutValue = (slot: LayoutSlot | undefined): string => (!slot ? 'auto' : slot === 'rest' ? 'rest' : keyOf(slot));

export function layoutLabel(slot: LayoutSlot | undefined, split: Split): string {
  return layoutOptions(split).find((o) => o.value === layoutValue(slot))?.label ?? 'Camp picks';
}

/** Keep rest days and the pins the split offers; drop the rest (they become Camp's pick). */
export function fitLayout(layout: WeekLayout, split: Split): WeekLayout {
  const allowed = new Set(layoutOptions(split).map((o) => o.value));
  const out: WeekLayout = {};
  for (const [d, slot] of Object.entries(layout) as [string, LayoutSlot][]) if (allowed.has(layoutValue(slot))) out[Number(d) as Weekday] = slot;
  return out;
}

export type LayoutCheck = null | { change: 'raise' | 'lower'; to: LiftingDays } | { change: 'impossible' };

/** Whether the layout fits the lifting-days setting. The screen asks before changing it (never silently). */
export function layoutCheck(layout: WeekLayout, days: LiftingDays): LayoutCheck {
  const slots = Object.values(layout);
  const pinned = slots.filter((s) => s !== 'rest').length;
  const open = 7 - slots.filter((s) => s === 'rest').length;
  if (pinned > 6 || open < 2) return { change: 'impossible' };
  if (pinned > days) return { change: 'raise', to: pinned as LiftingDays };
  if (open < days) return { change: 'lower', to: open as LiftingDays };
  return null;
}
