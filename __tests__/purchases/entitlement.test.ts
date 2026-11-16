import { describePlan, proDetails } from '../../src/purchases/entitlement';

const fmt = (iso: string) => iso.slice(0, 10);
const sub = (over = {}) => ({ productIdentifier: 'camp_yearly', expirationDate: '2027-11-09T12:00:00.000Z', willRenew: true, periodType: 'NORMAL', ...over });

describe('proDetails', () => {
  it('subscription wins; trial and renewal described', () => {
    expect(describePlan(proDetails(sub(), false), fmt)).toBe('Yearly — renews 2027-11-09.');
    expect(describePlan(proDetails(sub({ willRenew: false }), false), fmt)).toBe('Yearly — ends 2027-11-09. It won’t renew.');
    expect(describePlan(proDetails(sub({ periodType: 'TRIAL', expirationDate: '2026-11-16T12:00:00.000Z' }), false), fmt))
      .toBe('Yearly — free trial, first payment 2026-11-16.');
    expect(proDetails(sub({ productIdentifier: 'camp_monthly' }), false).plan).toBe('monthly');
  });
  it('unlocked build and free', () => {
    expect(proDetails(null, true).plan).toBe('unlocked');
    expect(describePlan(proDetails(null, false), fmt)).toMatch(/^Free/);
  });
});
