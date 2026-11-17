// Which haptic a submitted check-in gets (design polish Part 2). Pure → tested.
import { readinessLevel, readinessScore, type CheckIn } from '../engine';

/** 'stop' when today becomes recovery (red readiness or sharp pain), else 'submit'. */
export function checkInFeedback(c: CheckIn): 'stop' | 'submit' {
  if (c.pain?.severity === 'sharp') return 'stop';
  return readinessLevel(readinessScore(c)) === 'red' ? 'stop' : 'submit';
}
