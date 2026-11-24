# Training Preferences Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Every week / Never exercise lists, a Hard intensity switch, and saved workouts (start anytime, and used by the plan).

**Architecture:** All three features are new inputs to the pure engine (`generatePlan` in `src/engine/week.ts`). They act before the weekly safety pass, so existing safety, spacing and check-in logic still runs over them. Pro gating happens once, in `src/state/planCore.ts`: it strips the preferences from the plan input when Pro is off. Storage is three new `profile` columns plus a new synced `saved_workouts` table, with a SQLite and a Supabase migration for each.

**Tech Stack:** Expo / React Native, TypeScript, expo-sqlite, Supabase, Jest, Maestro.

**Spec:** `docs/superpowers/specs/2026-11-23-training-preferences-design.md`

## Global Constraints

- `src/engine/` stays pure (no React, no I/O) and deterministic: the same input must give the same plan.
- Safety wins. Red days, sharp or mild pain, fight-training protection, heavy legs ≤ 2/week, deload weeks, taper and fight week are never weakened by Hard mode, favourites or saved workouts.
- SQLite migrations are append-only (`MIGRATIONS` in `src/db/schema.ts`). Never edit a shipped migration.
- Every synced table needs the same SQLite columns, a Supabase migration (RLS + `lww_guard` trigger, mirroring `supabase/migrations/20261118000000_day_choices.sql`) and a `SYNC_TABLES` entry.
- Perf: two-week regeneration stays < 100 ms (`__tests__/engine/perf.test.ts`).
- Pro: Hard mode, Every week / Never, and plan use of saved workouts. Free: building and starting saved workouts. If Pro lapses, settings are kept and ignored, and the UI shows a lock.
- Hard mode is hidden for age band `13_15`, and the engine ignores it for that band.
- Copy: Hard description = "Hard: closer to failure, more sets, shorter rest. Safety adjustments still apply."
- Copy: favourite skipped = "{Exercise} skipped: {why}." Split mismatch = "Your split ({Split}) never uses {Kind}."

## Review Focus

1. **Favourite the athlete can't do** (missing equipment or wrong age band): it isn't placed, and the week shows one note saying why. No crash, no silent drop. Test in Task 3.
2. **Saved workout or list holding an exercise id no longer in the library**: unknown ids are dropped when the data is parsed, so `getExercise` never throws in the planner. Tests in Tasks 1 and 8.
3. **Never list blocks every safety substitute**: the safety swap may still use a Never exercise, and the note says so. Pain safety is never skipped. Test in Task 2.
4. **Pro lapses with a stored future plan**: the next regeneration drops prefs, Hard and saved workouts. The settings themselves are untouched. Test in Task 4.
5. **Same exercise in Every week and Never**: impossible. Adding it to one list removes it from the other. Test in Task 4.

---

## Phase A — Every week / Never

### Task 1: Profile preference fields + storage + sync

**Files:**
- Modify: `src/engine/types.ts` (`Profile`)
- Modify: `src/db/schema.ts` (append migration v14; export `EXERCISE_PREFS_VERSION = 14`)
- Modify: `src/db/repos.ts` (`ProfileRow`, `getProfile`, `saveProfile`, new `parseIdList`)
- Modify: `src/sync/engine.ts` (`SYNC_TABLES.profile.columns` += `intensity`, `favourites`, `never`)
- Create: `supabase/migrations/20261130000000_training_prefs.sql`
- Test: `__tests__/db/repos.test.ts`, `__tests__/db/migration.test.ts`, `__tests__/db/sync.test.ts`

**Interfaces:**
- Produces: `Profile.intensity?: 'normal' | 'hard'`, `Profile.favourites?: string[]`, `Profile.never?: string[]`. Absent and empty mean the same thing.
- Produces: `parseIdList(raw: string | null): string[] | undefined`. Tolerant: drops non-strings and unknown exercise ids (checked with a try/catch around `getExercise`). Returns `undefined` when empty.

- [ ] **Step 1: Write failing tests**

```ts
it('round-trips intensity, favourites and never', async () => {
  await saveProfile(db, { ...P, intensity: 'hard', favourites: ['back_squat'], never: ['burpee'] });
  const p = await getProfile(db);
  expect(p).toMatchObject({ intensity: 'hard', favourites: ['back_squat'], never: ['burpee'] });
});
it('drops unknown exercise ids from stored lists', () => {
  expect(parseIdList('["back_squat","gone_lift",3]')).toEqual(['back_squat']);
  expect(parseIdList('not json')).toBeUndefined();
});
it('v14 adds profile.intensity/favourites/never', async () => { /* migrate(db, 14); PRAGMA table_info(profile) has all three */ });
it('profile sync columns include the new prefs', () => {
  expect(SYNC_TABLES.find((t) => t.name === 'profile')!.columns).toEqual(expect.arrayContaining(['intensity', 'favourites', 'never']));
});
```

Use real exercise ids from `src/engine/exercises.ts` in place of `back_squat` / `burpee` if those ids differ.

- [ ] **Step 2: Run** `npx jest __tests__/db` and confirm the new tests FAIL.
- [ ] **Step 3: Implement.** Migration v14 is an `async (db)` step that adds each column only if missing (same pattern as v12 `layout`): `intensity TEXT`, `favourites TEXT`, `never TEXT`. `saveProfile` writes JSON arrays or NULL. The Supabase migration adds the same three `text` columns with `add column if not exists`, plus `check (intensity in ('normal','hard'))`.
- [ ] **Step 4: Run** `npx jest __tests__/db` and confirm PASS.
- [ ] **Step 5: Commit** `feat(prefs): store intensity, favourite and never lists on profile`

### Task 2: Engine — Never list

**Files:**
- Modify: `src/engine/sessions.ts` (`pickExercise`, `buildSession`)
- Modify: `src/engine/select.ts` (`findSubstitute`, `alternatives`)
- Modify: `src/engine/types.ts` (`ReasonCode` += `'never_slot_dropped'`, `'never_safety_fallback'`)
- Modify: `src/engine/reasons.ts` / `src/engine/copy.ts` (copy for the new codes)
- Test: create `__tests__/engine/prefs.test.ts`

**Interfaces:**
- Consumes: `Profile.never` (Task 1).
- Produces: `findSubstitute(ex, athlete, f, never?: readonly string[]): Exercise | undefined`. It tries without the `never` ids first. If nothing is left, it falls back to the same search with them allowed.
- Produces: `alternatives(..., opts.never?)`, which simply excludes them.
- Produces: `SwapSheet` passes `profile.never` through.

- [ ] **Step 1: Write failing tests** (in `prefs.test.ts`, using fixtures `BOXER`, `BOXER_SPORT`, `WEEK_START`)

```ts
it('never picks an exercise on the Never list', () => {
  const base = generatePlan(input(BOXER));
  const banned = base[0].exercises[0].exerciseId;
  const plan = generatePlan(input({ ...BOXER, never: [banned] }));
  expect(plan.flatMap((s) => s.exercises.map((e) => e.exerciseId))).not.toContain(banned);
});
it('drops a slot whose whole pool is on the Never list, with a reason', () => { /* never = every id available() returns for one slot's patterns; session has 1 fewer exercise and reasons contain code 'never_slot_dropped' */ });
it('a pain swap may still use a Never exercise when nothing else fits', () => {
  // athlete with bodyweight-only equipment; never = every non-fallback option; findSubstitute(..., never) returns a never id
});
it('Never does not touch customSession exercises', () => {
  expect(customSession('x', WEEK_START, [customExercise(id)]).exercises[0].exerciseId).toBe(id);
});
```

- [ ] **Step 2: Run** `npx jest __tests__/engine/prefs.test.ts` and confirm FAIL.
- [ ] **Step 3: Implement.** `pickExercise` adds `...(a.profile.never ?? [])` to `exclude`. `buildSession` records which slots came back empty because of the Never list: re-run `pickExercise` with an empty `never`. If that finds an exercise, the slot was dropped by Never, so add the reason `never_slot_dropped` with `{ what: <pattern word> }`. Safety call sites (`safety.ts` `replaceWhere`, `readiness.ts` `avoidRegion`/`applyAmber`) pass `profile.never` into `findSubstitute`. When the fallback picks a Never id, annotate `never_safety_fallback`.
- [ ] **Step 4: Run** `npx jest __tests__/engine` and confirm PASS. Snapshots should be unchanged, because no fixture has a Never list.
- [ ] **Step 5: Commit** `feat(engine): honour the Never list in picks and swaps`

### Task 3: Engine — Every week favourites

**Files:**
- Create: `src/engine/favourites.ts`
- Modify: `src/engine/week.ts` (`buildWeek`: call after `built`, before `protectGroups`. Also call `noteSkippedFavourites` after `applyWeeklySafety`)
- Modify: `src/state/planCore.ts` (after `adjustToday`, call `noteSkippedFavourites(s, adjusted, ...)`)
- Modify: `src/engine/types.ts` (`ReasonCode` += `'favourite_skipped'`, `'favourite_unavailable'`), plus copy
- Modify: `src/engine/index.ts` (export the new functions)
- Test: `__tests__/engine/prefs.test.ts`

**Interfaces:**
- Consumes: `Profile.favourites`, `Profile.never`.
- Produces:
  - `placeFavourites(sessions: PlannedSession[], profile: Profile, loggedThisWeek: readonly PlannedSession[]): PlannedSession[]`
  - `noteSkippedFavourites(before: PlannedSession, after: PlannedSession, favourites: readonly string[]): PlannedSession`

**Placement algorithm** (decided here; the tests pin it):
1. Skip a favourite that is already in `loggedThisWeek` or already in any built session.
2. Skip it if the athlete can't do it (`hasEquipment` / `ageAllows`). Add `favourite_unavailable` to the week's first session.
3. Candidates are sessions where `origin !== 'saved'` and `kind !== 'recovery'`. A favourite that casts heavy on legs (`heavyCapable` includes the legs group) only goes in sessions where `hasHeavyLegs(s)` is already true.
4. **Matching slot:** in candidate sessions, look for a non-`main` exercise with the same `pattern` as the favourite. Replace the first one with the favourite, keeping that exercise's role and prescription (`swapIn(pe, fav, old, true)`).
5. **Otherwise append:** add the favourite to the candidate whose exercises share the most `regions` with it (ties go to the earliest date). Use `prescribe('accessory', s.phase, s.kind, fav, goal)` with `role: 'accessory'`. Trim one other accessory, never the favourite, while `estimateMinutes` is over `profile.sessionMinutes`.
6. If there's no candidate, add `favourite_skipped` with `{ what: name, why: 'no lifting day fits' }` to the first session.

`noteSkippedFavourites` adds `favourite_skipped` with a `why` from the `after.adjustedBy` code for each favourite in `before` but not in `after`. The why copy: pain → "knee pain today", red → "recovery day", deload → "deload week".

- [ ] **Step 1: Write failing tests**

```ts
it('places a favourite once a week', () => { /* favourites: [curlId]; count of curlId across week === 1 */ });
it('takes a matching non-main slot before appending', () => { /* favourite row variant; replaces the plan's row, session length unchanged */ });
it('appends when no slot matches and never trims the favourite', () => { /* curl; last exercise of one session is curl; estimateMinutes <= sessionMinutes */ });
it('heavy leg favourites only land on days that already have heavy legs', () => {});
it('a favourite already logged this week is not added again', () => {});
it('a favourite the athlete lacks equipment for is skipped with favourite_unavailable', () => {}); // Review Focus 1
it('a red-day recovery notes "skipped: recovery day"', () => { /* noteSkippedFavourites(before, toRecovery(before,...), [fav]) reasons contain favourite_skipped */ });
it('no favourites → plan identical to before', () => { expect(generatePlan(input(BOXER))).toEqual(generatePlan(input({ ...BOXER, favourites: [] }))); });
```

- [ ] **Step 2: Run** and confirm FAIL.
- [ ] **Step 3: Implement** per the algorithm above.
- [ ] **Step 4: Run** `npx jest __tests__/engine` and confirm PASS. Then run `npx jest __tests__/engine/perf.test.ts` with a 10-favourite fixture added to it, and confirm it stays < 100 ms.
- [ ] **Step 5: Commit** `feat(engine): place Every week favourites`

### Task 4: Pro gating + preference actions

**Files:**
- Modify: `src/state/planCore.ts` (`PlanData.pro?: boolean`; new `planProfile`; use it in `planWeek` and `futurePlan`)
- Create: `src/state/prefs.ts`
- Modify: `src/state/AppData.tsx` (actions `setExercisePref`, `setIntensity`, `setPro`)
- Modify: `app/_layout.tsx` (a `<ProGate />` inside `ProProvider` that calls `actions.setPro(pro)` on change. `ProProvider` sits inside `AppDataProvider`, so AppData can't read `usePro` directly)
- Test: create `__tests__/state/prefs.test.ts`

**Interfaces:**
- Produces:
  - `planProfile(p: StoredProfile, enabled: boolean): StoredProfile`. When disabled, it strips `intensity`, `favourites` and `never`. `enabled = data.pro !== false || isFreeWeek(profile, weekStart)` (the free week gets the full experience, matching `effectiveMode`). `futurePlan` uses the plain `data.pro !== false`.
  - `setPref(p: Profile, id: string, list: 'favourite' | 'never' | null): Profile`. Pure. Adding to one list removes the id from the other; `null` removes it from both.
  - Actions: `actions.setExercisePref(id, list)`, `actions.setIntensity(i)`, `actions.setPro(pro: boolean)`.

- [ ] **Step 1: Write failing tests**

```ts
it('setPref keeps the lists exclusive', () => {
  const p = setPref(setPref(P, 'x', 'favourite'), 'x', 'never');
  expect(p.favourites ?? []).not.toContain('x'); expect(p.never).toContain('x');
}); // Review Focus 5
it('planProfile strips prefs when not enabled', () => {
  expect(planProfile({ ...SP, intensity: 'hard', favourites: ['a'], never: ['b'] }, false)).toEqual(SP);
});
it('futurePlan without Pro ignores prefs; settings untouched', () => { /* data.pro=false; futurePlan equals plan of profile without prefs; data.profile still has them */ }); // Review Focus 4
```

- [ ] **Step 2: Run** `npx jest __tests__/state/prefs.test.ts` and confirm FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest __tests__/state` and confirm PASS.
- [ ] **Step 5: Commit** `feat(prefs): Pro-gate training preferences in the planner`

### Task 5: UI — Every week / Never

**Files:**
- Create: `app/exercise-prefs.tsx` (route param `list: 'favourite' | 'never'`. Rows of exercise names. Swipe or tap to remove. "Add" opens `ExercisePicker`)
- Modify: `app/plan-settings.tsx` (a `Group` with rows "Every week (n)" and "Never (n)", wrapped in `Locked` when not Pro)
- Modify: `app/exercise/[id].tsx` (two toggle buttons, ★ "Every week" and 🚫 "Never", calling `actions.setExercisePref`. Pro-locked)
- Modify: `src/ui/logger/SwapSheet.tsx` (prop `never?: readonly string[]` passed to `alternatives`. After a pick, a secondary button "Never show {old} again" for Pro users)
- Modify: `src/engine/custom.ts` `findExercises` (no change to filtering. The picker shows a 🚫 badge for Never ids)

- [ ] **Step 1:** Implement the screens.
- [ ] **Step 2: Verify.** `npx tsc --noEmit` is clean and `npm test` passes.
- [ ] **Step 3: Verify in the app.** Run the `run` skill. Add a favourite from an exercise page, see it in the Week view, then mark the lift Never from the swap sheet and see it gone after regeneration.
- [ ] **Step 4: Commit** `feat(ui): Every week and Never lists`

---

## Phase B — Hard mode

### Task 6: Engine — Hard dosing + faster progression

**Files:**
- Create: `src/engine/hard.ts`
- Modify: `src/engine/sessions.ts` (`buildSession`: when `hardApplies`, raise the slot count by up to 2 accessory slots before `fitToTime`, then `applyHard` the items)
- Modify: `src/engine/week.ts` (compute `deloadFor({ kind, date }, ...)` **before** building. If a deload applies, build with `{ ...profile, intensity: 'normal' }`)
- Modify: `src/engine/progression.ts` (`suggestLoad(..., fast = false)`: on `hitTop`, step twice: `nextPair(nextPair(top))` for dumbbells, `top + 2 * increment` otherwise. `applyProgression` passes `fast = profile.intensity === 'hard'`)
- Test: create `__tests__/engine/hard.test.ts`

**Interfaces:**
- Produces:
  - `hardApplies(profile: Profile, phase: Phase, kind: SessionKind): boolean`. False when intensity isn't `'hard'`, ageBand is `'13_15'`, phase is `'taper' | 'fight_week' | 'recovery'`, or kind is `'recovery'`.
  - `applyHard(pe: PlannedExercise & { role?: Role }, profile: Profile): PlannedExercise`.
  - `HARD = { mainExtraSets: 1, restCut: 0.7, extraAccessorySlots: 2, rir: { main: 1, secondary: 1, accessory: 0, newLifter: 1 } }`.
- `applyHard` rules: `targetRir = min(current, experience === 'new' ? 1 : HARD.rir[role] ?? current)`. `main` gets +1 set (cap `MAX_SETS` = 6). `accessory` gets `restSec = round(restSec * 0.7)`, minimum 30. Other roles keep their rest.

- [ ] **Step 1: Write failing tests**

```ts
it('hard lowers RIR, adds a main set, shortens accessory rest', () => {
  const n = generatePlan(input(BOXER)), h = generatePlan(input({ ...BOXER, intensity: 'hard' }));
  const main = (s) => s.exercises.find((e) => e.role === 'main')!;
  expect(main(h[0]).sets).toBe(main(n[0]).sets + 1);
  expect(main(h[0]).targetRir).toBe(1);
});
it('new lifters keep 1 rep in reserve', () => { /* experience 'new' → every targetRir >= 1 */ });
it('hard adds up to 2 exercises but stays within session minutes', () => {});
it('13-15 ignores hard', () => { expect(plan({ ageBand: '13_15', intensity: 'hard' })).toEqual(plan({ ageBand: '13_15' })); });
it('deload weeks are identical to normal', () => { /* weekIndex 4 deload week: hard plan === normal plan */ });
it('taper and fight week ignore hard', () => {});
it('red day recovery is identical to normal', () => { /* adjustForCheckIn(red) on hard and normal sessions yields equal exercises */ });
it('hard progression steps twice when top of range is hit', () => { expect(suggestLoad(bb, pe, logsHitTop, 'kg', true)).toBe(top + 2 * increment(bb, 'kg')); });
```

- [ ] **Step 2: Run** `npx jest __tests__/engine/hard.test.ts` and confirm FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest __tests__/engine` and confirm PASS. Normal snapshots must be unchanged. Run perf and confirm < 100 ms.
- [ ] **Step 5: Commit** `feat(engine): Hard intensity mode`

### Task 7: UI — Intensity switch

**Files:**
- Modify: `app/plan-settings.tsx`: a `Segmented` "Normal / Hard" with the Hard description copy from Global Constraints. Hidden when `ageBand === '13_15'`. Wrapped in `Locked` when not Pro. Saved with the rest of the draft, so the existing preview shows the change.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify.** `npx tsc --noEmit` is clean and `npm test` passes. Run the `run` skill: switch to Hard and see the preview's sets and exercise count rise.
- [ ] **Step 3: Commit** `feat(ui): Normal / Hard intensity switch`

---

## Phase C — Saved workouts: build + start anytime

### Task 8: SavedWorkout data layer

**Files:**
- Modify: `src/engine/types.ts`: `interface SavedWorkout { id: string; name: string; exercises: PlannedExercise[]; planUse: boolean }`
- Modify: `src/db/schema.ts`: migration v15 creates `saved_workouts (id TEXT PK, user_id TEXT, name TEXT NOT NULL, exercises TEXT NOT NULL, plan_use INTEGER NOT NULL DEFAULT 1, created_at, updated_at, deleted_at)`. Export `SAVED_WORKOUTS_VERSION = 15` and add the table to `ALL_TABLES`.
- Modify: `src/db/repos.ts`: `getSavedWorkouts(db): Promise<SavedWorkout[]>`, `saveSavedWorkout(db, w)`, `deleteSavedWorkout(db, id)` (soft delete), `parseSavedExercises(raw): PlannedExercise[]` (drops unknown ids and malformed rows)
- Modify: `src/sync/engine.ts`: `{ name: 'saved_workouts', columns: [...SYNC, 'name', 'exercises', 'plan_use'] }`
- Create: `supabase/migrations/20261201000000_saved_workouts.sql` (mirror `day_choices.sql`: RLS, `lww_guard`, indexes. `check (char_length(name) between 1 and 60)`)
- Modify: `src/state/AppData.tsx`: `data.savedWorkouts`. Actions `saveWorkout(w)`, `deleteWorkout(id)`.
- Test: `__tests__/db/repos.test.ts`, `migration.test.ts`, `sync.test.ts`, `serverLimits.test.ts` (if it enumerates synced tables)

- [ ] **Step 1: Write failing tests.** Round-trip a workout. Soft delete hides it. `parseSavedExercises('[{"exerciseId":"gone",...},{valid}]')` keeps only the valid row (Review Focus 2). Sync spec includes the table. Migration v15 creates the table.
- [ ] **Step 2: Run** `npx jest __tests__/db` and confirm FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** and confirm PASS.
- [ ] **Step 5: Commit** `feat(db): saved_workouts table, repo and sync`

### Task 9: My workouts UI (free)

**Files:**
- Create: `src/ui/ExerciseListEditor.tsx`. Extract the exercise list editing (rows, steppers, add via `ExercisePicker`, reorder or remove) from `app/workout-new.tsx` unchanged. Props: `{ list: PlannedExercise[]; onChange(list): void }`.
- Create: `src/state/startCustom.ts`. Extract `start` / `go` from `app/workout-new.tsx` into `useStartCustomWorkout(): (date: string, list: PlannedExercise[], from: string) => void`. It keeps the "This was the planned lift / Extra session" sheet.
- Create: `app/workouts.tsx`: the **My workouts** list (name, exercise count, Start button, tap to edit, "New workout").
- Create: `app/workout-edit.tsx`: name field (1–60 chars) + `ExerciseListEditor` + Save / Delete. Save is disabled when the name is empty or there are 0 exercises.
- Modify: `app/workout-new.tsx`: uses the two extracted pieces. Adds a fourth "From" option, "Saved workout".
- Modify: `app/summary/[id].tsx`: a "Save as workout" button that pre-fills `workout-edit` with the session's exercises.
- Modify: `app/plan-settings.tsx` and the Log tab (`app/(tabs)/log.tsx`): a row/button linking to `/workouts`.

- [ ] **Step 1:** Extract the editor and the start hook. `npm test` stays green, and `workout-new` behaves the same (Maestro `09_log_flex.yaml` passes).
- [ ] **Step 2:** Build `workouts.tsx` and `workout-edit.tsx`.
- [ ] **Step 3: Verify.** `npx tsc --noEmit` is clean. Run the `run` skill: create "My Push Day", start it today, confirm the logger opens with its exercises.
- [ ] **Step 4: Commit** `feat(ui): My workouts — build, save and start`

---

## Phase D — Saved workouts used by the plan

### Task 10: Engine — saved workouts as plan sessions

**Files:**
- Create: `src/engine/saved.ts`
- Modify: `src/engine/types.ts`: `PlannedSession.origin?: 'custom' | 'saved'`. `PlannedSession.savedWorkoutId?: string` (in memory only, not persisted). `ReasonCode` += `'saved_workout'` (param `name`). `PlanInput.savedWorkouts?: readonly SavedWorkout[]`.
- Modify: `src/engine/week.ts` `buildWeek`: per placement, after `dayPlan`, if `plan.template === undefined` and `matchSaved(...)` returns a workout, use `savedSession(...)` instead of `buildSession`. The progression, deload and safety steps that follow stay the same.
- Modify: `src/engine/favourites.ts`: already skips `origin === 'saved'` (Task 3). Also count favourites inside saved sessions as placed.
- Test: create `__tests__/engine/saved.test.ts`

**Interfaces:**
- Produces:
  - `savedSlot(w: SavedWorkout): { kind: SessionKind; variant?: Variant }`. Uses `inferKind`. For `upper`: only push patterns gives `variant: 'push'`, only pull patterns gives `variant: 'pull'`.
  - `inferRoles(exercises: PlannedExercise[]): PlannedExercise[]`. The first loaded compound (`squat|hinge|lunge|push_h|push_v|pull_h|pull_v` and `isLoaded`) is `main`. Other loaded compounds are `secondary`. The rest are `accessory`.
  - `matchSaved(slot: { kind: SessionKind; variant?: Variant }, phase: Phase, saved: readonly SavedWorkout[], weekIndex: number, occurrence: number): SavedWorkout | undefined`. Eligible plan kinds: `lower`, `upper` (exact variant match, including none), and `full_body` with variant `A | B` or none. Phases `taper | fight_week | recovery` never match. Only workouts with `planUse` are considered. With several matches (sorted by id), pick `(weekIndex + occurrence) % n`.
  - `savedSession(w: SavedWorkout, args: { date: string; kind: SessionKind; variant?: Variant; phase: Phase; profile: Profile }): PlannedSession`. `id = \`${date}-${kind}\``, `origin: 'saved'`, `savedWorkoutId`, exercises from `inferRoles` with sets/reps/RIR as built, reasons `[saved_workout {name}]`, `minutes = estimateMinutes(exercises)`. It is never trimmed. If `hardApplies`, every `targetRir` drops by 1 (floor 0, or 1 for new lifters). The main lift gets +1 set only if `estimateMinutes` stays ≤ `max(profile.sessionMinutes, built length)`.
  - `splitKinds(split: Split): { kind: SessionKind; variant?: Variant }[]` and `splitUses(profile: Profile, slot): boolean`, used for the "never uses" note. Check the kinds against `src/engine/schedule.ts` (`ppl` uses `LOW`, `PUSH`, `PULL`).

- [ ] **Step 1: Write failing tests**

```ts
it('a push-only saved workout replaces the plan push day', () => { /* ppl profile; saved push; the push session has origin 'saved', id `${date}-upper` */ });
it('never replaces lower_light, strength_endurance, power, recovery or full body C', () => {});
it('rotates two matching workouts week to week', () => {});
it('taper and fight week use Camp sessions', () => {});
it('keeps sets/reps as built and is not trimmed even when longer than sessionMinutes', () => {});
it('hard lowers RIR but never adds or changes exercises', () => {});
it('heavy-leg rules see inferred roles: only the first loaded compound is main', () => {});
it('a pain check-in still swaps exercises in a saved session', () => { /* adjustForCheckIn mild knee pain removes knee-loading exercises */ });
it('planUse false is never used', () => {});
it('splitUses: full body workout on a ppl split is false', () => {});
it('no saved workouts → plan identical to before', () => {});
```

- [ ] **Step 2: Run** `npx jest __tests__/engine/saved.test.ts` and confirm FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest __tests__/engine` and confirm PASS. Run perf with 10 saved workouts and 10 favourites and confirm < 100 ms.
- [ ] **Step 5: Commit** `feat(engine): plan uses saved workouts`

### Task 11: Wire saved workouts into the planner + UI

**Files:**
- Modify: `src/state/planCore.ts`: `planWeek` / `futurePlan` pass `savedWorkouts: enabled ? data.savedWorkouts ?? [] : []` (same gate as Task 4).
- Modify: `app/workout-edit.tsx`: a "Let the plan use this" switch (Pro-locked; free users see the lock). Below it, the note `Your split ({Split}) never uses {Kind}.` when `!splitUses(profile, savedSlot(w))`.
- Modify: `src/ui/SessionCard.tsx` and the Week / Today titles (`sessionTitle` in `src/ui/labels.ts`): when `origin === 'saved'`, show the workout's name (from the `saved_workout` reason param).
- Modify: `src/db/repos.ts` plan persistence: `planned_sessions.origin` already exists. Confirm `'saved'` round-trips, and add it to any origin check or parse.
- Create: `.maestro/15_saved_workouts.yaml`: create a push workout on a PPL plan, see its name on the Week view, start it from My workouts.
- Test: `__tests__/state/prefs.test.ts` (saved workouts gated by Pro), `__tests__/db/plan.test.ts` (origin 'saved' round-trip)

- [ ] **Step 1: Write failing tests.** Without Pro, `futurePlan` has no `origin: 'saved'` sessions. A stored plan with origin `'saved'` round-trips.
- [ ] **Step 2: Run** and confirm FAIL.
- [ ] **Step 3: Implement** the wiring and the UI.
- [ ] **Step 4: Verify.** `npm test` passes and `npx tsc --noEmit` is clean. `npm run sample` output is unchanged for existing fixtures. Run the `run` skill to walk the Maestro flow by hand.
- [ ] **Step 5: Commit** `feat: plan uses your saved workouts (Pro)`

### Task 12: Docs

- [ ] Update `README.md`: "Free vs Pro" (add the new Pro items and free saved workouts), the synced tables list (`saved_workouts`), and "Training model" (one line each for Hard, Every week/Never, saved workouts).
- [ ] Commit `docs: training preferences`
