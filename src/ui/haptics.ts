// One haptic per user action, always paired with a visual. Never per frame.
import * as Haptics from 'expo-haptics';

const safe = (p: Promise<void>) => { p.catch(() => undefined); };

export const haptic = {
  /** A value ticks past a step (picker, segmented, chip). */
  select: () => safe(Haptics.selectionAsync()),
  /** Something commits (set logged, day added). */
  commit: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Operation succeeded (session finished, rest over). */
  success: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
