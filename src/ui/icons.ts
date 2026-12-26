// One icon style for the whole app (design polish Part 3): Apple's SF Symbols via src/ui/Icon.tsx — native, one
// weight family, Dynamic Type aware, no extra dependency. Swap the style here, not in screens.
import type { SFSymbol } from 'expo-symbols';

/** One size grid: 24 pt in the tab bar and on buttons, 20 pt inside text rows. */
export const ICON_SIZE = { tab: 24, button: 24, row: 20 } as const;

/** Tab icons: thin outline when idle, the filled pair when selected (with the accent colour). */
export const TAB_ICONS = {
  today: { outline: 'flame', filled: 'flame.fill' },
  week: { outline: 'calendar.circle', filled: 'calendar.circle.fill' },
  workouts: { outline: 'dumbbell', filled: 'dumbbell.fill' },
  fuel: { outline: 'fork.knife.circle', filled: 'fork.knife.circle.fill' },
  log: { outline: 'list.bullet.rectangle', filled: 'list.bullet.rectangle.fill' },
} as const satisfies Record<string, { outline: SFSymbol; filled: SFSymbol }>;

/** Named icons for screens; the tab names reuse the tab outlines so the style stays consistent. */
export const icons = {
  today: TAB_ICONS.today.outline,
  week: TAB_ICONS.week.outline,
  camp: 'flag',
  workouts: TAB_ICONS.workouts.outline,
  fuel: TAB_ICONS.fuel.outline,
  log: TAB_ICONS.log.outline,
  check: 'checkmark',
  close: 'xmark',
  back: 'chevron.left',
  next: 'chevron.right',
  lock: 'lock.fill',
  warning: 'exclamationmark.triangle.fill',
  settings: 'gearshape',
} as const satisfies Record<string, SFSymbol>;
