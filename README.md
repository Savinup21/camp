<p align="center">
  <img src="assets/icon.png" width="120" alt="Camp app icon" />
</p>

<h1 align="center">Camp: Lifting for Athletes</h1>

<p align="center"><b>Lifting for athletes, planned around practice, games and fights.</b><br/>
iPhone app · iOS 17+ · built with Expo / React Native</p>

<p align="center">
  <img src="docs/images/today.png" width="200" alt="Today: the session for the day" />
  <img src="docs/images/week.png" width="200" alt="Week: lifting placed around sport training" />
  <img src="docs/images/session.png" width="200" alt="Log: history and calendar" />
  <img src="docs/images/fuel.png" width="200" alt="Fuel: meal tracking" />
</p>

## The idea

Athletes lift to get better at their sport, but generic lifting apps ignore the thing that matters most to
them: **the sport comes first**. Heavy squats the day before hard sparring or a hard practice leave you flat, and
most programs are written as if the gym were the only training you do.

Camp starts from your sport week. You pick your sport (one config per sport in `src/sports`: its words, rules,
body-part emphasis, colours and event types), tell Camp which days you train and how hard, and it builds strength
sessions **around** them. Combat sports ship first; "Other sport" covers anyone else with generic words.

- **Protects your sport.** Every body part a session loads (legs, pressing, pulling, grip, neck) gets a
  recovery window before your hard sessions. If a lift doesn't fit, Camp lightens it or moves it and says why.
- **Adapts every day.** A daily check-in asks how hard today's training was and whether anything hurts.
  Sharp pain stops the exercise, sore areas get safe swaps, and red days become recovery.
- **Camp mode.** Enter a fight, competition or game date and the plan switches to a camp block with a taper,
  an event week and a recovery week after.
- **Your own workouts.** Build and save your own sessions, and (Pro) let the plan use them in your week.
- **Fuel.** Log food by search, barcode or a photo estimate, and track cardio.
- **Offline first.** Everything works without an account. Sign in (Apple or Google) only to back up and sync.

Free covers onboarding, the first week of the plan, check-ins, logging, My workouts and **every safety
adjustment**. Pro ($4.99/month or $29.99/year) unlocks weeks 2+, camp mode, lift charts, Hard intensity and more.

## Tech stack

| Layer | What |
|---|---|
| App | [Expo](https://expo.dev) SDK 58, React Native 0.88, TypeScript, Expo Router (file-based screens) |
| UI | Reanimated + Gesture Handler (motion), React Native SVG, Expo Haptics, SF Symbols (`expo-symbols`) |
| Plan engine | Pure TypeScript in `src/engine/`: no React, no I/O, fully unit-tested |
| Local data | SQLite (`expo-sqlite`) with versioned migrations; the app is offline-first |
| Backend | [Supabase](https://supabase.com): Postgres + row-level security, Auth (Sign in with Apple / Google), Edge Functions (Deno) |
| Sync | Custom two-way sync: upsert by id, newest `updated_at` wins, soft deletes |
| Payments | [RevenueCat](https://www.revenuecat.com) + App Store subscriptions |
| Food data | USDA FoodData Central search (via the `food-search` Edge Function) and Open Food Facts barcode lookup |
| AI in the app | OpenAI vision model for meal-photo calorie estimates via the `food-photo` Edge Function (Pro, opt-in) |
| Testing | Jest (833 tests, 100% coverage enforced on safety code), sql.js for DB tests, Maestro for end-to-end flows |
| Builds | EAS Build / EAS Submit, TestFlight |

## Setup

### Quick start (no accounts, no keys)

The app runs fully offline with no configuration. You need:

- **Node.js 20+** and npm
- An **iPhone** with the **Expo Go** app (App Store), on the same Wi-Fi as your computer.
  On a Mac you can use the iOS Simulator instead.

```bash
git clone https://github.com/Savinup21/camp.git
cd camp
npm install
npm test          # optional: runs the 833 tests
npx expo start    # scan the QR code with the iPhone Camera app to open it in Expo Go
```

Pro is unlocked in development (`EXPO_PUBLIC_PRO_UNLOCKED=true` by default in `.env.example`), so you can try every
feature. Without keys, sign-in and backup are hidden and the paywall says prices can't load. That's expected.

```bash
cp .env.example .env    # optional: fill in keys to turn on sign-in, sync and purchases
npm run sample          # prints 3 sample weeks the engine generates → __tests__/engine/__output__/sample-weeks.txt
npm run typecheck
```

### Full setup (sign-in, sync, purchases)

Sign in with Apple, Google sign-in and real purchases need a **dev build** instead of Expo Go, plus your own
Supabase project and RevenueCat app:

```bash
npm i -g eas-cli && eas login
eas build --profile development --platform ios   # install it on your iPhone, then run: npx expo start
```

Then follow [Configuration](#configuration), [Supabase](#supabase) and
[RevenueCat + App Store Connect](#revenuecat--app-store-connect) below.

## Problems and struggles

- **Placing lifts around fight training.** The first version only protected the legs: no heavy squats right
  before sparring. Testing real weeks showed that wasn't enough. A heavy bench day before boxing or heavy pulls
  before a BJJ roll hurt just as much. The engine was rebuilt around **fatigue groups** (legs, press, pull, grip,
  neck) with a separate protection window for each group and each sport. The hard part was what to do when there's
  no clean slot. Silently dropping work felt wrong, so Camp now lightens the blocked group and tells you why.
  Athletes with four or more hard fight sessions a week sometimes get no heavy legs at all, and the app says so
  instead of hiding it.
- **Offline-first sync.** Everything lives in SQLite on the phone and syncs to Supabase when you're signed in.
  Backup stops at the first row the server rejects, so a single mismatch could break every later backup. For
  example, the server capped calories at 10,000 per entry, but a 2 kg portion of a dense food goes past that, and a
  table that existed in the app but not yet on the server failed the whole sync. Tests now tie every server rule to
  what the app can store, and the release checklist says to push migrations before any build that uses them.
- **Migrating real user data.** Changing the local database from the MVP shape to v1.0 meant moving rows between
  tables on people's phones. The migration copies everything, checks the row counts, and rolls the whole thing back
  if anything doesn't match. A test runs it against an MVP-shaped database.
- **"Bought but still locked."** Purchases went through but the app stayed locked. The cause was a dashboard
  setting, not the code: the RevenueCat entitlement identifier wasn't `pro`, which is what the app and server check.
- **Safety rules you can trust.** Pain handling, red days and fight-week rules must never break, so the safety,
  readiness and camp code has **100% test coverage enforced** (`npm run coverage` fails below it), and a release guard blocks a production
  build that has Pro unlocked or points at staging keys.
- **Developing for iPhone on Windows.** There's no iOS Simulator on Windows, so all UI testing happened on a real
  phone through Expo Go and EAS dev builds.

## AI disclosure

- **Building the app:** I designed Camp and made the product decisions: the training model, what's free vs Pro,
  the safety rules and the screens. The code was written roughly **50/50** between me and **Claude Code**
  (Anthropic's AI coding assistant), which helped with features, tests, debugging and documentation. I reviewed
  and tested what it produced, on my own phone. Commits made in Claude Code sessions are tagged with a
  `Claude-Session:` line.
- **Inside the app:** the meal-photo feature sends a photo (with your consent) to an **OpenAI** vision model
  through a Supabase Edge Function to estimate what's on the plate. The photo isn't stored. You confirm the photo and
  your description before anything is sent. It's opt-in and Pro-only.
- **Not AI:** the training plan itself is generated by Camp's own rule-based engine (`src/engine/`), not by an
  AI model. The same inputs always give the same plan, and every adjustment comes with a reason.

---

# Developer reference

## Configuration

Copy `.env.example` → `.env`. Every key is optional; without them the app is fully offline,
sign-in/backup is hidden and the paywall says prices can't load (prices only ever come from RevenueCat).
`EXPO_PUBLIC_PRO_UNLOCKED=true` unlocks Pro (development / TestFlight only — shows a "TestFlight — Pro unlocked" badge in Settings).

## Supabase

1. Create **two** projects: staging (TestFlight) and production. On each, run every file in `supabase/migrations/`
   in filename order (`supabase db push`).
2. Auth → Providers → **Apple**: enable; add the bundle id to *Client IDs*.
   **Google (optional, D20):** in Google Cloud create an OAuth consent screen + two OAuth clients — *iOS* (bundle id
   `com.savinu.camp`) and *Web application*. Supabase → Auth → Providers → **Google**: enable, paste the Web client id +
   secret, add the iOS client id under *Authorized Client IDs*, turn on *Skip nonce check*. Then set
   `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (`.env` + EAS env) and rebuild — the button
   and the native URL scheme only appear once both are set.
3. Edge Functions + secrets (per project):
   ```bash
   supabase functions deploy apple-link
   supabase functions deploy delete-account
   supabase functions deploy sync-fight-pass
   supabase functions deploy revenuecat-webhook   # verify_jwt = false (supabase/config.toml)
   supabase functions deploy food-search          # USDA FoodData Central proxy (Nutrition)
   supabase functions deploy food-photo           # OpenAI photo estimate (D8)
   supabase secrets set APPLE_TEAM_ID=... APPLE_CLIENT_ID=<bundle id> APPLE_KEY_ID=... APPLE_PRIVATE_KEY="$(cat AuthKey_XXXX.p8)"
   supabase secrets set REVENUECAT_SECRET_KEY=sk_... REVENUECAT_WEBHOOK_AUTH=<long random string>
   supabase secrets set FDC_API_KEY=<api.data.gov key>   # local runs read supabase/functions/.env (git-ignored)
   supabase secrets set OPENAI_API_KEY=sk-...  # optional: OPENAI_MODEL (default gpt-5.6-terra), OPENAI_FALLBACK_MODEL (gpt-5.6-luna)
   supabase secrets set PHOTO_PRO_BYPASS=true  # STAGING project only — TestFlight has Pro unlocked without a purchase
   ```
4. Metrics (SQL editor): `retention_week3`, `trial_to_paid`, `sessions_per_active_user` — see docs/ANALYTICS.md.

Synced (upsert by id, newest `updated_at` wins, exact tie keeps the server's copy; soft deletes): `profile`,
`sport_sessions`, `week_overrides` (one-week move/add/drop), `camps`, `check_ins`, `planned_sessions`,
`planned_exercises`, `session_runs`, `logged_sets`, `nutrition_goal`, `cardio_entries`, `day_choices`, `food_entries`,
`saved_workouts` (My workouts). The list is `SYNC_TABLES` in `src/sync/engine.ts`. Every one needs its server
migration **before** an app build that syncs it ships, because one missing table fails the whole backup.
**Never synced:** `camp_notes` ("How did it go?"), `kv`, `events_queue`, `sync_state`, `food_cache`, `food_search_cache`.

## Local data (SQLite)

Migrations: `src/db/schema.ts` (v1–v3 SQL) + `src/db/migrations/v4.ts` (MVP → v1.0). v4 copies every row into the
new tables, checks counts, and only then drops `sport_overrides`, `workout_sessions` and `camps.reflection`; any
mismatch rolls the whole thing back. Proven by `__tests__/db/migration.test.ts` against an MVP-shaped database.

## RevenueCat + App Store Connect

- App Store Connect products (one subscription group, "Camp Pro"): `camp_pro_monthly` ($4.99/mo auto-renew),
  `camp_pro_yearly` ($29.99/yr; intro offer per docs/STORE_SETUP.md). No Fight Pass (removed, D23).
- RevenueCat: entitlement `pro` attached to both; a *current* offering with the monthly and annual packages.
- App user id = Supabase user id (`Purchases.logIn` on sign-in). Sign-in is optional; Restore purchases works
  through the Apple ID either way.
- Server: `food-photo` checks Pro via RevenueCat's REST API → needs the `REVENUECAT_SECRET_KEY` secret.

## Free vs Pro

Free: onboarding, the plan's first week, check-ins, logger — **and every safety adjustment** (sharp pain → stop,
pain-area swaps, red-day recovery, protecting fight training when lifting first or after a hard session).
Free also: **My workouts**: build, save and start your own workouts any day (Log tab → My workouts, or
"Save as workout" on a finished session).
Pro: weeks 2+, camp mode, amber (fine-tuning) adjustments, lift charts, **Hard** intensity, **Every week / Never**
exercise lists, and letting the plan use your saved workouts. Week 1 gets all of it. If Pro lapses, the settings and
lists are kept and the plan just ignores them.

## Training model

- Weekly schedule = **which days** you do fight training. How hard it was is asked in the daily check-in
  (no / lifting first / lifting after → how hard), because many gyms decide that on the day.
- **2–6 lifting days.** 4+ is an override: extra days are strength-endurance/recovery; heavy legs stay ≤ 2/week.
- **Goal** (fight performance / strength / size / power) sets reps, sets and the session mix.
  **Split** (full body / upper-lower / push-pull-legs / auto) sets each day's focus. Leg days are placed like heavy days.
- A **fight camp overrides goal and split** until the post-fight recovery week ends.
- **Hard** (Pro, not for 13–15): closer to failure, +1 set on main lifts, up to 2 extra accessories, shorter
  accessory rest, double load steps. Off on recovery days, deload weeks, taper and fight week. Neck work and timed
  holds are never pushed. Age and new-lifter limits still apply.
- **Every week / Never** (Pro): each Every week lift is placed once a calendar week when it's safe (heavy leg lifts
  only on days that already have heavy legs; never extra volume in deload, taper or fight week). The session says why
  one is skipped. Never lifts are not picked; a safety swap may still use one, and says so.
- **Saved workouts in the plan** (Pro, per workout "Let the plan use this"): a regular session of the same kind
  (legs, upper, push, pull, full body A/B) is replaced by your workout as built and never trimmed. Several matches
  rotate week to week. Taper and fight week use Camp's own sessions. Progression, deloads, fight-training protection
  and every safety swap still apply. Hard only lowers RIR (and adds a main set if it fits).

## Account deletion

Settings → *Delete account and data*: revokes Sign in with Apple, deletes the Supabase user (all rows cascade)
and wipes the device. The Apple refresh token is captured at sign-in by `apple-link` and stored server-side only.
Needs these function secrets (Apple Developer → Keys → a key with *Sign in with Apple* enabled):

```bash
supabase functions deploy apple-link
supabase secrets set APPLE_TEAM_ID=XXXXXXXXXX APPLE_KEY_ID=XXXXXXXXXX APPLE_CLIENT_ID=com.savinu.camp \
  APPLE_PRIVATE_KEY="$(cat AuthKey_XXXXXXXXXX.p8)"
```

## Builds

| EAS profile | Pro | Backend | Use |
|---|---|---|---|
| `development` | unlocked | EAS env "development" | dev client on your phone |
| `testflight` | unlocked | staging Supabase + RevenueCat sandbox (EAS env "preview") | TestFlight testers |
| `production` | real paywall | production Supabase + RevenueCat (EAS env "production") | **the only build you submit** |

**Release guard:** `scripts/releaseGuard.js` runs in `app.config.ts` and as the `eas-build-pre-install` hook. A
`production` build fails if `EXPO_PUBLIC_PRO_UNLOCKED` is true, `EXPO_PUBLIC_APP_ENV` isn't `production`, a URL/key
looks like staging/sandbox (set `STAGING_SUPABASE_REF` in the production EAS env to catch the staging project by ref),
or the RevenueCat key isn't an `appl_…` key. Test it: `EAS_BUILD_PROFILE=production node scripts/check-release-env.js`.

## Tests

- `npm test` — 833 Jest tests (engine, migrations, sync, state, purchases, analytics, release guard).
  `npm run coverage` enforces 100% on safety / readiness / camp.
- `npm run e2e` — Maestro suite in `.maestro/` (7 flows from §7) against a simulator build:
  `maestro test .maestro -e APP_ID=<bundle id>`. Camp flow needs a Pro-unlocked build.
- Performance: `__tests__/engine/perf.test.ts` (two-week regeneration, worst case, < 100 ms).

Docs: `docs/AUDIT.md`, `docs/ANALYTICS.md`, `docs/PRIVACY_LABEL.md`, `docs/STORE.md`.

Placeholder icon: `node scripts/make-icon.js` regenerates `assets/icon.png` + `assets/splash-icon.png`.

## Layout

```
app/            Expo Router screens
src/engine/     pure plan engine (no React, no I/O) — fully unit-tested
src/db/         SQLite schema, migrations, repositories
src/sync/       sync engine (pure) + Supabase adapter + background runner
src/purchases/  RevenueCat wrapper + Pro provider
src/analytics/  track() → local queue → Supabase `events`
src/auth/       Sign in with Apple
src/ui/         components + the one theme file
supabase/       migration + edge functions
```
