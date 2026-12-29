# Camp — v1.0 audit (Milestone 0)

> **Note (2026-12-21, all-sports shift):** decision log entries below are history and keep the words used at the time. Camp now serves every sport (`src/sports`); current product wording is in `docs/SPEC.md`.


Audit of the repo as it stands on 2026-11-09 against the v1.0 brief. No code was changed for this audit.

Baseline: typecheck clean · 191 Jest tests passing · iOS bundle builds · expo-doctor 20/20.
**Not yet verified anywhere:** a real device run, a live Supabase project, RevenueCat, App Store Connect.

> ⚠️ **Read §0 first.** The v1.0 brief reverses several product decisions you made in the last round of
> feedback (days-only schedule, "lifting first/after" check-in, push/pull/legs, goal names). I need you to pick
> which wins before Milestone 1 — everything else in this audit assumes the brief.

---

## 0. Decisions needed before Milestone 1

| # | v1.0 brief says | Current repo (your latest feedback) | My recommendation |
|---|---|---|---|
| D1 | Training days: 7-day grid, **intensity + am/pm per session**, multiple per day (§3.1) | **Days only** (toggle a day; intensity unknown) | Brief, *with* a "Varies" intensity so gyms like yours still work: tap = add (defaults to Varies), second tap sets intensity. Keeps placement smart and your use case covered. |
| D2 | Check-in: **"Hard training in the last 24h?"** prefilled from schedule (§3.2) | "Sport training today? No / Lifting first / Lifting after" → "How hard?" | Brief's question **plus** one row: "Training later today or tomorrow?" — needed anyway for §4.7's "sport training" rule, which has no input in the brief's check-in. |
| D3 | "Never schedule lifting before hard training on the same day" (§4.2) | Lifting first is allowed; heavy legs swapped out | Keep allowing it (your call last round) but say so; engine still never *plans* it before marked-hard training. |
| D4 | Goals: strength, power, size, **all_round** (§4.3) | fight, strength, size, power | Rename `fight` → `all_round` (same behaviour). Migration maps stored values. |
| D5 | Splits: fixed table by days (full A/B, A/B/C, U/L, U/L/P/U/L-light, +recovery). **No push/pull/legs.** (§4.3) | full, upper/lower, PPL, auto | Brief's table as the recommendation; keep PPL as a user override? Brief only says "user can override the recommended split" without listing options. Need you to say if PPL stays. |
| D6 | Pro gates **check-in adjustments** (§6.1) | Safety adjustments (sharp pain, pain swaps, red day, protecting sport training) are free; amber is Pro | Keep safety free. Gating "stop on sharp pain" behind a paywall conflicts with §1 ("safety overrides every other rule"). |
| D7 | Pro gates **one-week changes** and **progression suggestions** (§6.1) | Both free | Fine to gate; note a free user then can't fix a week where sparring moved — the plan may put heavy legs before hard sparring. Recommend keeping one-week changes free for that reason. |

Also: the brief's last sentence is cut off ("Say so ins…"). I'm reading it as "say so instead of guessing".

### Decisions (2026-11-09): "use my recommendations"

- **D1** Grid with intensity + am/pm, multiple per day, plus a **`varies`** intensity (default for a new tap).
- **D2** Check-in: "Hard training in the last 24h?" (prefilled) **+** "Hard training later today or tomorrow?" (prefilled).
- **D3** Lifting before training stays allowed; the engine never *plans* lifting before marked-hard training.
- **D4** `fight` → `all_round`.
- **D5** Push/pull/legs kept as a user **override** of the recommended split.
- **D6** Safety adjustments stay free (sharp pain, pain swaps, red day, hard-training-soon). Amber fine-tuning is Pro.
- **D7** One-week changes stay free.

### Decisions (2026-11-09): Nutrition + "Premium" tab — hard-rule amendments

These replace the matching v1 hard rules (§1) and out-of-scope list.

- **D8** ~~"Deterministic engine… No LLM calls anywhere."~~ → **"Deterministic engine: same inputs + same date → identical plan. No LLM in the plan engine. The only LLM call in the app is the optional food-photo estimate (OpenAI, via a server function; signed-in Pro only; the athlete confirms every estimate; the model's free text is never shown)."**
- **D9** Nutrition is **in scope** (removed from the out-of-scope list).
- **D10** ~~"No dehydration, weigh-in, or calorie guidance."~~ → **"Calorie and macro tracking with training-based ranges is allowed (ranges only scale up with training; one body-weight number, no weight history). Never deficit, weight-cut, dehydration or weigh-in advice."** Free-text food notes still get the static weight-cut message.
- Nutrition is all Pro; under-18s get the same Nutrition as adults (your call — OpenAI's terms for 13–17 to be checked before launch).
- The Camp tab becomes **Premium**, holding Camp and Nutrition.

---

## 1. Screens: what exists vs the brief

✅ matches · 🟡 partial · ❌ missing · ↔ conflicts

### 1.1 Onboarding (`app/(onboarding)/*`) — 9 screens today

| Brief | Status | Notes |
|---|---|---|
| Progress bar, back nav | ✅ | `src/ui/OnboardingFrame.tsx` |
| State saved after every screen, resume after kill | ❌ | Draft lives in React state (`src/state/onboarding.tsx`); killing the app restarts onboarding. |
| 1 Welcome: promise, disclaimer, Get started, Sign in with Apple restore | 🟡 | All present. Restore pulls backup and skips to Today; does **not** explicitly re-check purchases (ProProvider refreshes on user change, which covers it indirectly). |
| 2 Sport | ✅ | |
| 3 Training days grid with intensity + am/pm, multiple/day | ↔ | Days-only toggles (see D1). Older ScheduleEditor with intensity/am/pm existed in M2–M4 and was replaced. |
| 4 Experience + age, "So we can keep the plan right for you", **under 13 → block** | 🟡 | No "Under 13" option at all → no block message. |
| 5 Goal + split, split **recommended from goal + days with a one-line reason** | ↔ | Goal + split screen exists, but the split comes before lifting days are chosen, so it can't be recommended from days. Needs reordering or a recommendation shown on the days screen. |
| 6 Equipment: Full gym + **Bodyweight only** shortcuts | 🟡 | Full gym ✅; no explicit "Bodyweight only" chip (CTA reads "Bodyweight only" when nothing is picked). |
| 7 Days (2–6), length, start date, units; **engine-computed conflict preview** | 🟡 | All fields ✅. Warning is generic copy (`src/ui/liftingDays.ts`), not "what the engine will do". |
| 8 Fight date + type, "No fight booked" | ✅ | "Not yet" label → rename. |
| 9 Building → real week → one-time paywall; dismiss → Today free | ✅ | `flags.queuePaywall()` is in-memory: if the app is killed between saving and Today, the paywall never shows. Brief says one-time — needs persisting. |

### 1.2 Today (`app/(tabs)/today.tsx`, `src/ui/CheckInCard.tsx`)

| Brief | Status | Notes |
|---|---|---|
| Check-in once per day, editable **until session starts** | 🟡 | Once per day ✅; editable at any time (edits after start don't affect the started session, with a note). |
| Hard training last 24h (prefilled, correctable) | ↔ | See D2. |
| Soreness / energy as big tappable numbers | ✅ | 1–5 segmented, 56pt. |
| Pain → region + mild/sharp | ✅ | |
| Session + one-line reason / rest day + reason | ✅ | Reason strings come from `src/engine/copy.ts` + `schedule.ts` — not reason **codes** (see §2). |
| Red → recovery + "Do the original anyway" + confirmation sheet + `session_override_red` | 🟡 | Uses `Alert`, copy differs from brief, event not logged. |
| Sharp pain: rest + qualified-assessment message, no exercises, no override (Camp 2.0) | ✅ | |
| Resume card | ✅ | |

### 1.3 Logger (`app/session/[id].tsx`, `src/ui/logger/*`)

| Brief | Status | Notes |
|---|---|---|
| One exercise at a time, ≥56pt targets | ✅ | Stepper buttons 56pt; main CTA 56pt. Secondary row buttons are 44pt — below brief's 56pt. |
| Prefilled targets, suggested load / "Pick a weight…" hint, target RIR | ✅ | |
| RIR picker 0–4+ | ✅ | |
| Rest timer: stored end timestamp, background-safe, **haptic + sound**, **+30s**, skip | 🟡 | End timestamp ✅ but only in component state (lost if the app is killed); haptic ✅, **no sound**; +15s not +30s. |
| Swap: 3 alternatives, same pattern, equipment, age, **today's pain region**; keeps sets/reps/RIR | 🟡 | Pain region not passed to `alternatives()`; dose-based exercises take their own reps instead of the slot's. |
| Undo last set (soft delete, survives restart) | ✅ | |
| Immediate save, crash/force-quit resume on right exercise | ✅ | Opens on first exercise with open sets. |
| Summary: duration, sets, top sets, **PRs**, **next session's reason** | 🟡 | No PRs, no next-session line. |
| Finish early → remaining marked skipped | ❌ | "Finish" ends the session; nothing records skipped exercises. |

### 1.4 Week (`app/(tabs)/week.tsx`, `src/ui/WeekView.tsx`, `app/week-edit.tsx`)

| Brief | Status | Notes |
|---|---|---|
| 7-day view, sport + lifting, reason per lifting day | ✅ | |
| One-week move/add/drop, rebuild **remaining unstarted** days, **show what changed** | 🟡 | Move/add/drop ✅; whole week regenerates (including past days); no diff message. |
| "Change my usual week" link | ❌ | |
| Past days show what was **actually done**; logged sessions never change | ↔ | Past days show the *regenerated* plan; only completed sessions get a ✓. Violates §1 "logged history is immutable". |

### 1.5 Camp (`app/(tabs)/camp.tsx`, `app/camp-edit.tsx`, `src/ui/PhaseTimeline.tsx`)

| Brief | Status | Notes |
|---|---|---|
| Countdown, phase + one-sentence purpose | ✅ | |
| Timeline with **week markers** + you-are-here | 🟡 | No week markers. |
| Edit recomputes from today; history untouched | 🟡 | Recomputes ✅; history not protected (see 1.4). |
| End early → **straight to recovery week** | ↔ | End = camp inactive; no recovery week. |
| Recovery week, then normal plan; private note; "Only on this phone" | 🟡 | Note stored in `camps.reflection` (excluded from sync) — brief wants a `camp_notes` table. Copy differs. |
| One active camp; **past camps listed** | 🟡 | One active ✅; no past-camps list. |

### 1.6 Log (`app/(tabs)/log.tsx`, `app/exercise/[id].tsx`, `src/ui/TopSetChart.tsx`)

| Brief | Status | Notes |
|---|---|---|
| Sessions newest first: kind, phase, duration, **adjustments applied** | 🟡 | No phase or adjustments shown. |
| Tap session → every set | 🟡 | Opens summary (top set per exercise), not every set. |
| Per-lift **line** chart, **e1RM line for 18+**, empty state < 2 points | 🟡 | Bar chart; e1RM as text in the table; empty state at 0 points. |

### 1.7 Settings (`app/settings.tsx`)

| Brief | Status |
|---|---|
| Signed in/out ✅ · **Apple email** ❌ · last backup ✅ · **Back up now** ❌ · **plain-language sync error** ❌ |
| Pro: plan ✅ · **renewal date** ❌ · **Fight Pass days left** 🟡 (shows date) · Restore ✅ · Manage subscription ✅ |
| Every profile field ✅ (incl. goal, split, days) · **"This rebuilds your plan from today. Your history stays."** ❌ |
| Weekly schedule editor ✅ (days-only) |
| Privacy ✅ · Terms ✅ · **Support email** ❌ · Disclaimer ✅ |
| Delete account: **typed "DELETE"** ❌ (Alert) · revoke + delete ✅ · wipe local ✅ · **secure storage** n/a (none used) · RC logOut ✅ · **back to Welcome** ✅ · subscription note ✅ (**button** ❌) · signed-out wipe ✅ |
| **"TestFlight — Pro unlocked" badge** 🟡 (text line, not a badge) |

---

## 2. Engine modules vs the brief (`src/engine`)

| Brief | Module today | Status / gap |
|---|---|---|
| `generatePlan({…, fromDate, horizonDays})` | `week.ts › generateWeek({weekStart})` | ↔ Different API; no `weekOverrides` op list (override = replacement schedule), no `sessions`/`checkIns` inputs. |
| Regenerate only dates ≥ today with no logged sets | — | ❌ Engine regenerates whole weeks; app shows regenerated past days. |
| `adjustForCheckIn` | `readiness.ts › adjustToday` | 🟡 Rename; logic largely matches §4.7. |
| `campTimeline(camp, today): PhaseBlock[]` | `camp.ts › phaseTimeline` | 🟡 Rename; add week markers + recovery block. |
| `recommendSplit(goal, days)` | `schedule.ts › resolveSplit` | ↔ Different table (see D5); no reason code. |
| **Reason codes → `reasons.ts`**, UI never invents copy | `copy.ts`, sentences built in `schedule.ts`/`readiness.ts`/`safety.ts` | ↔ Engine stores sentences, not codes. Some UI copy is written in screens (e.g. Today's locked card, CheckInCard notes). Needs a reason-code refactor + "every code has copy" test. |
| Placement rules §4.2 | `schedule.ts` | 🟡 Rest > technical > moderate ✅; heavy-leg rules ✅; 48h incl. Sun→Mon wrap ✅; brute force + tie-break ✅; conflict downgrade ✅. **Gaps:** "share a day with hard only if days > other days" is a soft score, not a rule; am/pm "never before hard" not modelled; 5+ hard days currently *caps the count* at 2–3 days instead of keeping days and lightening all but 2. |
| Splits/goals §4.3 | `schedule.ts`, `templates.ts` | ↔ See D4/D5. No `lower_light`, no power-biased full-body C. |
| Session kinds: full_body, upper, lower, power, lower_light, strength_endurance, recovery | `SessionKind` = strength/power/strength_endurance/recovery + `focus` | ↔ Needs a kind remap (stored history uses old kinds — migration §4). |
| Time-fit by sets × (work + rest), trim accessories first | `templates.ts SLOT_COUNT` | ❌ Slot counts only; no `timePerSetSec`. |
| Jump contacts ≤40 / ≤30 | `safety.ts` | ✅ |
| Main lift 4-week block, accessories rotate | `week.ts` rotation | ✅ |
| Filter by equipment, age, pain region | `select.ts` | ✅ |
| ~60 exercises with `timePerSetSec`, `alternatives` | `exercises.ts` (58) | 🟡 Missing: back squat, hip thrust, inverted row, face pull / band pull-apart, ab wheel, lateral bound, incline + deficit push-up, `core_anti_extension` pattern, `timePerSetSec` field. |
| Camp §4.6 | `camp.ts` | ✅ Phases, compression, new lifters skip max_strength. ❌ explicit `recovery` phase (today: post-event flag + `general`). |
| Check-in §4.7 | `readiness.ts` | ✅ score/green/amber/red/pain/sharp. 🟡 "sport training later today or tomorrow" — implemented as lift-first / after-hard; brief's trigger has no input (D2). |
| Progression §4.8 | `progression.ts` | 🟡 Double progression ✅, −7.5% ✅, e1RM 18+ ✅. ❌ dumbbell "next pair" step; ❌ **deloads** (scheduled every 4th week, early on 3+ amber/red in 7 days). |
| Safety §4.9 | `safety.ts` | ✅ every limit incl. 13–15 neck/jumps, 16–17, new lifters, 2 heavy/week, 5-day/3-day event rules. 🟡 Combination tests exist for some combos, not the brief's example (13–15 + new + camp 3 weeks out). |
| Determinism | all | ✅ snapshot tests |

### 2.1 Test coverage of `src/engine` (Jest, 191 tests)

| File | Stmts | Branch | Notes |
|---|---|---|---|
| camp.ts | 100 | **97.05** | brief requires 100 branch (line 24) |
| readiness.ts | 97.26 | **96.07** | brief requires 100 branch (line 80) |
| safety.ts | 99.22 | **93.25** | brief requires 100 branch (lines 60, 77, 79, 95, 184, 212) |
| schedule.ts | 100 | 100 | |
| sessions.ts | 100 | 98.13 | |
| progression.ts | 100 | 95.91 | |
| others | 100 | 87.5–100 | format.ts 87.5 |
| **All engine** | **99.64** | **97.19** | |

`src/db` and `src/sync` are tested via sql.js (14 tests) but aren't in the coverage report. No UI/E2E tests exist (no Maestro).

---

## 3. Current SQLite schema (on device)

Migrations live in `src/db/schema.ts › MIGRATIONS`, applied by `PRAGMA user_version`.

**v1 (initial)**

| Table | Columns | Synced |
|---|---|---|
| `kv` | key PK, value, updated_at | no (holds sync cursors, `anon_id`, `force_original_dates`) |
| `profile` | id, sport, experience, age_band, bodyweight_kg, units, equipment (JSON), lifting_days, session_minutes, plan_start_date, created_at, updated_at, deleted_at | yes |
| `sport_sessions` | id, weekday, intensity, time_of_day, + sync cols | yes |
| `sport_overrides` | id, week_start (unique while live), sessions_json (full replacement schedule for that week), + sync cols | yes |
| `camps` | id, event_date, event_type, active, **reflection** (local only), + sync cols | yes (minus reflection) |
| `check_ins` | id, date, hard_sport, soreness, energy, pain_region, pain_severity, + sync cols | yes |
| `workout_sessions` | id (= planned id `YYYY-MM-DD-kind`), date, kind, phase, plan_json (snapshot incl. swaps), started_at, completed_at, duration_min, sets_logged, + sync cols | yes |
| `logged_sets` | id, session_id, exercise_id, set_index, reps, load, rir, completed_at, + sync cols | yes |

**v2** — `events_queue` (id, name, props_json, created_at). Not synced (flushed to `events`).

**v3** — `profile.goal` (default `'fight'`), `profile.split` (default `'full'`), `check_ins.training`, `check_ins.training_intensity`.

Local rows have **no `user_id`** column. Server tables (`supabase/migrations/*`) add `user_id` (defaults to `auth.uid()`) and `server_updated_at`, with RLS on every table, an LWW trigger and `(user_id, server_updated_at)` indexes. Server-only tables: `events`, `fight_passes`, `apple_tokens`; views: `week3_retention`.

> Note on "TestFlight users have real logs": as far as this repo knows, the app has **never been built for TestFlight**
> (no device run yet). The migration plan below is still written to be lossless, and the tests will prove it.

---

## 4. Migration plan: MVP schema → v1.0 (§5.1), no data loss

One new migration **v4**, run in a single transaction, plus a matching Supabase migration. SQLite in Expo SDK 58
supports `ALTER TABLE … DROP COLUMN` and `RENAME`, but columns are only dropped **after** their data is copied and
verified.

| Step | From | To | Lossless how |
|---|---|---|---|
| 1 | every synced table | add `user_id TEXT NULL` | Filled from the Supabase session on first sign-in (§5.2 "attach user_id, then push"). |
| 2 | `camps.reflection` | new `camp_notes(id, camp_id, text, created_at, updated_at, deleted_at)` — **never synced** | `INSERT … SELECT` for non-null reflections, verify count, then drop the column. |
| 3 | `sport_overrides` (replacement schedule per week) | `week_overrides(id, week_start, op, sport_session_id, weekday, intensity, time_of_day, …)` with ops `move`/`add`/`drop` | Old rows can't always be diffed back into ops (the recurring schedule may have changed since). Migrate each as op **`replace_week`** carrying the original JSON, so behaviour is identical; new edits use move/add/drop. |
| 4 | `workout_sessions` | `session_runs(id, planned_session_id, date, status started/finished/skipped, override_red, started_at, finished_at, duration_min, sets_logged, …)` | Rename table; `status = completed_at ? 'finished' : 'started'`. |
| 5 | `workout_sessions.plan_json` | `planned_sessions` + `planned_exercises` rows for every past run (status `done`) | Exploded from the snapshot so history is real rows; JSON kept in `planned_sessions.snapshot_json` until a later release. |
| 6 | old kinds (`strength`+focus/upperBias, `power`, `strength_endurance`, `recovery`) | brief kinds (`full_body`, `upper`, `lower`, `power`, `lower_light`, `strength_endurance`, `recovery`) | Deterministic mapping: strength/no focus → full_body; upper_mix/upper/push/pull → upper; lower → lower. Stored values rewritten; mapping unit-tested. |
| 7 | `kv` sync cursors | `sync_state(table_name PK, push_cursor, pull_cursor, last_ok_at, last_error, backoff_until)` | Copy, then delete the kv keys. `kv` stays for app flags. |
| 8 | `kv.force_original_dates` | `session_runs.override_red` / a planned-session flag | Copy per date. |
| 9 | `profile.goal = 'fight'` / `split` values | brief enums (D4/D5) | Value mapping, e.g. fight → all_round. |
| 10 | `sport_sessions.intensity = 'unknown'` | brief intensities (D1) | Depends on D1: keep a `varies` value, or map to `moderate`. |
| 11 | `check_ins.training`, `training_intensity` | brief check-in (D2) | Columns kept (nullable) whatever D2 decides — never dropped in v1.0. |
| 12 | `logged_sets` | unchanged + `user_id`; `session_id` still points at `session_runs.id` (same ids) | No copy needed. |

**Server:** add the same columns/tables (`week_overrides`, `planned_sessions`, `planned_exercises`, `session_runs`) with RLS + indexes on `(user_id, updated_at)`; rename `workout_sessions` there too; tie-break "higher id wins" in the LWW trigger. `camp_notes` has **no server table**.

**Tests (Milestone 2):** an MVP-shaped fixture built by running migrations v1→v3 and inserting realistic rows (profile, schedule, overrides, a camp with a note, check-ins, finished and in-progress workouts with swaps, sets incl. a soft-deleted one) → run v4 → assert every row and value survives, the note moved and isn't in any sync table spec, kinds mapped, and the app's loaders return the same sessions/sets as before.

---

## 5. Conflicts and problems with the brief itself

1. **D1–D7 above** (your last-round feedback vs the brief).
2. **§4.7 "sport training later today or tomorrow"** has no input in §3.2's check-in. Needs a question (D2) or it can only be triggered by a one-week change.
3. **§4.3 "Full body A/B — both can be heavy-leg days if spacing allows"** + **§4.2 "5+ hard days → all but 2 lifting days non-heavy"**: consistent, but with 2 full-body days and 5+ hard days there may be no legal heavy day at all → both downgrade. Fine, but the onboarding preview (§3.1 screen 7) must say so.
4. **§6.1 gates "check-in adjustments"** — conflicts with §1 safety (D6).
5. **§3.4 "logged sessions never change" + Week regenerates** — requires materialised `planned_sessions` (step 5 above). This is the biggest structural change in v1.0.
6. **§3.3 rest timer "sound"** — a sound with no notifications (out of scope) only plays while the app is open; in the background only the timestamp survives. I'll say so in the UI ("Timer keeps counting while you're away").
7. **§4.8 "dumbbells step to the next pair"** — needs an available-weights model (e.g. 2 kg / 2.5 kg / 5 lb pairs). I'll default to common gym steps and make it a profile setting later.
8. **§6.6 build-time guard** — EAS env vars are injected at build; the guard will run as an `eas-build-pre-install` script checking `EXPO_PUBLIC_PRO_UNLOCKED` and staging hosts.
9. **§7 performance** (cold start < 1.5 s on iPhone 12, regen < 100 ms) can only be measured on a device. I can measure regeneration in Node now; cold start needs your phone.
10. **§6.3 manifest:** brief lists fitness, user id, usage — the current manifest also declares **Health** (pain/soreness check-ins are backed up). I recommend keeping Health declared; under-declaring is a review risk.

---

## 6. FormX and code of unclear origin

- `grep -rniI "formx|form-x|form_x"` over the repo (excluding `node_modules`): **no matches.**
- Every file under `app/`, `src/`, `supabase/`, `scripts/`, `__tests__/` was written in this repo during the MVP milestones.
- Third-party code is only what's in `package.json` (Expo, React Native, Reanimated, Supabase, RevenueCat, sql.js, Jest…) — none of it app-specific.
- `.agents/skills/*` and `.claude/skills/*` are installed **agent skills** (design/animation guidance from `emilkowalski/skills`); they are not app code and aren't shipped in the bundle.
- `scripts/make-icon.js` draws the placeholder icon from scratch (no imported assets).
- `skills-lock.json` lists the skill sources.

Nothing of unclear origin found.

- **D11** (2026-11-09) Clean-room rule dropped at your request: code from `C:\Users\savin\Coding\FormX` may be reused. Make sure you have the rights to that code before shipping.
- **D12** (2026-11-09) FormX nutrition goals ported as-is: Cut (−300 kcal/day) / Build / Maintain / Recomp, target weight + timeline, for all ages (your call). Replaces D10's deficit ban. Kept: calorie floor (1,500 male / 1,200 female), ceiling TDEE+500, static weight-cut message on free text, no weigh-in or dehydration advice.
- **D13** (2026-11-09) Plate chat ported (OpenAI, Pro, 5 turns per plate). D8 now: photo estimate + plate chat are the only LLM calls; the plan engine stays deterministic. Chat replies (≤ 2 sentences) are shown; any reply mentioning weight cutting is replaced by the static message.
- **D14** (2026-11-09) Log overhaul: athletes can log off-plan workouts (today or backfilled), edit their own finished sessions (sets, exercises, duration, note) and log sport training. "Logged history is immutable to the **engine**" still holds: the plan engine never rewrites history; only the athlete can. An off-plan workout on a planned-lift day asks each time: replace the planned lift, or extra on top.
- **D13 reverted** (2026-11-09) Plate chat removed. The photo estimate is again the only LLM call; manual entry, search and barcode cover corrections.
- **D15** (2026-11-09) Tabs: Today · Week · Camp · Fuel · Log (Camp back as the middle tab; no tab named after the paywall). Free tier: food logging (search, barcode, custom, recent) and the training log are free; the training-sized budget and ranges, goals, photo estimate, Camp and the plan after week 1 stay Pro.
- **D16** (2026-11-09) Cut stays available to all ages. In the last 21 days before an active camp's event, Cut is held at the standard −300/day: the target-weight timeline is ignored and a custom calorie number can't go below TDEE − 300. The goal screen always shows "Talk to your coach about making weight." for Cut.
- **D17** (2026-11-09) Plan → Do → Record. Today is the hub: check-in (both questions kept, each prefill shows its reason), today's scheduled training with Done / Easier / Skipped (one record feeds Log, Fuel and the next check-in; Skipped = one-week drop, the week re-plans), and the lift with "Short on time?" (20/30/45, today only) and "Swap session" (heavy legs not offered next to hard training; the week re-plans; safety still last). "Your plan" sheet (split, days, 20–90 min with a 7-day preview) from Today, Week and Settings. Session length is now 20–90; 30/45/60 plans are unchanged. 75–90 min adds sets (main lifts first, ≤ +2 each, ≤ 6 sets) since templates top out at 6–7 exercises; a day's length can go shorter or longer than the plan.
- **D18** (2026-11-09) Session quality pass (no LLM — D8 kept: plans stay deterministic, testable and safe offline). Exercise choice is now week-aware: multi-pattern slots pick the body area (knee / hip / push / pull) the week has trained least, ties by template order — every 3+ day week covers knee, hip, horizontal + vertical push and pull, and new 2-day lifters hinge as well as squat. Secondary compound lifts: 6–8 reps @ 2 RIR with 120 s rest (strength goal keeps 4–6, also 120 s). Locked by __tests__/engine/coverage-week.test.ts.
- **D19** (2026-11-09) Dosing tune: size goal turns fixed low-rep strength doses (pull-ups/chin-ups 3–6) into 6–12; 4+ lifting days cap trunk/neck/grip/carry work at 2 sets per exercise; experienced lifters skip beginner versions (goblet/bodyweight squat, band rows/pulldowns, incline push-ups…) in main/secondary slots when a stronger option fits.
- **D20** (2026-11-09) Google sign-in added next to Sign in with Apple (replaces "Sign in with Apple is the only sign-in", §6.5). Native Google sheet → ID token → Supabase; email scope only. Apple is always shown alongside Google (guideline 4.8). Apple and Google sign-ins are separate accounts unless the emails match; Settings says which one you used and asks you to stick to it. Account deletion also revokes Camp's Google access. Hidden until EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID / _WEB_CLIENT_ID are set.
- **D21** (2026-11-10) Onboarding 2.0, from patterns in top apps. Flow: welcome → sport (tap advances, sport echo) → *why* (pains; "short on time" defaults 30 min) → schedule → *insight* (their own hard days + protected days, real principle only) → experience → goal → equipment → days → fight → *source* (attribution, skippable) → *reminders* (primer with preview; iOS prompt only after "Remind me") → *commit* (hold-to-commit) → building (lines mirror the answers; camp → phase timeline to the date). Progress bar is sqrt-weighted, no x/y counter. Paywall still opens right after the reveal (persisted hook), now with "Continue with the free week" and a trial timeline when the offer has a free trial. Lifting-day reminders: local notifications, rolling 7 days, rebuilt on open and plan change; Settings → Reminders. App Store rating asked once after the first finished session, never in onboarding. No invented stats or testimonials. Experience/goal keep their CTA (two questions each), so only sport and source auto-advance.
- **D22** (2026-11-10) Sign-up step in onboarding ("Save your plan") after commit, before the reveal: Apple + Google buttons, "Skip for now". Optional (5.1.1). Always shown: signed in → confirm; unavailable in the build → says so and continues. A returning athlete signing in here gets their plan restored and lands in the app. Dev-only Settings button "Restart onboarding (dev)" signs out and wipes local data.
- **D23** (2026-11-10) Fight Pass removed — Pro is monthly or yearly only. Client: product, paywall option, sign-in-before-purchase, Settings days-left line, pass lookup in ProProvider all gone. Server: `sync-fight-pass` and `revenuecat-webhook` (only existed for the pass) deleted from source; `food-photo` checks RevenueCat only. The `fight_passes` table stays (empty) and is still wiped by account deletion. Terms + privacy updated.
- **D24** (2026-11-10) Pricing pass (Part A): $4.99/mo, $29.99/yr, prices only from RevenueCat (fallback copy marked in config). Paywall wording built from whatever intro offer the store returns — free trial, pay up front, or none (`src/purchases/offerCopy.ts`, tested). "Have a code?" on paywall + Settings → Apple's offer-code sheet; `offer_code_redeemed` tracked when Pro turns on within 15 min of opening it (code never seen). Founding-price banner only for a pay-up-front yearly intro, through Jan 7 2027 New York time. `revenuecat-webhook` restored (I'd deleted it with the Fight Pass, but it also fed `revenue_events`). Hand setup: docs/STORE_SETUP.md.
- **D25** (2026-11-10) Part B1/B2/B5. B1: the check-in's "hard training later today or tomorrow" (`hardSoon`) already swaps heavy legs (`hard_training_soon`); kept today-or-tomorrow by decision; added the brief's three scenario tests (green, amber, sharp pain wins); questions now use the sport word ("Hard rolling later today or tomorrow?"); `checkin_submitted` gains `hardLaterToday`. B2: check-in already daily incl. rest days, rest-day check-ins count toward early deload — test added. B5: promise is now "Plans your lifting around your {session}" (`src/ui/sportCopy.ts`; Welcome uses the generic "sport training" since the sport isn't known yet), paywall headline "Lifting that plans around your {session}.", STORE.md subtitle/captions/per-sport pages; every sport rendered in tests. Reason strings stay sport-neutral ("Hard training coming up…") — `say()` has no sport context.
- **D26** (2026-11-10) B3 weekly recap: card at the top of Today from the first open of a new week until dismissed (kv per week), free users too. `buildRecap` (pure, tested) uses only stored session reasons — up to 3 distinct "the plan changed this" codes rendered with `say()` — plus last week's done/planned count and this week's lifting + hard-{session} days. 0 done → "New week. Here's the plan." Not shown until the plan has a full past week. Events `weekly_recap_viewed` (once per week) / `weekly_recap_dismissed`. B6 Send feedback: Settings → About; mail composer to support with app version, iOS version and Pro status only; no mail account → address + Copy. Adds expo-mail-composer + expo-clipboard (new dev build).
- **D27** (2026-11-12) Spec synced to the app (`docs/SPEC.md`): Apple + Google sign-in, local reminders, Fuel in v1.0, 15-step onboarding, FormX reuse, Cut rules. Sport-word fix: onboarding "what's hardest" and insight copy, and the Fuel upsell, now use `sessionWord(sport)` instead of hard-coded "sparring"/"the mat"; test renders every sport.
- **D28** (2026-11-12) Revised spec synced (`docs/SPEC.md`, per-item decisions: keep FormX reuse, Fuel + Cut, photo AI (Pro), local reminders, Google, 15 steps; food logging free). Free week now gets every check-in adjustment incl. amber (`effectiveMode` in planCore); after it free keeps safety only. Paywall: Free/Pro comparison replaces the perk list (and its hard-coded "sparring"). Gym attribution: webhook stores offer_code, price, store, raw RC id; `gym_offers` maps codes → gyms; views subscriber_channel, subscriptions_by_gym, revenue_by_source. Spec §8 views: onboarding_completion, activation, retention_week1, weekly_active_users, checkin_completion, free_to_paid, plan_mix, renewals_cancellations. Migration 20261122000000 (not yet pushed).
- **D29 (reverted 2026-11-12)** Brand fonts (option F): Saira Condensed for display (titles, numbers, buttons, eyebrows; caps except numbers), Saira for body. `src/ui/fonts.ts` (type scale + `familyFor` weight→family, tested); `<T>` resolves any fontWeight to a family and drops fontWeight; Button uses the `button` variant; inputs, nav bar, large title and tab labels set the fonts directly. Loaded via useFonts in app/_layout.tsx (deep imports: 6 weights, ~510 KB); system font fallback on error. No native rebuild needed.
- **D30** (2026-11-12) Style B + 8 colour palettes. Palettes in `src/ui/palettes.ts` (tested: contrast, red=hard, green=ready). `color` is one shared object; `setPalette` overwrites it in place, saves to expo-sqlite kv-store (read synchronously before first draw), bumps a version; module styles use `themed(() => ({...}))` (live Proxy, rebuilt on first read after a change; 38 files converted); root re-keys the screen tree on change. Style B: outlined cards/chips/segmented/stepper/option rows, radius 4–6, bold caps primary + outlined secondary buttons, light "on" segment. `onTint` picks readable text on tinted fills. Picker: onboarding step `colours` (before commit) + Settings → Colours (top). Event `palette_chosen` (in migration 20261122000000). No native rebuild.
- **D31** (2026-11-12) Pre-launch pass. Maestro: `_onboard.yaml` rewritten for the 16-step flow (why, insight, source skip, reminders Not now, colours, long-press commit, optional sign-in skip, new paywall headline + 'Continue with the free week'); 01 updated; new `10_colours.yaml`. Palette switch from Settings returns to Settings after the redraw (`setPalette(id, stayOn)` + PaletteReturn in the root layout). Paywall option cards/close button use palette colours + outlines. Button labels: two centred lines, slight shrink, caps capped at 1.6× text size (XXL fully honoured). Dev-only Settings button 'Show weekly recap (dev)' moves planStartDate back a week and clears recap flags.
- **D32** (2026-12-25) Photo estimate v2. Up to 3 angles of one meal (1024 px, high detail). The model returns per-100 g values, a grams range, cooking method, assumed cooking fat/dressing as separate `hidden` items, label reads, up to 3 alternatives and a meal name — all structured, all sanitised (banned-word filter covers names, portions, alternatives, meal name). The server computes totals from per-100 g × grams and cross-checks non-label items against USDA FDC generic foods (cached 30 days, 5 s budget, used only when calories per 100 g agree ×0.6–1.6). Plate shows range, tags (ASSUMED / FROM LABEL / USDA-CHECKED), "Not right?" swaps. Same Pro gate and 30/day limit; nothing stored; still the only LLM call. Old single-`image` requests and v1 replies still work.
- **D34** (2026-12-27) FormX's nutrition home-screen widget ported (its only nutrition widget: small ring + medium ring/macros; Android version skipped — iPhone-only). WidgetKit target `targets/widget` via `@bacons/apple-targets`, App Group `group.com.savinu.camp`, local module `modules/widget-refresh` for reloads. App writes `widget-snapshot.json` (src/widgets) from the Fuel tab's NutritionDay with the same Pro gate; Swift draws only. Camp additions: snapshot carries its day (midnight rollover), the palette's colours, neutral "eaten today" caption instead of FormX's "set a target" (no upsell on the home screen).
- **D33** (2026-12-26) Workouts tab replaces the Camp tab (FormX routines/split as inspiration). Camp / Season moves to a Today card → `app/camp.tsx`. Saved workouts get `split_day` (local v19, Supabase `20261226000000_saved_workout_split_day.sql`): any of the 8 days of the 3 splits, not only the current split's. `matchAssigned` (engine/splitDays.ts) runs before the old by-kind match, which now sees only unassigned workouts. Assigned workouts are free; Camp-mode by-kind slotting stays Pro. Starter templates per split day. Tab icon: dumbbell.
- **D35** (2026-12-28) **Camp 2.0** — combat-sports focus per the Camp 2.0 product spec ("Your sport comes first. Your lifting follows.").
  - *Removed:* all nutrition UI (Fuel tab, food search/barcode/photo, plates, goals, nutrition settings, the home-screen widget + App Group + `@bacons/apple-targets`, camera/photo permissions and deps). Data kept: food tables, repos and sync stay, nothing dropped (non-destructive). Training-log kcal still stored but no longer shown. The `food-photo` Edge Function is still deployed and now unused.
  - *Onboarding:* seven steps — sport, weekly sport schedule (+ optional competition date), experience, goal (Strength / Power / General athletic development / Muscle development; split defaults to Camp's pick), equipment (Full / Basic / Home / Custom), lifting availability (+ optional preferred days → rest pins), review. The shadow reveal is replaced by one conflict-demo card (`conflictDemo`, pure): current vs Camp's proposal from the real generated week, one sentence, no injury or guarantee claims. Old saved steps resume at step 1 with answers kept.
  - *Today:* spec order — training overview (status + up-next sport session), today's session or "No strength session scheduled today", check-in, this week strip + "x / y completed strength sessions". No streak, no make-up suggestion. The Today free-week lock and Pro nudge are gone.
  - *Free / Pro:* Free keeps the current week's sport-aware plan with safety check-in changes, logging, custom workouts, basic history. Pro: weeks ahead (Week tab locks only future weeks), automatic replanning, amber fine-tuning, fight-prep blocks, charts/insights. Founding offer + countdown removed from the app (the App Store Connect intro offer must be removed by hand). Paywall copy per spec; "Or continue with Camp Free" always visible.
  - *Safety:* sharp pain → rest (no exercises) + "get it assessed by a qualified professional"; mobility is no longer offered as the response to sharp pain. Pro never overrides safety.
  - *Engine:* unchanged rules. `explainSession` (pure) gives each recommendation its reason code + sentence, related sport session, conflict flag and change kind (none / modified / rescheduled). Regression suite `__tests__/engine/camp2.test.ts`.
  - *Sports:* production = boxing only (rollout order in `production.ts`); TestFlight lists combat sports + Other. Team / individual sports and season mode are deferred (configs kept so existing athletes keep working).
  - *Design:* default palette "Camp" (cyan accent `#2BD4E8`), one accent for every sport by default; other palettes stay pickable.
  - *Analytics:* `onboarding_started`, `first_workout_started`, `first_workout_completed`, `first_week_completed`, `week3_active` (once per install), `gym_referral_opened`; renewals / cancellations from RevenueCat via the `subscription_lifecycle` view. Gym referral links `camp://gym/<id>` (first link wins) → `gym` on `onboarding_completed`, `gym_referral_funnel` view. Migration `20261228000000_camp2_lifecycle.sql` must be pushed before the build ships.
