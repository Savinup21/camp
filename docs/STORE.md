# App Store listing: v1.0

## Identity
- **Name:** Camp
- **Bundle id:** `com.savinu.camp` (set in `src/app-identity.json`; it can't change after the first upload)
- **Version:** 1.0.0. The build number auto-increments in EAS.
- **Category:** Health & Fitness (primary), Sports (secondary).
- **Age rating:** 12+. The terms state a minimum age of 13, and onboarding blocks anyone who says they're under 13.

## Text fields (paste into App Store Connect)

**Subtitle (≤ 30):** `Lifting around your fight week` (30)

**Promotional text (≤ 170):**
> Your lifting knows what you did in the ring. Heavy days land away from hard sparring, and a 10-second check-in adjusts today.

**Keywords (≤ 100):**
`boxing,mma,bjj,muay thai,wrestling,kickboxing,sparring,strength,workout,planner,gym,macros,fighter`

**Description:**
```
Camp plans your strength training around your fight training.

PLANNED AROUND YOUR WEEK
Tell Camp when you train and how hard. Heavy lifting lands away from hard sparring, and the plan re-plans when your week changes.

ONE TAP A DAY
A 10-second check-in reads how you feel. Tick off training (Done, Easier or Skipped) and today's session adjusts — or swap it, or make it shorter or longer.

FIGHT CAMP
Set your fight date. Your lifting builds strength, then power, then tapers so you show up fresh — with a recovery week after.

FUEL
Log food by search, barcode or photo. See calories and macros sized to each day's training — more fuel on hard days.

LOG
One-handed logging with big buttons, rest timer, swaps and undo. Every set saves the moment you log it. Add sessions you did off-plan, edit past sessions, see your best lifts.

Free: your first week, check-ins, the logger, training log, food logging and your history.
Pro (subscription or 12-week Fight Pass): your plan every week, fight-camp mode, the fuel budget and goals, photo food estimates, progress charts.

General fitness guidance, not medical advice. Stop and see a professional if you're injured.
```

**Support URL:** `https://savinup21.github.io/camp-legal/`
**Privacy Policy URL:** `https://savinup21.github.io/camp-legal/privacy.html`
**EULA / Terms:** add the hosted `docs/legal/terms.html` link to the description's last line, or use Apple's standard EULA plus a link.

## Review notes (paste into "App Review Information → Notes")
```
Thanks for reviewing Camp.

• No account is needed. All core features work signed out. Sign in with Apple is optional (it backs up data) and is the only sign-in method.
• To see Pro features during review, use the sandbox purchase on the paywall (yearly has a 7-day free trial), or restore purchases.
• The Fight Pass is a non-renewing 12-week purchase. It asks for Sign in with Apple first so the pass can be restored on another device.
• Account deletion: Settings → Delete account and data (type DELETE). It deletes all server data and revokes the Sign in with Apple token.
• Photo food estimate: on first use the app asks for explicit permission before a meal photo is sent to OpenAI (through our server) for an estimate. The photo isn't stored, and every estimate is editable before it's logged.
• Age: the app is for ages 13+ and stops onboarding for under-13s. Nutrition goals can't drive larger deficits in the 3 weeks before a fight. The app never gives weight-cut, dehydration or weigh-in advice and shows "talk to your coach" guidance.
• No HealthKit, no push notifications, no ads, no tracking.
```

## Screenshots
Two sizes, captured from the simulator or a device on a Pro-unlocked dev build. The "TestFlight — Pro unlocked" badge only shows in Settings, so keep Settings out of the shots.
- **6.9" / 6.7":** 1320 × 2868 or 1290 × 2796.
- **6.1":** 1179 × 2556.

| # | Screen | Caption |
|---|---|---|
| 1 | Week (boxer, hard sparring Tue/Thu/Sat) | Heavy days land away from hard sparring |
| 2 | Today: check-in done, sparring ✓, today's lift | One tap a day: check in, tick off training, lift |
| 3 | Camp: countdown, phase timeline | Strength → power → taper to your date |
| 4 | Logger mid-set, rest timer | Built for one hand between rounds |
| 5 | Fuel: ring, macros, hard-day range | More fuel on hard sparring days |
| 6 | Log → Bests / lift chart | See every lift move |

Rules for the shots: real UI only, short captions in the coach voice, no medical or weight-loss claims, no "AI".

## Icon and launch
- `assets/icon.png`: 1024 × 1024, no alpha. Replace it with the final art before submission.
- Launch screen: `assets/splash-icon.png` on `#0B0B0D`.

## Before you press Submit
- [ ] `docs/DEVICE_TEST.md` passed on a TestFlight build.
- [ ] Privacy policy and terms hosted, and their URLs put in `src/config.ts → LINKS` (`privacy`, `terms`, `support`).
- [ ] App Store Connect privacy label filled from `docs/PRIVACY_LABEL.md`.
- [ ] In-app purchases attached to the version, with review screenshots of the paywall.
- [ ] Production build made with `eas build --profile production`; the release guard must pass.
