// Release guard (§6.6): a production build must never ship with Pro unlocked or any staging / sandbox config.
// Used by scripts/check-release-env.js (EAS pre-install hook) and app.config.ts. Pure → unit-tested.
'use strict';

/** Identifiers that only exist in staging/sandbox config. Add the staging Supabase project ref here. */
const STAGING_MARKERS = ['staging', 'stage', 'sandbox', 'localhost', '127.0.0.1', 'test_'];

/** @param {Record<string, string | undefined>} env */
function releaseErrors(env) {
  if (env.EAS_BUILD_PROFILE !== 'production') return [];
  const errors = [];
  if ((env.EXPO_PUBLIC_PRO_UNLOCKED ?? '').toLowerCase() === 'true') errors.push('EXPO_PUBLIC_PRO_UNLOCKED is true in a production build.');
  // v1.0 ships without Apple offer codes: no "Redeem a code" anywhere. Remove this check once codes exist in ASC.
  if ((env.EXPO_PUBLIC_OFFER_CODES ?? '').toLowerCase() === 'true') {
    errors.push('EXPO_PUBLIC_OFFER_CODES is true in a production build. v1.0 ships without offer codes — remove this check in scripts/releaseGuard.js once codes are set up in App Store Connect.');
  }
  if (env.EXPO_PUBLIC_APP_ENV !== 'production') errors.push(`EXPO_PUBLIC_APP_ENV must be "production" (got "${env.EXPO_PUBLIC_APP_ENV ?? ''}").`);
  for (const key of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY', 'EXPO_PUBLIC_REVENUECAT_IOS_KEY']) {
    const v = env[key] ?? '';
    if (!v) { errors.push(`${key} is missing.`); continue; }
    const hit = STAGING_MARKERS.find((m) => v.toLowerCase().includes(m));
    if (hit) errors.push(`${key} looks like staging/sandbox config (contains "${hit}").`);
  }
  const stagingRef = env.STAGING_SUPABASE_REF;
  if (stagingRef && (env.EXPO_PUBLIC_SUPABASE_URL ?? '').includes(stagingRef)) errors.push('EXPO_PUBLIC_SUPABASE_URL points at the staging project.');
  if ((env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '') && !(env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '').startsWith('appl_')) {
    errors.push('EXPO_PUBLIC_REVENUECAT_IOS_KEY is not a production App Store key (expected "appl_…").');
  }
  return errors;
}

module.exports = { releaseErrors, STAGING_MARKERS };
