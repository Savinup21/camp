// eslint-disable-next-line @typescript-eslint/no-require-imports
const { releaseErrors } = require('../../scripts/releaseGuard') as { releaseErrors: (env: Record<string, string | undefined>) => string[] };

const prod = {
  EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_APP_ENV: 'production', EXPO_PUBLIC_PRO_UNLOCKED: 'false',
  EXPO_PUBLIC_SUPABASE_URL: 'https://abcdprod.supabase.co', EXPO_PUBLIC_SUPABASE_ANON_KEY: 'eyJprodkey', EXPO_PUBLIC_REVENUECAT_IOS_KEY: 'appl_ProdKey',
};

describe('production release guard', () => {
  it('passes clean production config; ignores other profiles', () => {
    expect(releaseErrors(prod)).toEqual([]);
    expect(releaseErrors({ ...prod, EAS_BUILD_PROFILE: 'testflight', EXPO_PUBLIC_PRO_UNLOCKED: 'true' })).toEqual([]);
  });
  it('fails when code redemption is switched on (v1.0 ships without offer codes)', () => {
    expect(releaseErrors({ ...prod, EXPO_PUBLIC_OFFER_CODES: 'true' })).toEqual([
      'EXPO_PUBLIC_OFFER_CODES is true in a production build. v1.0 ships without offer codes — remove this check in scripts/releaseGuard.js once codes are set up in App Store Connect.',
    ]);
    expect(releaseErrors({ ...prod, EAS_BUILD_PROFILE: 'testflight', EXPO_PUBLIC_OFFER_CODES: 'true' })).toEqual([]);
  });
  it('fails when Pro is unlocked', () => {
    expect(releaseErrors({ ...prod, EXPO_PUBLIC_PRO_UNLOCKED: 'TRUE' })).toEqual(['EXPO_PUBLIC_PRO_UNLOCKED is true in a production build.']);
  });
  it('fails on staging URL / sandbox key / wrong env / missing values', () => {
    expect(releaseErrors({ ...prod, EXPO_PUBLIC_SUPABASE_URL: 'https://camp-staging.supabase.co' }).join()).toContain('staging');
    expect(releaseErrors({ ...prod, STAGING_SUPABASE_REF: 'abcdprod' }).join()).toContain('staging project');
    expect(releaseErrors({ ...prod, EXPO_PUBLIC_REVENUECAT_IOS_KEY: 'test_abc' }).length).toBe(2);
    expect(releaseErrors({ ...prod, EXPO_PUBLIC_APP_ENV: 'staging' }).join()).toContain('APP_ENV');
    expect(releaseErrors({ ...prod, EXPO_PUBLIC_SUPABASE_ANON_KEY: '' }).join()).toContain('missing');
  });
});
