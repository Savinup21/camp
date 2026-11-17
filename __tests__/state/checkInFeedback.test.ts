// Check-in submit haptic (design polish Part 2): Medium normally; the Warning "stop" only when today turns into
// recovery (red readiness or sharp pain) — so the strong buzz always means something.
import type { CheckIn } from '../../src/engine';
import { checkInFeedback } from '../../src/state/checkInFeedback';

const c = (over: Partial<CheckIn> = {}): CheckIn => ({ id: 'c', date: '2026-11-16', hardSportLast24h: false, soreness: 2, energy: 4, pain: null, ...over });

it('a normal check-in is a submit', () => expect(checkInFeedback(c())).toBe('submit'));
it('mild pain is still a submit', () => expect(checkInFeedback(c({ pain: { region: 'knee', severity: 'mild' } }))).toBe('submit'));
it('sharp pain is a stop', () => expect(checkInFeedback(c({ pain: { region: 'knee', severity: 'sharp' } }))).toBe('stop'));
it('red readiness is a stop', () => expect(checkInFeedback(c({ soreness: 5, energy: 1, hardSportLast24h: true }))).toBe('stop'));
