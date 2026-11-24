# Training preferences: Hard mode, favourite/never exercises, saved workouts

Date: 2026-11-23 · Status: ready for approval (reviewed)

## Intent

Lifters say plan sessions feel too easy. They also want more control over *what* they lift: lifts they want
every week, lifts they never want, and workouts of their own that they can start anytime and that the plan
can use. The goal is more ownership and more challenge **without** giving up the safety promises (free tier):
sharp pain → stop, pain-area swaps, red-day recovery, protecting fight training, heavy legs ≤ 2/week.

## Goals

1. **Hard mode** — one switch, *Intensity: Normal / Hard*, making sessions harder on both axes: effort per set
   and amount of work.
2. **Favourites ("Every week") and Never lists** — persistent per-athlete exercise preferences the plan obeys.
3. **Saved workouts** — named, reusable workouts the athlete builds, can start anytime, and that the plan may
   use in place of a session it would otherwise generate.

## Non-goals

- A full program builder (multi-week custom programs, custom periodisation).
- Per-exercise intensity settings; Hard is one global switch.
- Sharing workouts between users.
- Changing how camp phases, deloads or check-ins work.

## Anti-goals (failure even if it "works")

- Any path where a preference, Hard mode or a saved workout bypasses safety: a heavy-leg favourite landing the
  day before sparring, Hard on a red day, a saved workout escaping pain swaps.
- Plans becoming unpredictable or non-deterministic (same inputs must still give the same plan).
- Two-week regeneration breaking the < 100 ms perf budget (`__tests__/engine/perf.test.ts`).

## Constraints

- `src/engine/` stays pure (no React, no I/O) and deterministic; all new behaviour is unit-tested there.
- Every new piece of data syncs like the existing data (upsert by id, newest `updated_at` wins, soft deletes),
  so it needs a SQLite migration (`src/db/schema.ts` versions) **and** a Supabase migration in
  `supabase/migrations/`, plus an entry in `SYNC_TABLES` (`src/sync/engine.ts`).
- iPhone only, iOS 17+; existing UI kit in `src/ui/` (Chip, Segmented, Stepper, Row, ExercisePicker, SwapSheet).

## Approaches considered

1. **Engine-native (chosen).** `generatePlan` (`src/engine/week.ts`) gets new inputs; preferences shape exercise
   picking, placement and dosing; saved workouts substitute for matching sessions *before* `applySafety`. Every
   change flows through existing safety and spacing logic and existing tests. Cost: larger engine change + tests.
2. **Post-process the generated plan.** Minimal engine change, but safety/spacing never see the edits (e.g. a
   favourite squat added the day before sparring). Rejected: violates "safety wins".
3. **Hybrid** — preferences in the engine, saved workouts swapped in only on the Today screen. Rejected: the week
   view wouldn't show the workout ahead of time and the rest of the week wouldn't re-plan around it.

The athlete picked approach 1.

## Design

### Data

`Profile` (`src/engine/types.ts`) gains:

```ts
/** Default 'normal'. */
intensity?: 'normal' | 'hard';
/** Exercise ids the athlete wants at least once per week. */
favourites?: string[];
/** Exercise ids the plan must never choose. */
never?: string[];
```

New columns on `profile`: `intensity TEXT`, `favourites TEXT` (JSON array), `never TEXT` (JSON array).

New synced table `saved_workouts`:

| column | type | notes |
|---|---|---|
| id | TEXT PK | random |
| name | TEXT | e.g. "My Push Day" |
| exercises | TEXT | JSON `PlannedExercise[]` (exerciseId, sets, reps, targetRir, restSec) |
| plan_use | INTEGER | 1 = "Let the plan use this" (default 1) |
| + sync cols | | `updated_at`, `deleted_at`, … as other tables |

Engine type:

```ts
interface SavedWorkout { id: string; name: string; exercises: PlannedExercise[]; planUse: boolean }
```

`PlanInput` gains `savedWorkouts?: readonly SavedWorkout[]`. Intensity/favourites/never arrive via `profile`.

### 1. Never list

- `available()` / `pickExercise` (`src/engine/select.ts`, `src/engine/sessions.ts`) exclude `profile.never`.
- If a slot's pool becomes empty only because of the Never list, the slot is dropped and the session gets a
  reason (new reason code, e.g. `never_slot_dropped`) naming the slot.
- Safety swaps (`swapIn`/`replaceWhere`) and `SwapSheet` options also skip Never exercises; if a safety swap has
  no other option, safety wins and may use a Never exercise (stated in the note). *(Builder: confirm this
  fallback with a test.)*
- Never does not apply to saved workouts or to exercises the athlete adds by hand.

### 2. Favourites ("Every week")

- Week-level pass during session building: for each favourite not already in the week, place it once.
- **Placement:** prefer a session with a slot whose patterns/types match the favourite (it takes that slot,
  replacing the plan's pick). If no slot matches anywhere, **append it as an extra exercise** to the most
  suitable session (same body region / session kind; heavy lower-body favourites only on days already allowed
  heavy legs), using `defaultDose`/`prescribe`. The session's minute budget still applies: trim accessories first
  (existing `TRIM_ORDER`), never the favourite.
- Placement happens before fatigue/spacing checks, so heavy-leg rules and blocked groups see it.
- **Safety wins:** pain-area swaps, red days, deload weeks, taper and fight week may drop or swap a favourite;
  the session shows a reason, e.g. "Back squat skipped: knee pain today."
- Favourite also on the Never list: impossible; adding to one removes from the other.

### 3. Hard mode

Applies only when `profile.intensity === 'hard'`, in `prescribe`/`rxFor` and progression:

| | Normal | Hard |
|---|---|---|
| Target RIR (main/secondary/accessory) | as today (≈2–3) | 0–1; **new lifters: 1** |
| Sets on main lifts | as today | +1 |
| Exercises per session | template | template + up to 2 extra slots (accessory) |
| Rest on accessories | as today | shorter (≈ −30 %, builder picks exact values) |
| Load progression | as today | faster step when the top of the range is hit (e.g. double `increment`) |

- The session-minute budget still caps the session (extra work is trimmed first).
- **No effect** on: recovery sessions, red check-in days, fight-training protection adjustments, deload weeks,
  camp taper and fight week. Build phases in camp do use Hard.
- **Age 13–15:** switch hidden; engine ignores `hard` for that band.
- Plan settings shows: "Hard: closer to failure, more sets, shorter rest. Safety adjustments still apply."

### 4. Saved workouts — build and start anytime

- New **My workouts** list (reached from Log / Today "Log a workout" and Plan settings).
- Editor = the existing `app/workout-new.tsx` exercise list editor + a name field; can also "Save as workout" from
  a finished session summary.
- Starting one reuses the current off-plan flow (`customSession`, `startWorkout`): if the day already has a planned
  lift, ask "This was the planned lift" / "Extra session".
- Loads come from `applyProgression` using logged history, like plan lifts.

### 5. Saved workouts — used by the plan

- Each saved workout's kind = `inferKind(exerciseIds)` (`src/engine/custom.ts`); for push/pull/legs splits, the
  push/pull variant is inferred the same way (builder: extend `inferKind` to return the variant).
- In `buildWeek`, after the week's kinds are placed and before `applySafety`, each planned session whose kind (and
  variant) matches one or more `planUse` saved workouts is replaced by one of them: exercises copied as built,
  `origin: 'saved'`, `savedWorkoutId` recorded. Several matches rotate deterministically by week
  (e.g. week index mod count).
- Then the normal pipeline runs: progression, Hard mode dosing (effort, sets and rest only, **never adds or
  changes exercises** in a saved workout), safety (pain swaps, red day, protection).
- Favourites: if a favourite is in the saved workout, nothing is added; otherwise the favourite is placed on another
  session that week (never appended to a saved workout).
- Camp: taper and fight week use Camp's own sessions; build phases may use saved workouts.
- A saved workout whose kind never occurs in the athlete's split shows: "Your split (Push/Pull/Legs) never uses
  Full body." It is still startable.

### UI surfaces

- **Plan settings** (`app/plan-settings.tsx`): Intensity segmented control; "Every week" and "Never" rows → list
  screens (add via `ExercisePicker`, remove by swipe); "My workouts" row.
- **Exercise page** (`app/exercise/[id].tsx`): ★ Every week / 🚫 Never toggles.
- **Swap sheet** (`src/ui/logger/SwapSheet.tsx`): after a swap, offer "Never show this again".
- Week/Today cards for a saved-workout session show its name.

### Saved workouts inside the plan — details

- **Roles** *(builder's call, agreed in review)*: saved exercises carry no role, so infer one when the plan uses
  the workout: first loaded compound (squat/hinge/lunge/push/pull pattern, `isLoaded`) = `main`, other loaded
  compounds = `secondary`, everything else = `accessory`. Heavy-leg detection (`groups.ts`) and Hard's +1 set use
  these inferred roles.
- **Which plan sessions it may replace** *(builder's call)*: only same-kind regular sessions — `lower`, `upper`,
  push/pull variants, and full-body A/B. Never `lower_light`, `strength_endurance`, `power`, `recovery`, or the
  power-biased full-body C.
- **Dose** *(builder's call)*: sets/reps/RIR stay as built. Progression only suggests loads. Camp-phase dosing does
  not rewrite it. Hard: RIR −1 (floor 0; new lifters floor 1) and +1 set on the inferred main lift.
- **Session length** *(athlete's decision)*: runs as built, **never trimmed**. Only Hard's extra set is dropped if
  it would push the session over the minute budget.
- **Ids** *(builder's call)*: a swapped-in session keeps the deterministic `${date}-${kind}` id so logs and Today
  stay linked; `savedWorkoutId` is extra metadata.
- **"Every week"** *(builder's call)*: calendar week Mon–Sun. A favourite already logged that week (past sessions
  in `PlanInput.sessions`/`logs`) counts, so regeneration doesn't add it again.

### Free vs Pro *(athlete's decision)*

Hard mode, Favourites/Never, and plan use of saved workouts: **Pro** (fine-tuning, like amber adjustments).
Building and starting saved workouts manually: **free** (it extends the free off-plan logger).
Safety behaviour is identical in both tiers.
**Pro lapses:** settings are kept but ignored by the engine (pass them only when Pro, via the existing
`features`/mode gating in `src/state/plan.ts`); the UI shows them with a lock; resubscribing restores them.

### Testing

- Engine unit tests for each rule above, especially every "safety wins" case and determinism.
- Snapshot update for `sample-weeks` with Hard / favourites / saved-workout fixtures.
- Perf test still < 100 ms with 10 saved workouts + 10 favourites.
- DB migration test (new columns + table), sync round-trip test for `saved_workouts`.
- One Maestro flow: build a saved workout, see the plan use it, start it from My workouts.

### Build order (each ships on its own)

1. Never / Favourites
2. Hard mode
3. Saved workouts: build + start anytime
4. Saved workouts used by the plan

## Left to the builder

Exact Hard-mode numbers (rest cut, progression step, which accessory slots are added), new reason codes and
copy, list-screen layout, where "My workouts" sits in navigation, and migration version numbers.
