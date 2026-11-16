# Fatigue groups: protect every body part a session needs, not just legs

Status: approved in conversation 2026-11-16. Builds on the shadow timeline (brief `camp-shadow`, milestones 0–6,
commits a6ad932 → 043be88). Where this document and the shadow brief disagree, this document wins.

## 1. Why

Camp's planning protects fight training from exactly one thing: heavy leg work landing too close to a hard
session (`lowerBodyHeavy`, the 48h shadow, `heavy_before_hard`, the reveal). The owner's real experience was
different: **heavy shoulder and triceps work ruined sparring and bag work.** Legs are one case of a general rule:

> Every lift tires certain body parts. Every session needs certain body parts fresh.
> Don't put heavy work on a body part in the window before a session that needs it.

Bag work is the telling case. Athletes enter it as **medium**, and today the engine only protects **hard** days,
so it happily schedules heavy pressing the evening before a bag session.

Success: the day before a boxer's sparring is never heavy pressing; the day before a grappler's hard rolling is
never heavy pulling or grip; strength still progresses because each main movement still gets heavy work every
week, and when it can't, Camp says so.

## 2. Goals, non-goals, anti-goals

**Goals**
- Generalise "heavy legs" to a small set of **fatigue groups** (§3.1).
- Each sport needs certain groups fresh, **assumed from the sport** — the athlete does not tag sessions (§3.2).
- Protect **hard** and **medium** sessions, at different strengths (§3.3).
- **Keep the day, change what's in it**: when a lifting day sits in a session's window, its heavy work moves to
  groups that session doesn't need; the day is not moved away (§3.4).
- Each main movement — **legs, press, pull** — gets at least one heavy slot per week, or Camp says plainly that
  it couldn't (§3.5).
- Shadow timeline, reveal, Week overlay, check-in adjustments and reason copy all speak in groups, not just legs.
- Onboarding "Do you lift already?" records what each day was (§3.7).

**Non-goals**
- Per-session tagging by the athlete ("this Tuesday is punching").
- Muscle-level granularity (biceps vs triceps separately). Groups are deliberately coarse.
- Measuring fatigue. The shadow stays a scheduling heuristic.

**Anti-goals (a failure even if it "works")**
- Inventing a conflict the athlete didn't tell us about, or that Camp's own plan doesn't have.
- Strength silently stalling because every pressing day got swapped out with no message.
- Any medical claim; any hard-coded sport word in copy.

## 3. Design

### 3.1 Fatigue groups

`FatigueGroup = 'legs' | 'press' | 'pull' | 'grip' | 'neck'`

Each exercise gets `heavy: FatigueGroup[]` — the groups it loads **heavily**. Derive it in one place from data the
library already has (`pattern`, `type`, loaded or not), the same way `lowerBodyHeavy` is derived today in
`src/engine/library.ts` and set by hand in `src/engine/exercises.ts`:

| Group | Heavy when |
|---|---|
| legs | `squat`, `hinge`, `lunge` — strength type, loaded (today's `lowerBodyHeavy` rule, unchanged) |
| press | `push_h`, `push_v` — strength type, loaded |
| pull | `pull_h`, `pull_v` — strength type (bodyweight pull-ups count: they're heavy for most) |
| grip | `grip`, `carry`; also heavy `hinge` (deadlift family) |
| neck | `neck` — but neck work is isometric-only under safety, so in practice it never casts a heavy shadow |

Accessories, mobility, recovery and core never cast a shadow. Power work (jumps, throws, speed lifts) does not
cast a shadow (decided: power is short and fast, and is the work Camp *wants* near fight training).

`lowerBodyHeavy` stays as a derived alias (`heavy.includes('legs')`) so nothing reading it breaks during the change;
remove it when nothing reads it. `hasHeavyLegs(session)` generalises to `heavyGroups(session): FatigueGroup[]`.

Edge cases (landmine press, push press, weighted dips, farmer carries' leg load, etc.) are the builder's call, as
long as each is decided once, in data, and covered by a test.

### 3.2 What each sport needs fresh (assumed from the sport)

Data, in the engine (beside `SESSION_WORD` / `HARD_WORD` in `src/engine/copy.ts`), `SPORT_NEEDS: Record<Sport, FatigueGroup[]>`:

| Sport | Needs fresh |
|---|---|
| boxing, kickboxing, muay_thai | press, legs |
| bjj, wrestling | grip, pull, neck, legs |
| mma | press, pull, grip, legs |
| other | legs (today's behaviour; we know nothing else about the sport) |

The owner approved the boxing and grappling rows; the MMA and "other" rows are this document's call and are
meant to be tuned. Every session of a sport needs the same groups — intensity sets *how strongly* (§3.3), not *what*.

### 3.3 Protection strength

All times use the existing clock assumptions (`src/engine/clock.ts`: am 07:00, pm 18:00, unknown/lift 18:00).

| Session intensity | Rule for heavy work on a group the sport needs |
|---|---|
| **hard** | Not on the session's day, not the day before, and not two days before when the session is a morning one. (Exactly today's heavy-legs rule from milestone 1, applied to every needed group.) |
| **moderate**, **varies** | Not on the session's day and not the day before. Two days before is fine. ("Not the evening before; the night before gets lighter work for those groups.") |
| **technical** | No protection. |

`varies` is treated as moderate (decided earlier for the shadow headline; consistent here).

**Engine and shadow must agree.** Camp's own plan must never show a shadow warning on a session its own rules
protect. Today the shadow gives a moderate session two days before (37h from a pm lift to an am session) a
"moderate" warning; under §3.3 that placement is legal. The builder decides how to reconcile (e.g. raise the
warning threshold for medium sessions, or map medium protection to "shadow strength ≥ 0.5") — but the invariant
test from milestone 1 (*Camp never shadows a hard session*) extends to: **Camp's plan never produces a counted
shadow on a hard session, and never a warning on a medium session, for any needed group** — across all sports,
random schedules, and 2–6 lifting days.

The headline count ("In N of your M hard {session} sessions…") keeps its meaning: hard sessions only, now under a
shadow from **any** group that sport needs.

### 3.4 Keep the day, change what's in it

Today: placement picks days for a *kind mix* (full body A/B/C, upper, lower, power, …) and moves or downgrades
heavy-leg kinds to dodge hard days. With several protected groups, a boxer with 3–4 sessions a week has almost
no day that is clean for everything, so "move it" no longer works.

New behaviour:

1. **Days.** Lifting days are placed as today, by the existing soft preferences (rest days first, avoid evening-
   before-hard-pm, spacing). Placement no longer rejects a day just because it sits in a session's window.
2. **Blocked groups per day.** For each placed day, compute the groups that may not be loaded heavily that day
   (union over upcoming sessions per §3.3, including next week's Monday/Tuesday, using the one-week-change
   aware schedules already passed to placement).
3. **Kind assignment.** The athlete's split (goal / split / camp phase → kind mix) is still the menu. Assign the
   kinds to days so that each kind's **heavy groups** land on days where they are free, maximising heavy coverage
   (generalise today's brute-force `violations` / `score` search; a "violation" is a heavy group on a day that
   blocks it).
4. **Content.** When a kind still lands on a day that blocks some of its groups, the session is built with those
   groups' main lifts swapped to non-heavy variants (lighter / single-limb / tempo / accessory), and the session's
   other groups keep their heavy work. Example: an upper day before sparring keeps heavy pulling and swaps heavy
   pressing for light pressing. This generalises today's `schedule_conflict` → strength-endurance downgrade, which
   only exists for legs.
5. **Safety runs last and wins**, unchanged: weekly heavy-leg cap, age bands, new-lifter weeks, fight proximity,
   neck isometrics. If safety removes heavy work, that is not a "conflict".

### 3.5 Weekly coverage guarantee

After planning a week, each of **legs, press, pull** must have at least one heavy slot — unless safety or the camp
phase removes it (taper, fight week, technique weeks, youth limits), or the athlete lifts fewer days than the
split can cover. When a main movement ends up with **no** heavy slot for schedule reasons, the plan carries an
explicit reason line ("No clean slot for heavy pressing this week — kept it light."), shown on the Week screen and
in the reveal. It is never dropped silently. Grip and neck have no guarantee.

### 3.6 Reasons, shadow, reveal, Week, check-in

- **Reason codes** take a `{group}` token with a noun per group ("heavy legs", "heavy pressing", "heavy pulling",
  "heavy grip work"). Existing leg-specific codes (`heavy_before_hard`, `light_before_hard`, `schedule_conflict*`,
  `safety_heavy_legs`, `hard_training_soon`, `shadow_*`) are generalised or joined by group-aware siblings; every
  code still renders for every sport with no missing token (existing test pattern). Example day line:
  "Pull and core today — shoulders stay fresh for Thursday's {session}."
- **Shadow** (`src/engine/shadow.ts`): `ShadowSource.heavyLegs: boolean` becomes `heavy: FatigueGroup[]`. A source
  shadows a sport session only through groups that sport needs. A conflict records which group(s). Copy names the
  group ("Heavy pressing 13 hours before {session} — you'll arrive flat.").
- **Reveal** (onboarding `building`) and **Week overlay**: same visuals; lift blocks show their group(s) (colour or
  short label — builder's call within the existing Style B look); the "moved" line names the group ("Moved heavy
  pressing to Friday so it clears {session}."). The reveal cases (skipped / clean / moved / removed / no_slot) keep
  their meaning; "no slot" now means no clean day for at least one main movement the athlete's week shadows.
- **Check-in** ("Hard training later today or tomorrow?" = yes, legacy "lifting before training", "hard session
  already done"): today these swap heavy legs out; they now swap out heavy work on **every group the sport needs**.

### 3.7 Onboarding: "Do you lift already?"

Each marked day records **what it was**: one tap among **Legs, Push, Pull, Full body**, plus one **Heavy** switch,
**off by default**. Only days marked heavy cast a shadow in the reveal (never invent a conflict).

Mapping to groups for the comparison: Legs → legs; Push → press; Pull → pull, grip; Full body → legs, press, pull.
(A "Legs" day isn't assumed to include deadlifts, so it doesn't add grip — we don't infer what we weren't told.)

Storage stays `profile.prior_lifting_days` (TEXT JSON, diagnostic only, never read by the planner — the planner
isolation test must keep passing). New entry shape `{ day: 0-6, type: 'legs'|'push'|'pull'|'full', heavy: boolean }`.
The tolerant parser reads old entries `{ day, heavyLegs }` as `{ type: 'legs', heavy: true }` when `heavyLegs` was
true and `{ type: 'full', heavy: false }` when false. No SQL migration needed (same column). The draft and the
local/Supabase column are unchanged.

## 4. Constraints (inherited, still binding)

- Safety limits override everything and run last.
- Deterministic engine: same inputs + same date → identical plan. No LLM calls.
- No hard-coded sport words; group nouns and sport needs live in engine data; every new reason code renders for
  every sport.
- Logged history is immutable to the engine.
- Prior lifting is diagnostic only — never an input to planning.
- No medical claims; the shadow is a scheduling heuristic.
- Performance: the existing budget (`__tests__/engine/perf.test.ts`, two weeks regenerated in < 100 ms median in
  Node) still holds. The kind-assignment search must stay within it.
- Existing users: plans will change on the next regeneration (more swaps before medium sessions; pressing moved
  away from striking days). Logged sessions are untouched. Say so in the release notes.

## 5. Tests the change must ship with

- Group derivation: every exercise in the library has the expected `heavy` groups (table-driven; edge cases listed).
- Sport needs: every sport has an entry; copy renders for every sport × group.
- Protection rules: boundaries per intensity (hard d / d−1 / d−2 am; moderate d / d−1; technical none), across the
  week boundary.
- **Invariant sweep** (extends milestone 1): Camp's plan never shadows a hard session, and never warns on a medium
  session, for any needed group — all sports, random am/pm schedules, 2–6 lifting days.
- **Coverage**: each of legs/press/pull gets a heavy slot, or the week carries the explicit "no clean slot" reason.
- Content swap: a kind landing on a blocked day keeps its free groups heavy and swaps only the blocked ones.
- Check-in: "hard soon" swaps heavy work on every needed group, not just legs.
- Prior lifting: parser reads old and new shapes; planner isolation unchanged; reveal fixtures for each case.
- Determinism snapshots; perf budget.
- Maestro: onboarding prior-lifting flow taps a type and the Heavy switch.

## 5a. Decisions from the builder check (Claude's calls, made from the owner's stated intent — check these)

These override any looser wording above.

1. **"Heavy" is decided per planned exercise, not per exercise in the library.** An exercise is *heavy-capable*
   for a group by the §3.1 table (pattern + strength type + loaded). A **planned** exercise casts a shadow on that
   group only when it is prescribed as strength work: role `main` or `secondary` with a strength prescription.
   `endurance`, `speed`, `tempo`/technique and accessory prescriptions never cast. So `strength_endurance` sessions
   don't cast, and "light pressing" means the same movement prescribed lighter (endurance/tempo rx or a non-loaded
   variant), which keeps a real light option for every group. `heavyGroups(session)` reads planned exercises;
   the weekly cap, shadow inputs and coverage guarantee all use it. (Why: the owner's rule is "the night before
   gets *lighter* work for those groups", which only makes sense if prescription counts.)
2. **Grip and carry accessories do not cast a shadow** ("accessories never cast" wins over the §3.1 table row).
   The grip group is cast only by heavy-capable `hinge` (deadlift family) and heavy-capable pulls in strength roles.
   Grip/carry accessory slots stay in templates unchanged. (Why: the owner's pain was heavy strength work; making
   every carry a blocker would empty grapplers' weeks of grip work for little gain.)
3. **Days and session kinds are still chosen together, in one search** — generalise today's `placeSessions`
   brute force rather than splitting into "days first, fill later". A heavy group on a day that blocks it (§3.3)
   is a **violation**, exactly as heavy legs are today, so placement still moves heavy kinds off blocked days
   when it can (today's leg behaviour is preserved and extended). Lifting before **hard evening** training on the
   same day (`hardPm`) stays a hard violation. §3.4 step 1's "no longer rejects a day" means only: when no clean
   assignment exists, keep the best one and fix it by content (step 4) instead of downgrading the kind.
4. **Kind-level downgrades are replaced by per-group swaps.** `heavyConflicts` / `finalize` stop turning a kind into
   `lower_light` / `strength_endurance`; instead the blocked groups' strength lifts get the light treatment and the
   kind keeps its name and its free groups' heavy work. The "no heavy days back to back" spacing and the carried-
   over block from last week's Saturday/Sunday (`blockedHeavy`) apply **per group** (no heavy pressing on
   consecutive days, etc.). The safety weekly cap of 2 heavy-leg sessions stays legs-only. `schedule_conflict*`
   reasons are replaced by a group-aware "no clean slot for heavy {group}" (§3.5); the reveal's "moved" /
   "removed" / "no_slot" logic reads groups.

## 6. Left to the builder

- Exact pattern → group edge cases (§3.1), each decided once, in data, tested.
- How engine and shadow thresholds are reconciled for medium sessions (§3.3), as long as the invariant holds.
- The kind-assignment search's scoring weights and tie-breaks (deterministic).
- Which non-heavy variant replaces a swapped lift (existing template machinery: `heavy: 'avoid'`, alternatives).
- Exact reason-code names and copy wording within the coach voice; visual treatment of groups on the timeline.
- Order of work and milestones.
