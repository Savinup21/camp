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
`boxing,mma,bjj,muay thai,wrestling,kickboxing,strength,workout,planner,gym,fighter,fight camp,macros` (100)

No word repeats the name or subtitle (Apple already indexes those, so "sparring" and "lifting" are covered), no competitor names, no spaces after commas.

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

Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel any time in your App Store account settings.

Terms of Use: https://savinup21.github.io/camp-legal/terms.html
Privacy Policy: https://savinup21.github.io/camp-legal/privacy.html

General fitness guidance, not medical advice. Stop and see a professional if you're injured.
```

**Support URL:** `https://savinup21.github.io/camp-legal/support.html`
**Privacy Policy URL:** `https://savinup21.github.io/camp-legal/privacy.html`
**EULA / Terms:** add the hosted `docs/legal/terms.html` link to the description's last line, or use Apple's standard EULA plus a link.

## Review notes (paste into "App Review Information → Notes")
```
Thanks for reviewing Camp.

• No account is needed. All core features work signed out. Signing in is optional (it backs up data): Sign in with Apple, or Continue with Google — Apple is always offered alongside Google.
• To see Pro features during review, buy either plan with a sandbox account on the paywall (Settings → See Pro, or any gold Pro card). Yearly currently has an introductory offer: $19.99 paid up front for the first year, then $29.99/year. Restore purchases is in Settings and on the paywall.
• Account deletion: Settings → Delete account and data (type DELETE). It deletes all server data, revokes the Sign in with Apple token and Camp's Google access.
• Photo food estimate: on first use the app asks for explicit permission before a meal photo is sent to OpenAI (through our server) for an estimate. The photo isn't stored, and every estimate is editable before it's logged.
• Age: the app is for ages 13+ and stops onboarding for under-13s. Nutrition goals can't drive larger deficits in the 3 weeks before a fight. The app never gives weight-cut, dehydration or weigh-in advice and shows "talk to your coach" guidance.
• No HealthKit, no ads, no tracking. The only notifications are an optional local reminder on lifting days (off until the user turns it on).
```

## Screenshots
Two sizes, captured from the simulator or a device on a Pro-unlocked dev build. The "TestFlight — Pro unlocked" badge only shows in Settings, so keep Settings out of the shots.
- **6.9" / 6.7":** 1320 × 2868 or 1290 × 2796.
- **6.1":** 1179 × 2556.

| # | Screen | Caption (real app copy) |
|---|---|---|
| 1 | Week: boxer, hard sparring Tue/Thu/Sat, lifting placed between | Plans your lifting around your sparring. |
| 2 | Today: session card with its reason line | "Sparring tomorrow — keeping legs light today." |
| 3 | Today: daily check-in | A 10-second check-in adjusts today. |
| 4 | Logger mid-set, rest timer running | Every set saves the moment you log it. |
| 5 | Camp: countdown and phase timeline | Strength, then power, then a taper to your date. |
| 6 | Safety: age band in onboarding + the weight-cut line | No weight-cut advice. Safety limits by age. |

Shot 2 is the engine's `light_before_hard` reason (sport word from `HARD_WORD`): capture it live, don't type it. Shot 6 quotes the app: "Weight cutting is outside what this app does — talk to your coach or a medical professional."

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

## Custom product pages (per sport)
Same app and build; each page swaps the captions and gets its own link for that sport's videos and gym flyers.

| Page | First caption | Shot 2 reason line (as the app prints it) | Promotional text |
|---|---|---|---|
| MMA | Plans your lifting around your sparring. | Sparring tomorrow — keeping legs light today. | Lifting that fits around sparring, wrestling and pads. A 10-second check-in adjusts today. No weight-cut advice. |
| BJJ | Plans your lifting around your rolling. | Hard rolling tomorrow — keeping legs light today. | Lifting that fits around hard rolls. Grip and pulling stay fresh for class. No weight-cut advice. |
| Muay Thai | Plans your lifting around your sparring. | Sparring tomorrow — keeping legs light today. | Heavy legs land away from hard sparring. Builds toward your fight date. No weight-cut advice. |
| Wrestling | Plans your lifting around your wrestling. | Live wrestling tomorrow — keeping legs light today. | Lifting that fits around live goes and practice. Builds toward your match. No weight-cut advice. |
| Kickboxing | Plans your lifting around your sparring. | Sparring tomorrow — keeping legs light today. | Heavy days land away from hard sparring. A 10-second check-in adjusts today. No weight-cut advice. |

Search keywords per page (Search Ads): the sport's own words, e.g. BJJ `bjj,jiu jitsu,grappling,rolling,strength,gym`; wrestling `wrestling,wrestler,strength,gym,match`.
Trust points on every page: no weight-cut advice; safety limits by age; sharp pain → mobility only.

## Privacy answers vs the app
Launch prep collects nothing new: no waitlist, no marketing email, and the feedback board is a plain link with no SDK. `docs/PRIVACY_LABEL.md` and the privacy manifest in `app.config.ts` stand as they are. Re-check both if the email opt-in drafted in `docs/EMAILS.md` is ever built.

