// Shared motion (design polish Part 1): one place for timings and springs. Short and physical — springs for things
// that move, 150–300 ms fades for things that appear; nothing over ~400 ms ever blocks input. Everything runs on the
// UI thread (Reanimated). Under Reduce Motion, movement becomes a fade or nothing (useReducedMotion at call sites).
import { Easing } from 'react-native-reanimated';

export const EASE = {
  out: Easing.bezier(0.23, 1, 0.32, 1),
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
} as const;

export const DURATION = {
  /** Press feedback. */
  press: 120,
  /** Small things appearing (a line, a chip). */
  small: 180,
  /** A card or panel appearing. */
  medium: 260,
  /** The longest a non-blocking sequence may run. */
  max: 400,
} as const;

export const SPRING = {
  /** Tab icon pop, check morph: quick, barely overshoots. */
  snappy: { damping: 14, stiffness: 260, mass: 0.6 },
  /** Cards sliding into place. */
  gentle: { damping: 20, stiffness: 180, mass: 0.8 },
} as const;

/** Press-scale for buttons and answer chips (brief: ≈0.96). */
export const PRESS_SCALE = 0.96;

/** Back-compat shape used across the app since D30 (theme.ts re-exports this). */
export const motion = { easeOut: EASE.out, easeInOut: EASE.inOut, press: DURATION.press, small: DURATION.small } as const;
