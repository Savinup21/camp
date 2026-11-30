# Camp (working name)

Lifting for combat-sport athletes, scheduled around fight training. iPhone only, iOS 17+.
Name lives in `src/app-identity.json`.

## Run

```bash
npm install
npm test                 # engine + db + sync + plan tests
npm run sample           # prints 3 sample weeks → __tests__/engine/__output__/sample-weeks.txt
npx expo start           # Expo Go: works offline; sign-in and purchases need a dev build
```

**Dev build** (needed for Sign in with Apple + real purchases):
```bash
npm i -g eas-cli && eas login
eas build --profile development --platform ios
```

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

- `npm test` — 291 Jest tests (engine, migrations, sync, state, purchases, analytics, release guard).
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
