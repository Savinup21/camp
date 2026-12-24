# Analytics (first-party only, §6.2)

## How events flow
1. `track(event, props)` writes to the local SQLite queue (`events_queue`).
2. The queue flushes to Supabase `public.events`:
   - batches, in order;
   - it stops at the first failure, and events stay queued while offline.

## What is collected and what isn't
- **Install id:** every event carries a random install id (`anon_id`).
- **User id:** `user_id` is set server-side (`auth.uid()`) only while signed in, and nulled on account deletion.
- **Not used:** third-party SDKs, IDFA, ATT, device fingerprinting.
- **Camp notes:** never part of any event.
- **Sport:** every event carries `sport` (the sport config id, e.g. `bjj`; from the onboarding pick, then the profile). Added by `track()`; an explicit `sport` prop wins. Not personal data: it's the same value the plan already stores.

## Events
The list lives in `src/analytics/queue.ts` (`EVENT_NAMES`). The server CHECK constraint must accept every name, and `__tests__/analytics/events.test.ts` fails if the two drift.

| Event | Props |
|---|---|
| `onboarding_step_viewed` | `step` |
| `onboarding_completed` | `sport, days, goal, split, camp` |
| `paywall_viewed` | `source`, `placement` (same value: where it opened — onboarding, week, today, settings, …; `source` kept for older views) |
| `trial_started` | `product`, `placement` |
| `purchase_completed` | `product`, `placement` |
| `plan_selected` | `product`, `placement` — the athlete switched plan on the paywall (yearly is pre-selected, so this fires on a change only) |
| `first_plan_viewed` | `sport, sessions, camp` — the first generated week is on screen (onboarding, after "Building your week") |
| `replan_gate_hit` | `where` (week / today) — the free week is over and the plan shows the Pro lock; once per screen visit |
| `restore_completed` | `pro` |
| `checkin_submitted` | `readiness, pain` (severity only — no body region) |
| `session_started` | `kind, phase` |
| `session_completed` | `kind, phase, durationMin, setsLogged` |
| `session_adjusted` | `reason` |
| `session_override_red` | `kind` |
| `exercise_swapped` | `from, to` |
| `set_undone` | — |
| `week_changed` | `type` (added / moved / removed / reset) |
| `camp_created` | `weeksOut`; `season: true` when a season sport sets season dates (weeksOut = weeks to the first game) |
| `camp_edited` | `weeksOut`; `season: true` for a season |
| `camp_ended` | `early`; `season: true` for a season |
| `deload_started` | `trigger` (scheduled / early) |
| `account_deleted` | `signedIn` |
| `nutrition_viewed` | `hasRange` |
| `food_logged` | `source` (usda / barcode / custom from search; photo / text / frequent / edit from the draft plate; relog from history), `meal`; `items` for a plate or relog |
| `free_week_ended` | — (once per install: Today first shows the Pro lock after week 1) |
| `sport_selected` | `sport` (config id), `source` (onboarding / settings). Onboarding: the sport they leave the first screen with. Settings: after they confirm the switch. |
| `food_photo_estimated` | `items`, `logged`, `text` (true = description only, no photo) — sent when an estimated plate is logged |
| `workout_custom_started` | `extra, backfill, from` |
| `session_edited` | `kind` |
| `training_logged` | `type, byRounds, burn` |
| `onboarding_prior_lifting` | `entered, days, heavyDays, legs, push, pull, full` (day counts by type) — "Do you lift already?" (diagnostic only) |
| `reveal_shown` | `hadPrior, shadowedBefore` (null without a prior schedule), `shadowedAfter, totalHard, case` |
| `reveal_interacted` | `skippedToEnd` (tapped "See Camp's week" before the 2.5 s auto-advance) |
| `week_shadow_viewed` | `conflicts, hardShadowed` |

## Revenue events
The `revenuecat-webhook` Edge Function stores RevenueCat lifecycle events in `public.revenue_events`, using the service role only. A trial converting to paid is a `RENEWAL` the app never sees, so trial-to-paid needs these.

## Views
All views are in `supabase/migrations/20261112000000_analytics_v1.sql`, revoked from API roles. Query them from the SQL editor.

| View | Definition |
|---|---|
| `retention_week3` | Users with ≥ 1 `session_completed` in days 14–20 after `onboarding_completed`, ÷ users who completed onboarding, by weekly cohort. `complete` = the cohort is old enough to judge. |
| `trial_to_paid` | Trials (`INITIAL_PURCHASE` + `TRIAL`) that later got a paid `RENEWAL` for the same product, by trial-start week and product. |
| `sessions_per_active_user` | `session_completed` events ÷ distinct users with ≥ 1 completed session, per week. |

### By sport (`20261219010000_conversion_by_sport.sql`)
Definitions are in the migration's header. `install sport` = the sport on the install's latest event that has one.
| View | Definition |
|---|---|
| `install_sport` | One row per install: its current sport. |
| `funnel_by_sport` | Started (in-app stand-in for a download) → onboarded → first plan viewed → activated → re-plan gate → paywall → trial → purchase, installs per step. |
| `active_days_by_sport` | Day 1 / 7 / 30 active after onboarding (any event on that UTC day), with the cohort old enough to count. |
| `paywall_by_placement_sport` | Paywall views, viewers, plan switches, trials and purchases by `placement` and sport. |
| `revenue_by_sport` | Revenue (RevenueCat `price_usd`) per started install and per paying user. **Signed-in subscribers only**: anonymous RevenueCat ids can't be joined to an install, so per-install revenue is a floor. Compare with App Store Connect proceeds. |

### Shadow timeline (`20261124000000_shadow_events.sql`)
| View | Definition |
|---|---|
| `reveal_first` | Each install's first `reveal_shown` with a prior schedule. |
| `reveal_shadowed_before` | Distribution of `shadowed_before` (hard sessions their current lifting shadows): athletes and % per value. |
| `reveal_premise` | Share of athletes arriving with zero conflicts. `premise_in_doubt` = true when that's the majority. If it is, the feature's premise is wrong — raise it, don't tune around it. |

## Setup
1. In the RevenueCat dashboard, set the webhook to `https://<project>.supabase.co/functions/v1/revenuecat-webhook`.
2. Give it an Authorization header value, and set the same value as the `REVENUECAT_WEBHOOK_AUTH` secret on the function.
