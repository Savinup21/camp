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

## Events
The list lives in `src/analytics/queue.ts` (`EVENT_NAMES`). The server CHECK constraint must accept every name, and `__tests__/analytics/events.test.ts` fails if the two drift.

| Event | Props |
|---|---|
| `onboarding_step_viewed` | `step` |
| `onboarding_completed` | `sport, days, goal, split, camp` |
| `paywall_viewed` | `source` |
| `trial_started` | `product` |
| `purchase_completed` | `product` |
| `restore_completed` | `pro` |
| `checkin_submitted` | `readiness, pain` (severity only — no body region) |
| `session_started` | `kind, phase` |
| `session_completed` | `kind, phase, durationMin, setsLogged` |
| `session_adjusted` | `reason` |
| `session_override_red` | `kind` |
| `exercise_swapped` | `from, to` |
| `set_undone` | — |
| `week_changed` | `type` (added / moved / removed / reset) |
| `camp_created` | `weeksOut` |
| `camp_edited` | `weeksOut` |
| `camp_ended` | `early` |
| `deload_started` | `trigger` (scheduled / early) |
| `account_deleted` | `signedIn` |
| `nutrition_viewed` | `hasRange` |
| `food_logged` | `source` (usda / photo / custom), `meal` |
| `free_week_ended` | — (once per install: Today first shows the Pro lock after week 1) |
| `food_photo_estimated` | `items, logged, edited` |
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

### Shadow timeline (`20261124000000_shadow_events.sql`)
| View | Definition |
|---|---|
| `reveal_first` | Each install's first `reveal_shown` with a prior schedule. |
| `reveal_shadowed_before` | Distribution of `shadowed_before` (hard sessions their current lifting shadows): athletes and % per value. |
| `reveal_premise` | Share of athletes arriving with zero conflicts. `premise_in_doubt` = true when that's the majority. If it is, the feature's premise is wrong — raise it, don't tune around it. |

## Setup
1. In the RevenueCat dashboard, set the webhook to `https://<project>.supabase.co/functions/v1/revenuecat-webhook`.
2. Give it an Authorization header value, and set the same value as the `REVENUECAT_WEBHOOK_AUTH` secret on the function.
