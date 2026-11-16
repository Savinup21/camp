# App Store review checklist

Status as of 2026-11-15 (after the shadow timeline). ✅ done in code · ⚠️ needs you (accounts / App Store Connect / legal) before submission.

## Brief §10

| Item | Status | Where |
|---|---|---|
| Health & fitness disclaimer visible | ✅ | Onboarding welcome (under the CTA), Settings › About — `DISCLAIMER` in `src/engine/safety.ts` |
| Sign in with Apple offered next to Google (4.8) | ✅ | `src/ui/SignInButtons.tsx`; Apple's own button everywhere sign-in is offered (welcome, onboarding "Save your plan", settings, photo estimate) |
| Account deletion in-app | ✅ | Settings › Delete account and data → `delete-account` (revokes Apple token, deletes user, cascades) + local wipe |
| Subscription disclosures on paywall | ✅ | `app/paywall.tsx`: price, period, trial terms, auto-renew text, cancel instructions, Terms + Privacy |
| Restore purchases | ✅ | Paywall + Settings |
| No dark patterns on cancel | ✅ | Close button + "Not now" always visible; "Manage subscription" link in Settings; no countdowns or fake discounts |
| Age rating 12+; Terms minimum age 13 | ⚠️ | App only offers age bands 13–15 / 16–17 / 18+. Set 12+ in App Store Connect; put "13+" in your Terms |
| No HealthKit | ✅ | Not installed (verified by grep) |
| Privacy manifest | ✅ | `app.config.ts › ios.privacyManifests` (no tracking; Fitness, Health, User ID, Email Address, Purchase History, Photos, Product Interaction) |

## Other things reviewers check

| Item | Status | Notes |
|---|---|---|
| 3.1.2 — subscription details in the app *and* the store listing | ⚠️ | Add Terms of Use (EULA) + Privacy URLs to the App Store description / App Information |
| 5.1.1(v) — revoke Sign in with Apple on deletion | ✅ / ⚠️ | Code done (`apple-link`, `delete-account`); you must set the `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_CLIENT_ID` function secrets |
| 5.1.1 — privacy policy linked in-app | ✅ | `LINKS.privacy` / `LINKS.terms` in `src/config.ts` → live GitHub Pages (`savinup21.github.io/camp-legal`), matching `docs/legal/` |
| App Privacy "nutrition label" in App Store Connect | ⚠️ | Match the manifest and `docs/PRIVACY_LABEL.md`: Fitness, Health, User ID, Email Address, Purchase History, Photos (linked, app functionality); Product Interaction (not linked, analytics); no tracking |
| 2.1 — reviewer can reach paid features | ⚠️ | Submit the `production` EAS build (real paywall). Note in review notes: "Use a sandbox account to test subscriptions; sign-in is optional." |
| 1.4.1 — no medical claims | ✅ | Copy scanned: no treat / prevent / cure / diagnose wording; sharp pain → "stop and get it checked" |
| No weight-cut / dehydration / calorie advice | ✅ | No such copy; free text (camp note) shows the fixed message if it mentions it |
| Export compliance | ✅ | `ITSAppUsesNonExemptEncryption: false` (HTTPS only) |
| Pro unlocked off in the review build | ✅ | `production` EAS profile sets `EXPO_PUBLIC_PRO_UNLOCKED=false`; `scripts/releaseGuard.js` fails the build otherwise — never submit `testflight` |
| Bundle id | ✅ | `com.savinu.camp` (`src/app-identity.json`) — must match App Store Connect, RevenueCat and the Sign in with Apple service |
| Final icon | ⚠️ | `assets/icon.png` is a generated placeholder |
