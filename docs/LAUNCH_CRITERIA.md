# Launch criteria — submit only when every box is ticked

Measured 2026-11-17: safety, readiness, camp and Pro gating (`purchases/entitlement.ts`, `isFreeWeek`) are at 100% branch coverage; 723 tests pass.

## Code
- [ ] All tests pass: `npx jest --runInBand`.
- [ ] 100% branch coverage on safety, readiness, camp and gating:
      `npx jest --coverage --collectCoverageFrom=src/engine/safety.ts --collectCoverageFrom=src/engine/readiness.ts --collectCoverageFrom=src/engine/camp.ts --collectCoverageFrom=src/purchases/entitlement.ts`
- [ ] Production build guard passes (`eas build --profile production` runs `scripts/check-release-env.js`): Pro not unlocked, no staging keys.

- [ ] Every Supabase migration is pushed (`supabase migration list` shows local = remote) **before** any build that uses it reaches testers. Backup stops at the first row the server rejects, so a build ahead of the server breaks backup (e.g. `profile.layout`, push/pull swaps, the 20,000 kcal food limit).

## Testers
- [ ] At least **10 TestFlight users at the home gym** have used Camp for **7+ days**.
- [ ] At least **5** of them completed **2+ sessions**.
- [ ] **No crashes and no lost sets** in the last 7 days of TestFlight.
- [ ] No tester reported a plan that felt unsafe; every "plan didn't make sense" report is answered.

## Money
- [ ] Paywall shows the right prices and offers from RevenueCat in sandbox — product ids in the app match App Store Connect and the RevenueCat offering.
- [ ] Restore works.
- [ ] No "Redeem a code" anywhere in the release build (v1.0 ships without offer codes; the release guard enforces it).

## Store and legal
- [ ] Privacy, terms and support pages live at `savinup21.github.io/camp-legal/` (privacy.html, terms.html, support.html).
- [ ] App Privacy answers match `docs/PRIVACY_LABEL.md` and the privacy manifest.
- [ ] Store listing, 6 screenshots (`docs/STORE.md`) and the first 3 short videos ready.

## Data
- [ ] `node --env-file=.env scripts/launch-report.ts` runs and shows real TestFlight data (`docs/LAUNCH_METRICS.md`).
