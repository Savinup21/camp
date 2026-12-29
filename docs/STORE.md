# App Store listing: v1.0 — Camp: Lifting for Athletes

One app, one bundle id. Per-sport marketing runs through **custom product pages** (below) and per-sport social
accounts (`docs/SPORT_MARKETING.md`), never a second app (guideline 4.3(a)). Only claim what the build does today.

## Identity
- **App Store name:** `Camp: Lifting for Athletes` (26 of 30). The name is the most heavily weighted search field.
- **On-device display name:** `Camp` (unchanged, `src/app-identity.json`), so the home-screen label stays short.
- **If the name is taken in App Store Connect:** `CampFit: Lifting for Athletes` (29) or `Lifting for Athletes by Camp` (28). Both keep "Lifting for Athletes". Trademark checks are yours to run before launch.
- **Bundle id:** `com.savinu.camp` (it can't change after the first upload)
- **Version:** 1.0.0. The build number auto-increments in EAS.
- **Category:** Health & Fitness (primary), Sports (secondary).
- **Age rating:** 12+. The terms state a minimum age of 13, and onboarding blocks anyone who says they're under 13.

## Text fields — default page (all athletes)

**Subtitle (≤ 30):** `Strength around your fight week` (31 — too long; use) `Lifting around your sport week` (30)
Camp 2.0 positioning: *Your sport comes first. Your lifting follows.* Combat sports, boxing first.
Doesn't repeat "lifting" or "athletes" (already in the name; repeats add no ranking weight). The subtitle is the same on every page — custom product pages can't change it.

**Keywords (≤ 100), DRAFT:**
`strength,workout,training,planner,gym,weights,boxing,fight,sparring,conditioning,power` — Camp 2.0: boxing only until another sport is reviewed (`PRODUCTION_SPORTS = ['boxing']`).

- **Check volume with an ASO tool — every term.** No keyword-volume data was used to pick these.
- No word repeats the name (camp, lifting, athletes) or subtitle (plans, practice, games), no competitor or league names, no spaces after commas.
- Sport words are only the sports the app has a reviewed config for (`PRODUCTION_SPORTS`). Add a team sport's words (e.g. basketball, football, soccer) only when that sport is in the production list — not before.
- In App Store Connect, assign each sport's own keywords to its custom product page (table below).

**Promotional text (≤ 170):**
> Your sport comes first. Your lifting follows. Tell Camp when you spar and train; it organizes your strength work around it. No weight-cut advice.

**Description:**
```
Your sport comes first. Your lifting follows.

Camp organizes your strength training around your boxing schedule — sparring, pads, technical work. It's general fitness guidance: not an AI trainer, not medical advice, and not a replacement for a qualified coach.

BUILT TO KEEP YOU SAFE
No weight-cut advice, ever. Safety limits change with age (13–15, 16–17, 18+). Sharp pain means rest and a check by a qualified professional.

PLANNED AROUND YOUR WEEK
Tell Camp when you train and how hard — light technical, moderate, hard or sparring. Heavy lifting lands away from your hardest days, and every session says why it's there.

ONE TAP A DAY
A 10-second check-in reads how you feel. Tick off training (Done, Easier or Skipped) and today's session adjusts — or swap it, or make it shorter or longer.

BUILD TOWARD A DATE
Set a fight, competition or game date. Your lifting builds strength, then power, then tapers so you show up fresh — with a recovery week after.

LOG
One-handed logging with big buttons, rest timer, swaps and undo. Every set saves the moment you log it. Add sessions you did off-plan, edit past sessions, see your best lifts.

Camp Free: onboarding, your sport schedule, this week's plan around it, logging, custom workouts, check-ins and safety changes, basic history, offline use and backup.
Camp Pro ($4.99/month or $29.99/year, local prices shown in the app): ongoing adaptive scheduling, automatic replanning of the weeks ahead, fight preparation blocks, long-term progression and detailed training insights.

Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel any time in your App Store account settings.

Terms of Use: https://savinup21.github.io/camp-legal/terms.html
Privacy Policy: https://savinup21.github.io/camp-legal/privacy.html

General fitness guidance, not medical advice. Stop and see a professional if you're injured.
```
The description is not a ranking field: write it for people.

**Support URL:** `https://savinup21.github.io/camp-legal/support.html`
**Privacy Policy URL:** `https://savinup21.github.io/camp-legal/privacy.html`
**EULA / Terms:** the hosted `docs/legal/terms.html` link is in the description's last line.

> The hosted legal pages live in the separate `camp-legal` repo. `docs/legal/*.html` here was updated for the new name and all-sports wording: copy those files over and publish before submitting.

## Review notes (paste into "App Review Information → Notes")
```
Thanks for reviewing Camp: Lifting for Athletes.

• No account is needed to use the app: the free plan and the 7-day Pro trial preview work signed out. Buying a Pro subscription asks you to sign in first (Sign in with Apple, or Continue with Google — Apple is always offered alongside Google), because Pro is tied to the account: it follows you to a new phone and your plan and logs are backed up with it. Restore purchases works signed out.
• The first screen asks which sport you train (boxing in this version); the rest of the app uses that sport's words. Onboarding is seven short steps and never requires a purchase.
• To see Pro features during review, sign in with Apple on the paywall, then buy either plan with a sandbox account (Settings → See Pro, or any gold Pro card). Yearly has a 7-day free trial for new subscribers, then $29.99/year; monthly is $4.99. Restore purchases is in Settings and on the paywall.
• Account deletion: Settings → Delete account and data (type DELETE). It deletes all server data, revokes the Sign in with Apple token and Camp's Google access.
• Age: the app is for ages 13+ and stops onboarding for under-13s. The app has no nutrition or calorie features. It never gives weight-cut, dehydration or weigh-in advice and shows "talk to your coach" guidance.
• No HealthKit, no ads, no tracking. The only notifications are an optional local reminder on lifting days (off until the user turns it on).
```

## Screenshots — default page (Part 10a)
Search results show only the **first three** screenshots (no preview video), so they tell the whole story.
Captured from a Pro-unlocked dev build with the sport set to **Boxing** (Camp 2.0: boxing-first marketing, cyan accent).
The "TestFlight — Pro unlocked" badge only shows in Settings, so keep Settings out of the shots.

| # | Screen | Caption (real app copy) |
|---|---|---|
| 1 | **Week re-planning**: add a hard session on the Week tab; the lifting day moves and its reason line shows | Add a hard day. Your lifting moves around it. |
| 2 | **Check-in changing today**: check-in answered "Bit beat up"; Today shows the lighter session and "Bit beat up today — one less set and a little more in the tank." | A 10-second check-in adjusts today. |
| 3 | **Trust**: age band step + the weight-cut line, works offline | No weight-cut advice. Safety limits by age. Works offline. |
| 4 | Logger mid-set, rest timer running | Every set saves the moment you log it. |
| 5 | Camp tab: countdown and phase timeline toward a date | Strength, then power, then a taper to your date. |
| 6 | Today: training overview, up next, progress snapshot | What should I do today? Camp answers. |

- Shot 1's reason line comes from the engine (`heavy_before_hard` / `light_before_hard`): capture it live, don't type it.
- Shot 3 quotes the app: "Weight cutting is outside what this app does — talk to your coach or a medical professional." "Works offline" is true by design (offline-first) — **confirm it on a device in airplane mode before using the claim.**
- Real UI only, short captions in the coach voice, no medical or weight-loss claims, no "AI", no fake reviews, ratings or user counts.

Sizes: **6.9" / 6.7":** 1320 × 2868 or 1290 × 2796. **6.1":** 1179 × 2556.

## Custom product pages (one per production sport)
Same app and build; each page swaps screenshots and promotional text, gets its own link (the sport's social bio link) and its own assigned keywords. **The subtitle can't change per page** — it stays "Plans around practice & games". Only list a sport here once its config is reviewed and in `PRODUCTION_SPORTS`.

Boxing is the first custom page. Each page's 6-shot plan is the default plan above, captured with that sport picked (its words and accent); the table gives what changes.

| Page | Promotional text (≤ 170) | Shot 1 caption | Shot 1 reason line (as the app prints it) | Assigned keywords (check volume) |
|---|---|---|---|---|
| **Boxing** (first) | Plans your lifting around your sparring. Heavy days land away from hard sparring, and a 10-second check-in adjusts today. No weight-cut advice. | Plans your lifting around your sparring. | Sparring tomorrow — keeping legs light today. | boxing,boxer,sparring,strength,gym |
| MMA | Lifting that fits around sparring, wrestling and pads. A 10-second check-in adjusts today. No weight-cut advice. | Plans your lifting around your sparring. | Sparring tomorrow — keeping legs light today. | mma,fighter,strength,gym |
| BJJ | Lifting that fits around hard rolls. Grip and pulling stay fresh for class. No weight-cut advice. | Plans your lifting around your rolling. | Hard rolling tomorrow — keeping legs light today. | bjj,jiu jitsu,grappling,strength |
| Muay Thai | Heavy legs land away from hard sparring. Builds toward your fight date. No weight-cut advice. | Plans your lifting around your sparring. | Sparring tomorrow — keeping legs light today. | muay thai,kickboxing,strength,gym |
| Wrestling | Lifting that fits around live goes and practice. Builds toward your match. No weight-cut advice. | Plans your lifting around your wrestling. | Live wrestling tomorrow — keeping legs light today. | wrestling,wrestler,strength,match |
| Kickboxing | Heavy days land away from hard sparring. A 10-second check-in adjusts today. No weight-cut advice. | Plans your lifting around your sparring. | Sparring tomorrow — keeping legs light today. | kickboxing,strength,gym |

Trust points on every page: no weight-cut advice; safety limits by age (13–15, 16–17, 18+); sharp pain → rest and get it checked.
No league, team, school, athlete or brand names, logos or uniforms anywhere on a page (rule 12).

## After launch (Part 10a)
- **Product Page Optimization:** only once there is organic traffic. Up to three treatments on the default page; start with the order of the first three screenshots. Change one thing at a time.
- **New creative assets** (a header above the icon and screenshots, announced for fall 2026): check App Store Connect → your app → the product page editor for a new header asset slot. Claude can't log into App Store Connect, so this is yours to check.
- Compare App Store Connect page-level analytics (views per custom page) with in-app `sport_selected` counts by hand (`docs/LAUNCH_METRICS.md`). The app never reads which page someone came from.

## Icon and launch
- `assets/icon.png`: 1024 × 1024, no alpha. Replace it with the final art before submission.
- Launch screen: `assets/splash-icon.png` on `#0B0B0D`.

## Before you press Submit
- [ ] The name `Camp: Lifting for Athletes` is reserved in App Store Connect (else use a fallback above).
- [ ] `docs/DEVICE_TEST.md` passed on a TestFlight build.
- [ ] Legal pages republished from `docs/legal/` (new name and wording), and their URLs in `src/config.ts → LINKS`.
- [ ] App Store Connect privacy label filled from `docs/PRIVACY_LABEL.md`.
- [ ] In-app purchases attached to the version, with review screenshots of the paywall.
- [ ] Widget build: App Group `group.com.savinu.camp` exists on the Apple Developer account and EAS has signing for the CampWidget extension (bundle id derived by apple-targets from `com.savinu.camp`) (EAS syncs both on the first build — accept the prompts; set `APPLE_TEAM_ID` as an EAS env var to silence the prebuild warning).
- [ ] `20261226000000_saved_workout_split_day.sql` pushed BEFORE the build with the Workouts tab (otherwise saved_workouts sync stalls on split_day).
- [ ] `20261225000000_set_types_plan_style.sql` pushed BEFORE the build with the new session screen / "build my own" (otherwise logged_sets and profile sync stall on the new columns).
- [ ] `20261223000000_food_plates.sql` pushed BEFORE the build that adds Fuel plates (otherwise food sync stalls on the new columns), and the `food-photo` Edge Function redeployed (description-only estimates; v2 estimate: multi-angle, USDA cross-check — needs `FDC_API_KEY` set on the function, already used by `food-search`).
- [ ] Supabase migrations pushed: `20261219000000_sport_selected.sql`, `20261219010000_conversion_by_sport.sql`, `20261221000000_seasons.sql` (seasons table + cardio sport types). The app writes `seasons` rows as soon as a season sport sets dates; until the migration is pushed those rows wait in the local sync queue.
- [ ] Production build made with `eas build --profile production`; the release guard and the sport guard must pass.

## Sign-in to subscribe (risk)

Decision (2026-12-21): buying Pro requires Sign in with Apple or Google (`FEATURES.SIGN_IN_TO_SUBSCRIBE` in `src/config.ts`; `mustSignInToBuy` in `src/purchases/offerCopy.ts`).

- **App Review 5.1.1(v):** apps may not require sign-in for features that don't need an account. Our case: Pro is account-based (it syncs the plan, logs and entitlement across devices), and the free app and trial preview stay fully usable signed out. Say this in Review notes (done above). Reviewers still sometimes reject this; if they do, set `SIGN_IN_TO_SUBSCRIBE: false` and resubmit — the paywall goes back to buy-first, no other change.
- Restore purchases stays available signed out (guideline 3.1.1).
- Sign in with Apple is always offered next to Google (guideline 4.8).
- If sign-in isn't configured in a build (no Supabase keys), the gate is off, so local builds can still buy.

## Privacy answers vs the app
The all-sports work collects nothing new: the sport was already stored, and the new analytics events are first-party and carry no personal data. `docs/PRIVACY_LABEL.md` and the privacy manifest in `app.config.ts` stand as they are.
