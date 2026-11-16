# App Store listing: v1.0

## Identity
- **Name:** Camp
- **Bundle id:** `com.savinu.camp` (set in `src/app-identity.json`; it can't change after the first upload)
- **Version:** 1.0.0. The build number auto-increments in EAS.
- **Category:** Health & Fitness (primary), Sports (secondary).
- **Age rating:** 12+. The terms state a minimum age of 13, and onboarding blocks anyone who says they're under 13.

## Text fields (paste into App Store Connect)

**Subtitle (≤ 30):** `Lifting around your sparring` (28)

**Promotional text (≤ 170):**
> Camp plans your lifting around your sparring. Heavy days land away from hard sessions, and a 10-second check-in adjusts today. No weight-cut advice.

**Keywords (≤ 100):**
`boxing,mma,bjj,muay thai,wrestling,kickboxing,sparring,strength,workout,planner,gym,macros,fighter`

**Description:**
```
Camp plans your lifting around your sparring — and your rolling, wrestling and pad work.

BUILT TO KEEP YOU SAFE
No weight-cut advice, ever. Safety limits change with age (13–15, 16–17, 18+). Sharp pain means mobility only.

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
Pro (monthly or yearly subscription): your plan every week, fight-camp mode, the fuel budget and goals, photo food estimates, progress charts.

General fitness guidance, not medical advice. Stop and see a professional if you're injured.
```

**Support URL:** `https://savinup21.github.io/camp-legal/`
**Privacy Policy URL:** `https://savinup21.github.io/camp-legal/privacy.html`
**EULA / Terms:** add the hosted `docs/legal/terms.html` link to the description's last line, or use Apple's standard EULA plus a link.

## Review notes (paste into "App Review Information → Notes")
```
Thanks for reviewing Camp.

• No account is needed. All core features work signed out. Signing in is optional (it backs up data): Sign in with Apple, or Continue with Google — Apple is always offered alongside Google.
• To see Pro features during review, use the sandbox purchase on the paywall (yearly has a 7-day free trial), or restore purchases.
• Account deletion: Settings → Delete account and data (type DELETE). It deletes all server data, revokes the Sign in with Apple token and Camp's Google access.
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

## Screenshots (captions)
1. **"Plans your lifting around your sparring."** — Week view: heavy day placed away from the hard sessions.
2. **A real reason line** — Today with the session card showing e.g. "Hard sparring tomorrow — heavy legs swapped out so you're fresh for it."
3. "A 10-second check-in adjusts today."
4. "Fight camp: strength → power → taper to your date."
5. "Fuel sized to your training."

## Custom product pages (per sport)
| Page | Subtitle | First caption |
|---|---|---|
| Boxing / Muay Thai / Kickboxing / MMA | Lifting around your sparring | Plans your lifting around your sparring. |
| BJJ | Lifting around your rolling | Plans your lifting around your rolling. |
| Wrestling | Lifting around your wrestling | Plans your lifting around your wrestling. |

Trust points on every page: no weight-cut advice; safety limits by age; sharp pain → mobility only.
