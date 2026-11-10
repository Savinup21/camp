import { describePlan, proDetails } from '../../src/purchases/entitlement';

const now = Date.parse('2026-11-09T12:00:00.000Z');
const fmt = (iso: string) => iso.slice(0, 10);
const sub = (over = {}) => ({ productIdentifier: 'camp_yearly', expirationDate: '2027-11-09T12:00:00.000Z', willRenew: true, periodType: 'NORMAL', ...over });

describe('proDetails', () => {
  it('subscription wins; trial and renewal described', () => {
    expect(describePlan(proDetails(sub(), null, false, now), fmt)).toBe('Yearly — renews 2027-11-09.');
    expect(describePlan(proDetails(sub({ willRenew: false }), null, false, now), fmt)).toBe('Yearly — ends 2027-11-09. It won’t renew.');
    expect(describePlan(proDetails(sub({ periodType: 'TRIAL', expirationDate: '2026-11-16T12:00:00.000Z' }), null, false, now), fmt))
      .toBe('Yearly — free trial, first payment 2026-11-16.');
    expect(proDetails(sub({ productIdentifier: 'camp_monthly' }), null, false, now).plan).toBe('monthly');
  });
  it('fight pass: days left, expired pass is not pro', () => {
    const d = proDetails(null, '2026-11-20T12:00:00.000Z', false, now);
    expect(d).toMatchObject({ pro: true, plan: 'fight_pass', fightPassDaysLeft: 11 });
    expect(describePlan(d, fmt)).toBe('Fight Pass — 11 days left (until 2026-11-20).');
    expect(proDetails(null, '2026-11-01T00:00:00.000Z', false, now).pro).toBe(false);
  });
  it('unlocked build and free', () => {
    expect(proDetails(null, null, true, now).plan).toBe('unlocked');
    expect(describePlan(proDetails(null, null, false, now), fmt)).toMatch(/^Free/);
  });
});
