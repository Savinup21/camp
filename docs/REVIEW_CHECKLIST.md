# App Store review checklist

Status as of Milestone 5. ✅ done in code · ⚠️ needs you (accounts / App Store Connect / legal) before submission.

## Brief §10

| Item | Status | Where |
|---|---|---|
| Health & fitness disclaimer visible | ✅ | Onboarding welcome (under the CTA), Settings › About — `DISCLAIMER` in `src/engine/safety.ts` |
| Sign in with Apple only, no other social login | ✅ | `src/auth/AuthProvider.tsx`; Apple's own button everywhere sign-in is offered (welcome, settings, paywall Fight Pass) |
| Account deletion in-app | ✅ | Settings › Delete account and data → `delete-account` (revokes Apple token, deletes user, cascades) + local wipe |
| Subscription disclosures on paywall | ✅ | `app/paywall.tsx`: price, period, trial terms, auto-renew text, cancel instructions, Terms + Privacy |
| Restore purchases | ✅ | Paywall + Settings |
| No dark patterns on cancel | ✅ | Close button + "Not now" always visible; "Manage subscription" link in Settings; no countdowns or fake discounts |
| Age rating 12+; Terms minimum age 13 | ⚠️ | App only offers age bands 13–15 / 16–17 / 18+. Set 12+ in App Store Connect; put "13+" in your Terms |
| No HealthKit | ✅ | Not installed (verified by grep) |
| Privacy manifest | ✅ | `app.config.ts › ios.privacyManifests` (no tracking; Fitness, Health, User ID, Purchase History, Product Interaction) |

## Other things reviewers check

| Item | Status | Notes |
|---|---|---|
| 3.1.2 — subscription details in the app *and* the store listing | ⚠️ | Add Terms of Use (EULA) + Privacy URLs to the App Store description / App Information |
| 3.1.1 — non-renewing Fight Pass restorable | ✅ | Sign-in required before purchase; expiry recomputed server-side on restore |
| 5.1.1(v) — revoke Sign in with Apple on deletion | ✅ / ⚠️ | Code done (`apple-link`, `delete-account`); you must set the `APPLE_*` function secrets |
| 5.1.1 — privacy policy linked in-app | ⚠️ | `LINKS.privacy` / `LINKS.terms` in `src/config.ts` are placeholders |
| App Privacy "nutrition label" in App Store Connect | ⚠️ | Match the manifest: Fitness, Health, User ID, Purchase History (linked, app functionality); Product Interaction (not linked, analytics); no tracking |
| 2.1 — reviewer can reach paid features | ⚠️ | Submit the `appstore` build (real paywall). Note in review notes: "Use a sandbox account to test subscriptions; sign-in is optional except for the Fight Pass." |
| 1.4.1 — no medical claims | ✅ | Copy scanned: no treat / prevent / cure / diagnose wording; sharp pain → "stop and get it checked" |
| No weight-cut / dehydration / calorie advice | ✅ | No such copy; free text (camp note) shows the fixed message if it mentions it |
| Export compliance | ✅ | `ITSAppUsesNonExemptEncryption: false` (HTTPS only) |
| `FREE_FOR_TESTERS` off in the review build | ✅ | Only the `appstore` EAS profile sets `EXPO_PUBLIC_FREE_FOR_TESTERS=0` — never submit `testflight` |
| Placeholder bundle id | ⚠️ | `src/app-identity.json › bundleIdentifier` |
| Final icon | ⚠️ | `assets/icon.png` is a generated placeholder |
