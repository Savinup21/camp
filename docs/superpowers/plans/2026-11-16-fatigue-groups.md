# Fatigue Groups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Protect every body part a fight session needs (legs, press, pull, grip, neck — assumed from the sport), not just legs, by changing what a lifting day contains instead of only moving it.

**Architecture:** A new pure module `src/engine/groups.ts` owns fatigue groups: which exercises can load a group heavily, which planned exercises actually do (by role), what each sport needs, and how to lighten a session. Placement (`schedule.ts`) generalises its heavy-legs violations to per-group violations and, instead of downgrading a session kind, hands back the groups to lighten; `week.ts` applies the lightening. The shadow model, reveal, Week overlay, check-in and onboarding read groups.

**Tech Stack:** TypeScript (strict, no `any`), Expo / React Native, Jest + ts-jest, expo-sqlite (sql.js in tests), Supabase SQL migrations.

**Spec:** `docs/superpowers/specs/2026-11-16-fatigue-groups-design.md` (read §5a first — it overrides looser wording above it).

## Global Constraints

- Safety limits override everything and run last (`applyWeeklySafety`, `applySafety`); the 2-per-week heavy-**leg** cap stays legs-only.
- Deterministic: same inputs + same date → byte-identical plan. No randomness, no clock reads in the engine.
- No hard-coded sport words in any reason/screen copy; nouns come from `SESSION_WORD` / `GROUP_NOUN` in `src/engine/copy.ts`; every reason code renders for every sport.
- Logged history is immutable to the engine.
- `prior_lifting_days` is diagnostic only — `__tests__/state/plannerIsolation.test.ts` must keep passing unchanged.
- No medical claims; "shadow" is a scheduling heuristic.
- Perf: `__tests__/engine/perf.test.ts` — two weeks regenerated, median < 100 ms.
- Clock: am 07:00, pm 18:00, lift (no time) 18:00 — `src/engine/clock.ts`.
- Run `npm test` and `npm run typecheck` before every commit; both must be clean.

## Review Focus

1. **Bodyweight-only athlete, every lifting day blocked** (boxer, 5 medium/hard sessions) — expect every session non-empty with at least 3 exercises; lightening never drops a session to nothing. Test → Task 4.
2. **Sport sessions every day** (7 hard days) — plan still generates within the perf budget; each of legs/press/pull carries the "no clean slot" note; no exception. Test → Task 5.
3. **Legacy stored data** — planned exercises saved before this change have no `role`; old `prior_lifting_days` rows are `{day, heavyLegs}`. Expect: role-less strength exercises count as heavy-capable (conservative), old prior rows parse to the new shape. Tests → Task 2 and Task 8.
4. **One-week change after part of the week is logged** — logged sessions are byte-identical before/after regeneration; only open days get lightened. Test → Task 4.
5. **Sport `other`** — needs legs only: an upper day the evening before a hard `other` session keeps heavy pressing. Test → Task 4.

---

### Task 1: Fatigue groups core (`groups.ts`)

**Files:**
- Create: `src/engine/groups.ts`
- Modify: `src/engine/types.ts` (add `FatigueGroup`; `PlannedExercise.role?: Role`), `src/engine/copy.ts` (add `SPORT_NEEDS`, `GROUP_NOUN`), `src/engine/sessions.ts` (`buildSession` writes `role` on each `PlannedExercise`), `src/engine/index.ts` (export the new API)
- Test: `__tests__/engine/groups.test.ts`

**Interfaces:**
- Produces:
  - `type FatigueGroup = 'legs' | 'press' | 'pull' | 'grip' | 'neck'` (types.ts)
  - `MAIN_GROUPS: readonly FatigueGroup[] = ['legs', 'press', 'pull']`
  - `heavyCapable(ex: Exercise): FatigueGroup[]` — spec §3.1 + §5a.2: `type !== 'strength'` → `[]`; legs ⇐ `squat|hinge|lunge` and loaded (today's `lowerBodyHeavy` rule); press ⇐ `push_h|push_v` and loaded; pull ⇐ `pull_h|pull_v` (bodyweight counts); grip ⇐ `hinge` heavy-legs-capable OR pull-capable; neck ⇐ never (isometric under safety).
  - `castsHeavy(pe: PlannedExercise): boolean` — `pe.role === 'main' || pe.role === 'secondary' || pe.role === undefined` (undefined = legacy, conservative).
  - `heavyGroups(s: PlannedSession): FatigueGroup[]` — sorted, deduped union of `heavyCapable` over exercises with `castsHeavy && !pe.skipped`.
  - `lightenGroups(s: PlannedSession, groups: readonly FatigueGroup[], profile: Profile): PlannedSession` — every planned exercise that casts heavy on any of `groups` is re-prescribed with `prescribe('endurance', s.phase, s.kind, ex, goalOf(profile))` and `role: 'endurance'`; exercise id kept; nothing removed. Returns `s` unchanged (same object) when nothing matched.
  - `SPORT_NEEDS: Record<Sport, FatigueGroup[]>` — boxing/kickboxing/muay_thai `['press','legs']`; bjj/wrestling `['grip','pull','neck','legs']`; mma `['press','pull','grip','legs']`; other `['legs']`.
  - `GROUP_NOUN: Record<FatigueGroup, string>` — legs `'heavy legs'`, press `'heavy pressing'`, pull `'heavy pulling'`, grip `'heavy grip work'`, neck `'neck work'`; `groupPhrase(gs: readonly FatigueGroup[]): string` joins with `' and '` (e.g. `'heavy pressing and heavy pulling'`).
- `lowerBodyHeavy` stays on `Exercise` unchanged (alias of legs-capable); do not remove in this plan.

- [ ] **Step 1: Write the failing tests** — `groups.test.ts`:
  - Pick fixtures by property, not id (`EXERCISES.find(...)`): a loaded `squat` strength lift → exactly `['legs']`; a loaded `hinge` strength lift with `lowerBodyHeavy` → `['grip','legs']` (sorted); `['press']` for a loaded `push_h` strength lift (find one via `EXERCISES.find(e => e.pattern === 'push_h' && e.type === 'strength' && isLoaded(e))`), `['grip','pull']` for a `pull_v` strength lift, `[]` for every `type: 'accessory'` exercise (loop over `EXERCISES`), `[]` for every `power` exercise.
  - Table test over every library exercise (`EXERCISES` and `FORMX_EXERCISES`): `heavyCapable(ex).includes('legs') === ex.lowerBodyHeavy` — keeps the legs rule identical to today.
  - `heavyGroups` of a built `full_a` session for a full-gym profile contains `'legs'`; of a `strength_endurance` session is `[]`.
  - `lightenGroups(upperSession, ['press'], profile)`: no exercise in the result has `castsHeavy && heavyCapable includes 'press'`; pulling exercises keep their role and reps; exercise count unchanged; `lightenGroups(s, [], p) === s`.
  - `SPORT_NEEDS` has an entry for all 7 sports; `groupPhrase(['press','pull'])` → `'heavy pressing and heavy pulling'`.
  - `buildSession` sets `role` on every exercise.
- [ ] **Step 2: Run** `npx jest __tests__/engine/groups.test.ts` — expect FAIL (module missing).
- [ ] **Step 3: Implement** the interfaces above. `prescribe` is already exported from `src/engine/sessions.ts`; `goalOf` too.
- [ ] **Step 4: Run** `npx jest __tests__/engine/groups.test.ts && npm test && npm run typecheck` — PASS (adding `role` changes snapshot JSON: update `__tests__/engine/__snapshots__` only where the sole diff is the new `role` field; inspect each diff).
- [ ] **Step 5: Commit** `feat(engine): fatigue groups — heavy-capable exercises, sport needs, lighten`

---

### Task 2: Persist `role` on planned exercises

**Files:**
- Modify: `src/db/schema.ts` (migration v11), `src/db/planRows.ts` (read/write `role`), `src/sync/engine.ts` (`planned_exercises` columns + `'role'`)
- Create: `supabase/migrations/20261125000000_planned_role.sql`
- Test: `__tests__/db/plannedRole.test.ts`

**Interfaces:**
- Consumes: `PlannedExercise.role?: Role` (Task 1).
- Produces: `planned_exercises.role TEXT NULL` locally and on the server; `readPlanned` returns `role` when set, omits it when NULL.

- [ ] **Step 1: Failing tests** — (a) `PLANNED_ROLE_VERSION === MIGRATIONS.length`; (b) the `mvpDb()` fixture (`__tests__/db/mvpFixture.ts`) migrated to v10 then to latest keeps every row of every table identical (copy the dump/strip pattern from `__tests__/db/priorLifting.test.ts`) and `role` is NULL on old rows; (c) write a planned session with roles → read back identical incl. roles; (d) a row with NULL role reads back with no `role` key and `heavyGroups` treats its strength lifts as heavy-capable; (e) the Supabase migration text matches `/alter table public\.planned_exercises add column if not exists role text/i` and sync columns contain `'role'`.
- [ ] **Step 2: Run** `npx jest __tests__/db/plannedRole.test.ts` — FAIL.
- [ ] **Step 3: Implement** v11 as an idempotent function migration (`PRAGMA table_info` check, like v10), export `PLANNED_ROLE_VERSION = 11`; Supabase migration with a column comment; planRows + sync columns.
- [ ] **Step 4: Run** `npm test && npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(db): store planned exercise role (v11 + Supabase)`

---

### Task 3: Protection windows per group

**Files:**
- Modify: `src/engine/schedule.ts`
- Test: `__tests__/engine/protection.test.ts`

**Interfaces:**
- Consumes: `SPORT_NEEDS`, `FatigueGroup` (Task 1).
- Produces (all in `schedule.ts`):
  - `blockedGroups(ctx: Pick<PlaceContext, 'sessions' | 'nextWeek'>, d: number, needs: readonly FatigueGroup[]): FatigueGroup[]` — groups that may not be loaded heavily by a lift on day `d` (0–6; reads `d+1`, `d+2` into next week via `nextWeek ?? sessions`). Spec §3.3: hard session on `d` or `d+1`, or hard **am** on `d+2` → all `needs`; moderate/varies on `d` or `d+1` → all `needs`; technical → nothing. Returns `[]` or `needs` (sorted).
  - `groupsWithoutCleanDay(sessions: readonly SportSession[], needs: readonly FatigueGroup[]): FatigueGroup[]` — main groups (`MAIN_GROUPS ∩ needs`) for which every weekday 0–6 is blocked (recurring week). Replaces `cleanHeavyDays` (keep `cleanHeavyDays` as `= days where legs isn't blocked under hard-only rules` until Task 8 removes its last caller).
- `PlaceContext` gains `needs: readonly FatigueGroup[]` and `blockedFromLastWeek: Partial<Record<Weekday, FatigueGroup[]>>` (replaces `blockedHeavy: Weekday[]`).

- [ ] **Step 1: Failing tests** — boxer needs `['legs','press']`:
  - hard pm Thu (3): `blockedGroups(.., 3)` and `(.., 2)` → `['legs','press']`; `(.., 1)` → `[]`. Hard **am** Thu: `(.., 1)` → `['legs','press']`, `(.., 0)` → `[]`.
  - moderate pm Thu: day 3 and 2 blocked; day 1 → `[]` (even for an am moderate session — medium never reaches two days back).
  - varies behaves like moderate; technical blocks nothing.
  - week boundary: hard am **next** Monday blocks this Saturday (`d=5`, `d+2=7`) and Sunday; via `nextWeek` when given, else this week's Monday.
  - `groupsWithoutCleanDay` for 7 hard days → `['legs','press']`; for hard Tue/Thu pm → `[]`; for bjj with 7 moderate days → `['legs','pull']` (main groups only, sorted).
- [ ] **Step 2: Run** `npx jest __tests__/engine/protection.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Keep `heavyViolations` for now (Task 4 replaces it).
- [ ] **Step 4: Run** `npm test && npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(engine): per-group protection windows`

---

### Task 4: Placement by groups — keep the day, lighten its content

**Files:**
- Modify: `src/engine/schedule.ts` (`slotGroups`, `violations`, `score`, `heavyConflicts` → `lightenFor`, `finalize`, `placeSessions`), `src/engine/week.ts` (`buildWeek` passes `needs`, per-group carry-over, applies `lightenGroups`), `src/engine/types.ts` + `src/engine/reasons.ts` (new reason `groups_light_today`)
- Test: `__tests__/engine/placementGroups.test.ts`; update `__tests__/engine/schedule.test.ts`, `__tests__/engine/v1.test.ts`, `__tests__/engine/sample-weeks.test.ts` snapshots where they assert the old `strength_endurance` / `lower_light` downgrade

**Interfaces:**
- Consumes: Task 1 (`heavyCapable`, `lightenGroups`, `SPORT_NEEDS`), Task 3 (`blockedGroups`, new `PlaceContext` fields).
- Produces:
  - `slotGroups(slot: Slotted): FatigueGroup[]` — groups the kind's template loads heavily: union over `TEMPLATES[templateFor(kind, variant)]` slots with `role` `main|secondary`, `types` including `'strength'`, mapping patterns `squat|lunge → legs`, `hinge → legs,grip` (only when the slot isn't `heavy: 'avoid'`), `push_h|push_v → press`, `pull_h|pull_v → pull,grip`. Precompute once per key (module-level map). Replaces `isHeavy` for placement; keep `isHeavy` exported only if still referenced.
  - `Placement` loses `conflict`/downgrade meaning: add `lighten: FatigueGroup[]` (= `slotGroups ∩ blockedGroups(d)`), keep `conflict: boolean` = `lighten.length > 0` for analytics `adjustedBy: 'schedule_conflict'`.
  - Violations (each +1): a group in `slotGroups(slot) ∩ blockedGroups(d)`; same group heavy on two days with `gap < 2` (per group, including `fixed` days and `blockedFromLastWeek`); `hardPm(d)` (unchanged, still a hard violation).
  - Kinds are never downgraded (`finalize` keeps `slot`); `why` = existing `explain(...)`; when `lighten` is non-empty, prepend note `reason('groups_light_today', { what: groupPhrase(lighten), next: WEEKDAY_NAMES[nextDay], session })` — copy: `` `${cap(what)} light today — fresh for ${next}’s ${session}.` `` (`next`/`session` from the nearest blocking sport session; `session` = `SESSION_WORD[sport]`).
  - `buildWeek`: `needs = SPORT_NEEDS[profile.sport]`; after `buildSession`/progression/deload and **before** `applyWeeklySafety`, `s = lightenGroups(s, placement.lighten, profile)`; carry-over: groups heavy on last week's Sat/Sun (`heavyGroups` of `input.sessions` or the previous built week) block those groups on Monday (Sunday) / are spacing neighbours.
- `PlanInput` / `generatePlan` signatures unchanged.

- [ ] **Step 1: Failing tests** (`placementGroups.test.ts`, boxer unless stated):
  - medium bag Tue pm (`[[1,'moderate']]`), 3 days, full gym: no generated session on Mon or Tue has `press` or `legs` in `heavyGroups` (it may exist, lightened).
  - an `upper` kind that lands the day before hard sparring keeps `heavyGroups` ⊇ `['pull']` and excludes `'press'`, and its notes contain a rendered `groups_light_today`.
  - grappler (`bjj`) the day before hard rolling: no `pull`/`grip`/`legs` heavy; pressing may stay heavy.
  - kinds are preserved: across a sweep, no session kind is `strength_endurance` or `lower_light` unless the split/camp mix asked for it (compare to `kindMix` output).
  - per-group spacing: no two consecutive days both heavy on the same group (sweep).
  - Review Focus 1: bodyweight-only boxer, sessions Mon–Fri alternating hard/moderate, 5 lifting days → every session has ≥ 3 exercises.
  - Review Focus 4: week with Mon/Tue logged (`sessions` = runs), add a one-week hard session Thu → logged Mon/Tue sessions are deep-equal to before; Wed is lightened.
  - Review Focus 5: sport `other`, hard Thu pm → an upper day on Wed keeps `press` heavy.
  - determinism: same input twice → identical JSON.
- [ ] **Step 2: Run** `npx jest __tests__/engine/placementGroups.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Compute `blockedGroups` for days −1..8 once per `placeSessions` call (array) — the brute force calls `violations` per permutation.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. Fix legacy tests that assert the downgrade: replace with the new expectation (kind kept, groups lightened); re-record `sample-weeks` snapshots only after reading each diff. `perf.test.ts` must pass.
- [ ] **Step 5: Commit** `feat(engine): place by fatigue group; lighten blocked groups instead of downgrading`

---

### Task 5: Weekly coverage guarantee

**Files:**
- Modify: `src/engine/week.ts` (post-safety check in `buildWeek`), `src/engine/types.ts` + `src/engine/reasons.ts` (reason `no_clean_slot_group`)
- Test: `__tests__/engine/coverage.test.ts`

**Interfaces:**
- Consumes: `heavyGroups`, `MAIN_GROUPS`, `slotGroups`, `groupPhrase`.
- Produces: `missingMainGroups(week: readonly PlannedSession[], mix: readonly Slotted[], phase: Phase): FatigueGroup[]` (exported from `week.ts`) — groups in `MAIN_GROUPS` that (a) at least one kind in `mix` can load (`slotGroups`), (b) appear in no session's `heavyGroups` after safety, (c) were not removed by safety (no session in the week has an `adjustedBy` starting with `safety_` touching that group — simplest: skip the whole check when any session has `safety_age`, `safety_new_lifter`, `safety_event_proximity` or `safety_recovery`), and (d) phase is `general | base | max_strength | power`. The first open session of the week gets one note per missing group: `reason('no_clean_slot_group', { what: GROUP_NOUN[g] })` — copy `` `No clean slot for ${what} this week — kept it light.` ``.

- [ ] **Step 1: Failing tests** — boxer, 7 hard pm days, 3 days full gym → notes include `No clean slot for heavy pressing this week — kept it light.` and the legs equivalent (Review Focus 2; also assert the call returns in < 100 ms median over 5 runs); boxer hard Tue/Thu pm → no `no_clean_slot_group`; taper phase (camp 10 days out) → no note; 13–15 age band → no note; a split that never presses (none exists in `splitMix` today — assert via a synthetic `mix` of `[LOW]` that press is not reported).
- [ ] **Step 2: Run** `npx jest __tests__/engine/coverage.test.ts` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(engine): weekly heavy coverage for legs/press/pull, or say so`

---

### Task 6: Shadow by group + engine/shadow invariant

**Files:**
- Modify: `src/engine/shadow.ts`, `src/engine/reasons.ts` (shadow copy gets `{what}`), `src/ui/shadowLayout.ts` (`LiftMark.heavy: boolean` derived from `groups.length > 0`; add `groups`)
- Test: update `__tests__/engine/shadow.test.ts`; create `__tests__/engine/groupInvariant.test.ts`

**Interfaces:**
- Consumes: `heavyGroups`, `SPORT_NEEDS`, `GROUP_NOUN`, `groupPhrase`.
- Produces:
  - `ShadowSource = { id; date; heavy: FatigueGroup[]; timeOfDay? }` (replaces `heavyLegs`).
  - A source affects a sport session only through `heavy ∩ SPORT_NEEDS[sport]`; non-empty intersection → existing shadow maths.
  - **Medium reconcile (§3.3, §5a):** for `moderate`/`varies` sessions a conflict is reported only when `hoursAfter <= SHADOW_FULL_HOURS` (24); hard sessions unchanged.
  - `ShadowConflict.groups: FatigueGroup[]` (the intersection).
  - Copy (all with `what = groupPhrase(groups)`, capitalised where it starts the sentence): `shadow_severe` `` `${What} ${hours} hours before ${session} — you’ll arrive flat.` ``; `shadow_moderate` `` `Still carrying ${what} into ${session}.` ``; `shadow_same_day` `` `${What} the same day as ${session} — fine after it, not before.` ``; `shadow_moved` `` `Moved ${what} to ${day} so it clears ${session}.` ``; `shadow_removed` `` `No heavy work your ${session} needs this week, so nothing shadows it.` ``; `shadow_clear` `` `Your hard ${session} days are clear of heavy work.` ``.
  - `liftingFromPlan(sessions)` uses `heavyGroups`.

- [ ] **Step 1: Failing tests** — in `shadow.test.ts`, migrate fixtures to `heavy: [...]`; add: a `['press']` source does not shadow a bjj session (`needs` lacks press) but does shadow boxing; a moderate session 37h after a lift → no conflict; 24h → conflict; conflicts expose `groups`. `groupInvariant.test.ts`: for every `Sport` × 60 seeded random am/pm schedules (reuse the `rng(seed)` helper pattern from `shadow.test.ts`) × lifting days 2–6: `generatePlan` → `computeShadows` → `hardSessionsShadowed === 0` and no conflict with intensity `moderate|varies`. Every shadow reason renders for every sport × every group with no missing token and no sport word in the template (extend the existing sport-token test).
- [ ] **Step 2: Run** `npx jest __tests__/engine/shadow.test.ts __tests__/engine/groupInvariant.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Keep the snapshot test: re-record only after confirming the diff is `heavy`/`groups`.
- [ ] **Step 4: Run** `npm test && npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(shadow): shadows by fatigue group; medium sessions warn within 24h only`

---

### Task 7: Check-in protects every needed group

**Files:**
- Modify: `src/engine/readiness.ts` (`aroundTraining`), copy of `hard_training_soon` / `lift_before_training` / `hard_sport_today` in `src/engine/reasons.ts` (take `{what}`)
- Test: update `__tests__/engine/readiness.test.ts`, `__tests__/engine/hardSoon.test.ts`

**Interfaces:**
- Consumes: `lightenGroups`, `SPORT_NEEDS`, `groupPhrase`.
- Produces: `aroundTraining` lightens `SPORT_NEEDS[ctx.profile.sport]` instead of `replaceWhere(... lowerBodyHeavy ...)`. Copy e.g. `hard_training_soon`: `` `Hard training coming up — ${what} kept light so you’re fresh for it.` ``.

- [ ] **Step 1: Failing tests** — boxer upper session + `hardSoon: true` → no exercise casts heavy `press` or `legs`; pulling stays heavy; bjj lower session + `hardSoon` → no heavy `legs`/`grip`; no check-in flag → session unchanged (same object).
- [ ] **Step 2: Run** the two test files — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(check-in): hard-training protection covers every group the sport needs`

---

### Task 8: Prior lifting by day type; reveal and Week overlay by group

**Files:**
- Modify: `src/engine/types.ts` (`PriorLiftingDay`), `src/db/repos.ts` (`parsePriorLifting`), `src/engine/shadow.ts` (`liftingFromPrior`), `src/state/priorLifting.ts`, `src/state/reveal.ts`, `src/state/weekShadow.ts`, `src/engine/schedule.ts` (remove `cleanHeavyDays` once unused)
- Test: update `__tests__/db/priorLifting.test.ts`, `__tests__/state/priorLifting.test.ts`, `__tests__/state/reveal.test.ts`, `__tests__/state/weekShadow.test.ts`, `__tests__/state/plannerIsolation.test.ts` (fixtures only — assertions unchanged)

**Interfaces:**
- Produces:
  - `type PriorDayType = 'legs' | 'push' | 'pull' | 'full'`; `PriorLiftingDay = { day: Weekday; type: PriorDayType; heavy: boolean }`.
  - `PRIOR_GROUPS: Record<PriorDayType, FatigueGroup[]>` = legs `['legs']`, push `['press']`, pull `['grip','pull']`, full `['legs','press','pull']` (in `src/engine/groups.ts`).
  - `parsePriorLifting` accepts both shapes; legacy `{day, heavyLegs:true}` → `{day, type:'legs', heavy:true}`, `{day, heavyLegs:false|absent}` → `{day, type:'full', heavy:false}`; new-shape invalid `type` → drop the entry.
  - `liftingFromPrior` → `heavy: p.heavy ? PRIOR_GROUPS[p.type] : []`.
  - `state/priorLifting.ts`: `togglePriorDay(p, day)` adds `{day, type:'full', heavy:false}`; `setPriorType(p, day, type)`; `togglePriorHeavy(p, day)` (heavy defaults **false**); `priorSummary` → `'3 lifting days · 2 heavy'`; `priorRowLabel(label, entry)` → `'Wed: push, heavy. Tap to remove'`; `priorLiftingProps` → `{ entered, days, heavyDays, legs, push, pull, full }` (counts).
  - `reveal.ts`: `moved` uses the first Camp source whose groups intersect the athlete's needs → `shadow_moved { what, day, session }`; `no_slot` ⇔ `groupsWithoutCleanDay(sport, needs)` intersects the groups that shadowed the athlete's week; `removed` ⇔ Camp has no heavy needed group in the week.
  - `weekShadow.ts`: "no clean slot" line ⇔ `groupsWithoutCleanDay(...)` non-empty.

- [ ] **Step 1: Failing tests** — parser: legacy rows (Review Focus 3) and new rows round-trip; a stored prior row with `type:'bogus'` dropped; reveal fixtures: boxer marks Wed `push` heavy, hard Thu pm → `case 'moved'`, reason `what` = `'heavy pressing'`; Wed `push` **not** heavy → `case 'clean'` (never invent a conflict); bjj marks Wed `push` heavy, hard Thu → clean (bjj doesn't need press); 6 hard days → `no_slot`; planner isolation unchanged and green.
- [ ] **Step 2: Run** the updated test files — FAIL.
- [ ] **Step 3: Implement.** No SQL migration (same TEXT column).
- [ ] **Step 4: Run** `npm test && npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat(prior-lifting): day type + heavy switch; reveal and Week read groups`

---

### Task 9: UI — onboarding day types, group labels on the timeline, analytics, docs

**Files:**
- Modify: `app/(onboarding)/lifting.tsx`, `src/ui/ShadowTimeline.tsx` (lift block short label from groups: `LEG`/`PRS`/`PUL`/`FUL`), `.maestro/11_shadow_reveal.yaml`, `.maestro/13_shadow_reduced_motion.yaml`, `docs/ANALYTICS.md`, `docs/SPEC.md` (onboarding step 10 text; planning rules), `docs/DEVICE_TEST.md` (new checks)
- Test: `__tests__/state/priorLifting.test.ts` (copy), Maestro flows (YAML parse check)

**Interfaces:**
- Consumes: Task 8 helpers.
- Produces: the lifting step row: tap row → marks day (`full`, not heavy); a `Segmented` (from `src/ui/controls.tsx`) with `Legs / Push / Pull / Full` appears on a marked row; a `Heavy` switch (`accessibilityRole="switch"`, label `Heavy on {Day}`) beside it, off by default. Hint text: `Heavy = your main lifts for that day, close to your limit. Leave it off for light or technique days.`

- [ ] **Step 1: Failing test** — `priorRowLabel('Wed', {day:2,type:'push',heavy:true})` → `'Wed: push, heavy. Tap to remove'`; `priorSummary` cases; hint has no sport word.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** the screen and timeline label; update Maestro: flow 11 marks Mon `Legs` + Heavy and Wed `Push` + Heavy (taps `Mon: no lifting. Tap to add`, `Legs`, `Heavy on Mon`, …) and asserts `Moved heavy` (regex `Moved .* to .*day so it clears sparring.`); flow 13 same taps.
- [ ] **Step 4: Run** `npm test && npm run typecheck`; `python -c "import yaml,glob;[list(yaml.safe_load_all(open(f,encoding='utf8'))) for f in glob.glob('.maestro/*.yaml')]"`; build the iOS bundle through Metro (`curl -s -o /dev/null -w '%{http_code}' "http://localhost:8081/node_modules/expo-router/entry.bundle?platform=ios&dev=true&minify=false"` → `200`) if the dev server is running.
- [ ] **Step 5: Commit** `feat(onboarding): prior lifting by day type; group labels; docs`

---

## Self-review notes

- Spec coverage: §3.1 → T1; §3.2 → T1; §3.3 → T3 (+ reconcile T6); §3.4 → T4; §3.5 → T5; §3.6 reasons/shadow/reveal/Week/check-in → T4, T6, T7, T8; §3.7 → T8, T9; §4 constraints → Global Constraints; §5 tests → spread per task (invariant sweep T6, coverage T5, check-in T7, prior parser T8, perf T4/T5, Maestro T9); §5a.1 → T1/T2; §5a.2 → T1; §5a.3 → T4; §5a.4 → T4.
- Release note for existing users (plans change on next regeneration) belongs in the PR description at the end, not a task.
