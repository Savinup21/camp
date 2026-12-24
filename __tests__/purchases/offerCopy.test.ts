// A2/A4: paywall wording comes from the store offer — free trial, pay up front, or none. Never assumes a trial.
import { introFrom, nyDate, offerCta, offerLine, offerTerms, savingsLabel, showFoundingBanner } from '../../src/purchases/offerCopy';

const yearly = { priceString: '$29.99', period: 'year' };

describe('intro offer from the store', () => {
  it('free trial', () => {
    const intro = introFrom({ price: 0, priceString: '$0.00', periodUnit: 'WEEK', periodNumberOfUnits: 1 });
    expect(intro).toEqual({ kind: 'free_trial', days: 7, label: '7 days free' });
    expect(offerLine({ ...yearly, intro })).toBe('7 days free, then $29.99/year. Auto-renews. Cancel anytime in Settings.');
    expect(offerCta({ ...yearly, intro })).toBe('Start 7 days free');
  });

  it('pay up front', () => {
    const intro = introFrom({ price: 19.99, priceString: '$19.99', periodUnit: 'YEAR', periodNumberOfUnits: 1, cycles: 1 });
    expect(intro).toEqual({ kind: 'pay_up_front', priceString: '$19.99', periodLabel: 'first year' });
    expect(offerLine({ ...yearly, intro })).toBe('$19.99 for the first year, then $29.99/year. Auto-renews. Cancel anytime in Settings.');
    expect(offerCta({ ...yearly, intro })).toBe('Get the first year for $19.99');
  });

  it('no intro offer', () => {
    expect(introFrom(null)).toBeNull();
    expect(offerLine({ ...yearly, intro: null })).toBe('$29.99/year. Auto-renews. Cancel anytime in Settings.');
    expect(offerCta({ ...yearly, intro: null })).toBe('Subscribe · $29.99/year');
  });

  it('terms always carry the auto-renew + cancel disclosure (3.1.2)', () => {
    for (const intro of [null, introFrom({ price: 0, priceString: '$0', periodUnit: 'DAY', periodNumberOfUnits: 3 })]) {
      const t = offerTerms({ ...yearly, intro });
      expect(t).toMatch(/Auto-renews/);
      expect(t).toMatch(/Cancel at least 24 hours/);
      expect(t).toMatch(/\$29\.99\/year/);
    }
  });

  it('multi-unit and multi-cycle periods', () => {
    expect(introFrom({ price: 0, priceString: '$0', periodUnit: 'MONTH', periodNumberOfUnits: 1 })).toMatchObject({ label: '1 month free' });
    expect(introFrom({ price: 2.99, priceString: '$2.99', periodUnit: 'MONTH', periodNumberOfUnits: 1, cycles: 3 })).toMatchObject({ periodLabel: 'first 3 months' });
  });
});

describe('founding banner (A4)', () => {
  const upfront = introFrom({ price: 19.99, priceString: '$19.99', periodUnit: 'YEAR', periodNumberOfUnits: 1 });
  const trial = introFrom({ price: 0, priceString: '$0', periodUnit: 'WEEK', periodNumberOfUnits: 1 });
  it('New York date', () => {
    expect(nyDate(new Date('2027-01-08T03:00:00Z'))).toBe('2027-01-07'); // 10pm Jan 7 in New York
  });
  it('shows only for pay-up-front, through Jan 7 in New York', () => {
    expect(showFoundingBanner(upfront, '2027-01-07', new Date('2026-12-01T12:00:00Z'))).toBe(true);
    expect(showFoundingBanner(upfront, '2027-01-07', new Date('2027-01-08T03:00:00Z'))).toBe(true);
    expect(showFoundingBanner(upfront, '2027-01-07', new Date('2027-01-08T06:00:00Z'))).toBe(false);
    expect(showFoundingBanner(trial, '2027-01-07', new Date('2026-12-01T12:00:00Z'))).toBe(false);
    expect(showFoundingBanner(null, '2027-01-07', new Date('2026-12-01T12:00:00Z'))).toBe(false);
  });
});

describe('yearly savings tag (store prices only)', () => {
  it('compares the yearly price with 12 months, rounded down', () => {
    expect(savingsLabel(29.99, 4.99)).toBe('Save 49%');   // 29.99 vs 59.88 = 49.9% → never rounds up
    expect(savingsLabel(39.99, 4.99)).toBe('Save 33%');
  });
  it('no tag when there is no real saving or a price is missing', () => {
    expect(savingsLabel(59.88, 4.99)).toBeNull();
    expect(savingsLabel(56, 4.99)).toBeNull();            // under 10%: not worth a badge
    expect(savingsLabel(null, 4.99)).toBeNull();
    expect(savingsLabel(29.99, 0)).toBeNull();
  });
});

describe('paywall trust and founding copy (all-sports Part 10c)', () => {
  const { foundingTag, TRUST_LINE } = jest.requireActual('../../src/purchases/offerCopy');
  it('founding tag names the real end date, year included', () => {
    expect(foundingTag('2027-01-07')).toBe('Founding price · ends Jan 7, 2027');
  });
  it('trust line', () => {
    expect(TRUST_LINE).toBe('No ads. No tracking. Works offline. Cancel anytime in iOS Settings.');
  });
});

describe('sign-in to subscribe', () => {
  const { mustSignInToBuy } = jest.requireActual('../../src/purchases/offerCopy');
  it('signed out + sign-in available → sign in first', () => expect(mustSignInToBuy({ gate: true, signInAvailable: true, userId: null })).toBe(true));
  it('signed in → buy', () => expect(mustSignInToBuy({ gate: true, signInAvailable: true, userId: 'u' })).toBe(false));
  it('a build without sign-in never blocks a purchase', () => expect(mustSignInToBuy({ gate: true, signInAvailable: false, userId: null })).toBe(false));
  it('gate off → buy', () => expect(mustSignInToBuy({ gate: false, signInAvailable: true, userId: null })).toBe(false));
});
