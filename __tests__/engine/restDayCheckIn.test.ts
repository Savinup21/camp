// B2: check-ins happen every day; rest-day ones count toward the early-deload rule (3+ amber/red in 7 days).
import { deloadFor, readinessLevel, readinessScore, roughCheckIns, type CheckIn } from '../../src/engine';

const amber = (date: string): CheckIn => ({ id: date, date, hardSportLast24h: true, soreness: 4, energy: 3, pain: null });

describe('rest-day check-ins', () => {
  // Lifting Mon + Thu; check-ins on Tue, Wed, Sat (rest days) are all rough.
  const rest = ['2026-11-10', '2026-11-11', '2026-11-14'].map(amber);

  it('fixtures are amber', () => rest.forEach((c) => expect(readinessLevel(readinessScore(c))).toBe('amber')));

  it('count toward the rough-check-in total whether or not a lift was planned that day', () => {
    expect(roughCheckIns(rest, '2026-11-15')).toBe(3);
  });

  it('three rough rest days trigger an early deload on the next lift', () => {
    expect(deloadFor({ kind: 'full_body', date: '2026-11-16' }, 'general', 2, rest)).toBe('early');
    expect(deloadFor({ kind: 'full_body', date: '2026-11-16' }, 'general', 2, rest.slice(0, 2))).not.toBe('early');
  });
});
