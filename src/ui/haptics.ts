// One haptic per user action, always paired with a visual. Never per frame, on scroll, on timer ticks or on load.
// Strength follows the size of the action (design polish, Part 2): light for frequent taps, stronger for the moments
// that matter. Call sites use these names only — no screen imports expo-haptics directly.
import * as Haptics from 'expo-haptics';

const safe = (p: Promise<void>) => { p.catch(() => undefined); };
const impact = (s: Haptics.ImpactFeedbackStyle) => () => safe(Haptics.impactAsync(s));
const notify = (t: Haptics.NotificationFeedbackType) => () => safe(Haptics.notificationAsync(t));
const { Light, Medium, Heavy, Soft } = Haptics.ImpactFeedbackStyle;
const { Success, Warning } = Haptics.NotificationFeedbackType;

export const haptics = {
  /** A value ticks past a step: check-in answer, RIR, rep/load stepper, segmented, chip. */
  select: () => safe(Haptics.selectionAsync()),
  /** Something small commits (day added, food logged, option picked). */
  commit: impact(Light),
  /** A set is logged. */
  setLogged: impact(Light),
  /** Switching tabs. */
  tab: impact(Light),
  /** The daily check-in is submitted. */
  checkInSubmitted: impact(Medium),
  /** A logged set is undone. */
  undo: impact(Soft),
  /** A new personal record in the summary — once. */
  pr: impact(Heavy),
  /** The rest timer reaches zero. */
  restDone: notify(Success),
  /** A session is finished. */
  sessionDone: notify(Success),
  /** Something else succeeded (camp saved, signed in, purchase). */
  success: notify(Success),
  /** Red readiness or sharp pain: today becomes recovery — once, never repeated. */
  stop: notify(Warning),
  /** An action failed (shown with an error message). */
  warning: notify(Warning),
} as const;
