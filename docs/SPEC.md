# Camp — Revised Product & Business Specification

**Date:** November 12, 2026  
**Status:** Updated product and monetization specification. Synced to the app as built; decision log D1–D28 is in `docs/AUDIT.md`.  
**Product:** Camp  
**Platform:** iPhone / iOS  
**Primary audience:** Combat-sport athletes who lift — boxing first (Camp 2.0)

> **Camp 2.0 (2026-12-28) supersedes this document where they differ** — see `docs/AUDIT.md` D35 and `docs/LIMITATIONS.md`.
> Nutrition is removed, onboarding is seven steps, season mode is deferred, the founding offer is gone,
> Free keeps the current week's plan and Pro adds the weeks ahead. Positioning: *Your sport comes first. Your lifting follows.*

---

# 1. Product Summary

Camp (App Store name: Camp: Lifting for Athletes) is an iPhone strength and conditioning companion for amateur athletes.

It helps athletes structure their lifting around their sport training. Each sport has one config in `src/sports` (its words, rules, emphasis, colours and event types); combat sports were first, and team and individual sports are being added.

**Core promise:**

Camp plans your lifting around your sport:
- Heavy legs never land the day before a hard session (hard sparring, a game, a hard practice).
- A 10-second daily check-in adjusts today's session when you're fatigued.
- Camp mode progresses strength, power and tapering toward an event date (fights, competitions, races); season mode plans pre-season, in-season and post-season around a season's dates (team and individual sports).

Camp is not another workout tracker or generic lifting program. It is designed specifically for athletes balancing multiple training disciplines.

**Positioning:**

"The strength and conditioning companion for amateur athletes."

**Primary differentiator:**

Unlike fixed workout programs, Camp adapts lifting recommendations to the athlete's actual weekly training schedule and daily readiness.

Every programming decision is explained in one plain-language sentence.

Example: "Sparring tomorrow — keeping legs light today." (boxing) / "Hard practice or game tomorrow — keeping legs light today." (basketball)

The product should prioritize trust, sensible programming, simplicity and consistency.

# 2. Target Market and Launch Positioning

## Primary audience

Amateur athletes who:
- Train their sport 3–6 days per week.
- Lift approximately 2–6 days per week.
- Want to improve strength, power or muscular development.
- Need to balance lifting with practice, games, sparring, drilling and conditioning.
- Do not already have a dedicated strength and conditioning coach.

Camp is not primarily designed for professional athletes who already have individualized strength coaches.

## Sport support

The architecture must support multiple sports through configurable sport definitions.

Supported sports:
- Boxing
- MMA
- Brazilian Jiu-Jitsu
- Muay Thai
- Wrestling
- Kickboxing

No UI, programming rule or copy should hard-code a sport word (combat or otherwise) where a configurable sport-specific term is appropriate. The per-sport words live in each sport's config in `src/sports` (`vocab`: session, hard, event, block, intensity names, event types) and reach copy through tokens (`{session}`, `{event}`, `{block}`…). Tests render every sport, drafts included.

## Launch strategy: Boxing-first

Although the product supports many sports, initial marketing should focus on boxing (first custom product page), adding one sport at a time (`docs/SPORT_MARKETING.md`).

Reasons:
- More concentrated initial audience.
- Easier access to local boxing gyms and coaches.
- More consistent marketing messaging.
- Faster product feedback from a specific athlete population.
- Easier establishment of early credibility.

Other sports remain supported in the product. Marketing expansion should follow evidence of adoption.

Do not artificially restrict other athletes from using Camp.

# 3. Product Principles and Hard Rules

The following rules override all other product decisions.

1. **Code reuse:** Code from FormX (Savinu's earlier app) may be reused (D11). Confirm the rights to that code before shipping.
2. **No weight-cut advice:** Never provide dehydration, weigh-in or weight-cut instructions. Free-text requests about cutting receive a fixed response directing the user to a coach or medical professional. Fuel's calorie goals are the one exception (D12, D16):
   - Cut is a fixed −300 kcal a day, with floors of 1,500 (male) and 1,200 (female) kcal and a ceiling of TDEE + 500.
   - In the last 21 days before an event, Cut is held at −300 a day. The target-weight timeline is ignored, and a custom number can't go below TDEE − 300.
   - The Cut goal always shows "Talk to your coach about making weight."
3. **Safety limits win:** Safety rules execute last in the programming engine and are comprehensively unit-tested.
4. **No medical claims:** Include "General fitness guidance, not medical advice" on Welcome, Settings and Fuel.
5. **Deterministic engine:** Identical inputs and dates produce identical plans. No AI anywhere in planning. The only AI call in the app is the food estimate (from a photo, a description, or both): Pro only, signed in, and the photo is never stored.
6. **Never lose a logged set:** Persist every set immediately.
7. **Fixed history:** Replanning affects only future sessions that have not started. The engine never rewrites history; athletes may edit their own finished sessions (D14).
8. **Offline-first:** Core functionality must work without an internet connection.
9. **No unnecessary feature expansion:** Do not add features simply to justify the subscription.
10. **Trust over engagement:** Never recommend unnecessary training simply to increase app engagement. Reminders fire only on planned lifting days.

# 4. Free and Pro Subscription Model

Camp uses a freemium subscription model.

There are exactly two subscription tiers:

- Free
- Pro

**Fight Pass is removed entirely.** It must not appear in the product, purchase architecture, pricing, paywall, documentation or implementation.

## Free

Free users receive enough functionality to experience Camp's central value proposition.

Included:

- Full onboarding.
- Initial generated training week.
- One complete week of adaptive programming, with every check-in adjustment (amber included).
- Daily readiness check-ins.
- Readiness-based adjustments during the free week.
- Automatic scheduling around sport training.
- Workout logger.
- Set logging and undo.
- Workout summaries.
- Basic workout history.
- Food logging: search, barcode, custom and recent.
- Weekly recap.
- Offline functionality.
- Basic account and backup functionality.

**Always free, wherever a plan exists:**
- the safety adjustments: sharp pain, mild pain swaps, red days, and hard training today or tomorrow;
- one-week schedule changes.

A free user's plan should never put heavy legs before a hard session or load a sore region.

The initial week must demonstrate the actual product, not a static demonstration.

Free users should be able to experience:
- Training schedule conflicts.
- Adjustments following hard training.
- Soreness and energy-based modifications.
- Explanations for scheduling decisions.

The purpose is to let users understand why Camp is valuable before subscribing.

After the free week, Week and Camp show a blurred preview of the next plan with an upgrade button.

## Pro

Pro unlocks the complete ongoing programming experience.

Included:

- Unlimited adaptive training plans.
- Ongoing daily readiness adjustments (amber fine-tuning after the free week).
- Automatic weekly replanning.
- Full camp mode (or season mode for season sports).
- Strength, power and taper phases.
- Progressive overload.
- Deload management.
- Advanced training history.
- Per-lift charts.
- Training progression insights.
- Full access to long-term programming.
- Fuel: a daily budget sized to the training, and nutrition goals.
- Food-photo estimates.

Pro should feel like an ongoing training companion, not merely an expanded workout logger.

## Subscription pricing

| Plan | Price |
|---|---:|
| Monthly | $4.99 |
| Annual | $29.99 |
| Founding annual | $19.99 for the first year |

Founding offer:
- Available until January 7, 2027.
- After the founding period, new users receive a 7-day free trial where configured and available.
- All displayed prices and introductory offers must come from RevenueCat and the active App Store product configuration.

Annual subscription should be the primary recommended purchase because it encourages longer-term training consistency.

Monthly remains available for users who do not want an annual commitment.

Do not artificially pressure users into purchasing through misleading scarcity or countdown timers.

## Paywall requirements

The paywall should communicate three things:

1. Camp adapts lifting around sport training.
2. Camp adjusts workouts when readiness changes.
3. Camp builds toward event dates and seasons instead of treating every week identically.

The paywall must clearly distinguish Free and Pro. It does this with a Free/Pro comparison:
- what's free in week 1 only;
- what's Pro only;
- what's free always;
- "Pain and red-day changes stay free, always."

Include:
- Subscription duration.
- Actual localized price.
- Trial terms where applicable.
- Auto-renewal disclosure.
- Restore purchases.
- "Have a code?" (Apple's offer-code sheet).
- Terms of Use.
- Privacy Policy.

The paywall shows once, right after onboarding, with "Continue with the free week". A trial timeline appears only when the offer has a free trial.

Never hard-code prices.

RevenueCat is the source of truth for available subscription products and entitlements.

Entitlement name: `pro`.

Do not unlock Pro through local flags or client-side assumptions.

# 5. Gym Partnerships and Promotional Codes

Gym partnerships are a primary customer acquisition strategy.

Existing promotional structure:

- Home gym: $9.99 first year.
- Beta testers who genuinely test the product: one free year.
- Other gyms: separate promotional codes.

Each gym should have its own attribution mechanism.

Requirements:
- Track promotional code redemption.
- Attribute subscriptions to the relevant gym.
- Distinguish organic subscriptions from partner-acquired subscriptions.
- Avoid sharing or distributing codes through unsolicited messages to minors.
- Keep promotional eligibility and expiration rules explicit.

How attribution works (D28):
- Each gym gets its own offer in App Store Connect.
- The RevenueCat webhook stores the offer code with each purchase event.
- `public.gym_offers` maps each offer code to a gym. This is filled by hand when a gym's offer is created.
- `subscriptions_by_gym` reports subscribers and revenue per gym against organic.
- `revenue_by_source` adds the onboarding answer "How did you hear about Camp?".
- The app also records `offer_code_redeemed` when Pro turns on soon after "Have a code?". The code itself is never seen.

Coach and gym partnerships should prioritize genuine recommendations rather than paid endorsements without evidence.

# 6. Core Product Experience

The existing product experience remains intact.

## Onboarding

Eighteen steps (colours is its own step). Onboarding resumes if the app is killed. Look (2026-12-25, from FormX): an accent eyebrow naming the section, a big extra-bold headline, and filled option cards; the welcome shows a sample week for the picked sport instead of an illustration.

1. Sport selection. One tap advances, with a one-line echo for that sport. "I already have an account" opens a full-screen sign-in (Welcome back).
2. Welcome: the product promise, a sample week for that sport (heavy legs away from hard days, the day before a hard day light), and the disclaimer.
3. Why: "What's hardest right now?" "Short on time" defaults sessions to 30 minutes.
4. Weekly sport-training schedule.
5. Insight: the athlete's own hard days and the days Camp protects, with the real principle behind it. No invented statistics or testimonials.
6. Lifting experience and age band.
7. Goal selection and recommended split.
7a. "How do you want to lift?": Camp builds my sessions (default) or I'll build my own. Own: the athlete's saved workouts (their exercises and starting weights) go on the lifting days — a fitting one first, otherwise any, rotating — and every fatigue and safety pass still runs. Taper / event-week / recovery phases and protective day kinds (light legs, power, strength-endurance, recovery) stay Camp's. Own mode is free (2026-12-26): the athlete's workouts go on their lifting days with or without Pro. Camp mode slotting saved workouts in for matching sessions stays Pro. With nothing built yet, the day gets Camp's session. Changeable in Plan settings ("Who builds the sessions").
8. Equipment selection.
9. Lifting days, session length, start date and units.
10. "Do you lift already?" (shadow timeline): tap the days they lift now, pick what each was (Legs / Push / Pull / Full), and switch on Heavy for hard days (off by default — only heavy days can show a conflict). Skippable ("I don't lift yet" / Skip). Diagnostic only — never an input to the plan.
11. Optional event date and event type (season sports: optional season dates).
12. Source: "How did you hear about Camp?" Skippable.
13. Reminders: a preview notification and a time. The iOS permission prompt appears only after "Remind me".
14. Colours.
15. Commit: a plan summary and hold-to-commit.
16. Save your plan: Sign in with Apple or Google, or "Skip for now".
17. "Building your week…", then the shadow reveal (when they entered a lifting week with hard training to compare against): their week with its 48h heavy-leg shadow and the exact count, then Camp's week with the leg day sliding to a clean day and the honest reason line. Then the real generated training week, then the subscription paywall.

The first generated week must demonstrate adaptive programming.

Onboarding should explain why the recommended schedule was generated.

## Today

The "Your plan" pill is pinned at the top.

The daily check-in appears first, including on rest days.

Inputs:
- Hard training during the previous 24 hours.
- Hard training later today or tomorrow.
- Soreness, 1–5.
- Energy, 1–5.
- Pain region and severity.

Display:
- Today's sport training, with Done / Easier / Skipped.
- Today's workout or rest-day recommendation.
- Reason for the recommendation.
- Relevant adjustments.
- Weekly recap. It appears once the plan has a full past week, until dismissed.
- Camp card (2026-12-26): the event countdown and phase, or the season phase, in one line; opens the full Camp / Season screen (Pro card when free).
- Your workouts, always: up to three saved workouts with Start, and Create workout. "I'll build my own" athletes with none yet see "Build your first workout" instead.
- A live session bar above the tab bar on every tab while a session is open (started in the last 6 hours, not finished): name, sets done, clock; tap to go back in.

**Workouts tab** (2026-12-26, replaced the Camp tab; free). Tabs: Today · Week · Workouts · Fuel · Log.
- Your split card → split gallery: Camp's pick, Full body, Upper / Lower, Push / Pull / Legs, each with its days, "Best for N days" and how many workouts are assigned. Saving changes the split (day pins the new split can't use are dropped, as in Plan settings).
- Board: the current split's days (Full body A/B/C · Upper, Lower · Push, Pull, Legs) with what's assigned and Start. Other splits' days are listed too and can be assigned now; they're used when the athlete switches.
- Split day screen: assigned workouts (remove), a starter template per day (opens as an editable copy, pre-assigned), new workout for the day, add / move one already built.
- Library: every workout with its day tag (greyed when that split isn't current), Start, and a menu (Start now, Edit, Duplicate, Delete).
- Engine: an assigned workout takes its split day's regular session while that split is the athlete's (in camp / season phases, wherever that exact session kind comes up). Several on one day rotate by week. Taper, event week, recovery and protective day kinds stay Camp's; progression, protection, deload and safety still run. Unassigned workouts keep the old behaviour (Camp mode by kind with Pro; own mode rotates). Assigned workouts are used without Pro.

Free users retain adaptive functionality during their initial week.

Pro users retain ongoing adaptive functionality.

## Logger

Session screen in FormX's layout (2026-12-25): every exercise on one scrolling list. Before Start, the same list is a read-only preview with the warm-up. Live: a header with Finish and TIME · VOLUME · SETS (working sets; no XP). Each exercise card: menu (swap, reorder, remove), Camp's target line (sets × reps, RIR, rest, suggested load or hint; cues on tap), then a set table — SET · PREV (same set last session) · weight · reps · RIR · ✓. Open rows are prefilled; the check logs that row. Logged rows stay editable (saved on blur; long-press to delete, with Undo). Tap a set number to mark warm-up / drop set / to failure (`logged_sets.set_type`, v18); warm-ups never count toward progression, bests, PRs or volume. "+ Add set" adds rows beyond the plan; "Add exercise" and "Reorder" (drag, or VoiceOver move up/down) sit under the list. Removing an exercise marks it skipped (logged sets stay) and it can be brought back. The rest timer floats at the bottom.

Preserve:
- Large, one-handed controls.
- Prefilled sets, reps, load and target RIR.
- Background-resistant rest timer.
- Three exercise alternatives.
- One-tap undo.
- Crash recovery.
- Session summary and PRs.

Every logged set must persist immediately.

The App Store rating prompt appears once, after the first finished session, and never during onboarding.

## Week

Display sport training and lifting together.

Users can:
- Move a session.
- Add a session.
- Drop a session.

Changes rebuild the remainder of the week and explain the consequences. One-week changes stay free.

Weekly replanning beyond the initial free week requires Pro.

## Camp

Display:
- Event countdown.
- Current training phase.
- Phase purpose.
- Phase timeline.
- Event editing.
- Early termination.
- Post-event recovery week.
- Private post-event reflection.

Full ongoing camp and season functionality requires Pro.

## Fuel

Layout ported from FormX's fuel tab (2026-12-23), on Camp's offline storage:
- Today's budget ring with coloured macros and today's training load; "nailed it" at 90–105%. No "eat less" copy either way (D10).
- A resume banner for an unfinished plate.
- Log buttons: snap or describe a meal (Pro), search or add food, scan a barcode.
- Weekly calories (Monday–Sunday bars; Pro shows each day's budget).
- Today's training & cardio.
- Every meal by day, back 60 days: open for details, edit (today and later), log again (asks first), remove (with undo). A meal is a plate (several foods logged together, sharing `plate_id` / `plate_name`) or a single food.
- Vision log (Pro): a photo, a description, or both → estimate → the draft plate. Meals logged 2+ times in 60 days show as "You eat these a lot" and open on the plate straight from history (no AI call).
- Draft plate: portion slider per item (macros scale from the starting values), rename, remove, add a missing item, name the meal, pick meal and day (yesterday / today / tomorrow), then log as one meal. Nothing is written until "Log meal"; closing keeps the plate to resume.
- Goal setup: four steps (goal → body stats incl. body weight → optional target weight and timeline for Cut / Build → your plan, with "I know my numbers"). Camp's limits in §3.2 apply.
- Not ported: FormX's plate chat, AI meal plan, Apple Health burn, weekly scan quota, model names.
- Home-screen widget "Fuel" (FormX's nutrition widget, 2026-12-27): small = calorie ring; medium = ring + protein / carbs / fat bars. Tap → Fuel tab. Same numbers as the Fuel ring; free shows what was eaten (no fill), Pro adds the budget and macro targets. The ring never wraps past full; over target turns the palette's amber, % stays honest (112%). Colours follow the app palette. After midnight it shows a fresh day until the app opens. Needs a native build (not Expo Go).

- Food logging is free: search, barcode, custom, history, log again.
- Pro adds:
  - a daily budget sized to the day's training;
  - goals (Cut, Build, Maintain, Recomp), within the limits in §3.2;
  - photo / description estimates (30 a day, server-checked).

## Log

Display:
- Historical sessions, on a calendar.
- Individual sets.
- Per-lift charts.
- Top-set load progression.
- Adding past or off-plan workouts and sport training.

Estimated 1RM remains restricted to users aged 18+.

Basic history remains available to Free users.

## Settings

Settings includes:
- account and backup status;
- Pro status and restore purchases;
- "Have a code?";
- reminders (off or a time);
- profile and schedule edits;
- Send feedback (mail to support with app version, iOS version and Pro status only);
- privacy and terms;
- delete account and data.

## Reminders

- Local notifications only, on planned lifting days.
- The next 7 days are rebuilt on app open and after plan changes.
- Each reminder names that day's session.

# 7. Programming Engine

The programming engine remains deterministic and implemented in pure TypeScript.

Inputs:
- Athlete profile.
- Weekly sport schedule.
- Camp or season configuration.
- Workout logs.
- Daily check-ins.
- Equipment availability.

Output:
- Next two weeks of planned sessions.
- Exercise selection.
- Sets and reps.
- Target RIR.
- Scheduling decisions.
- Reason codes mapped to plain-language explanations.

Existing programming rules remain in effect.

## Scheduling

- Rest days first.
- Technical days second.
- Moderate days third.
- Hard days only when necessary.
- Fatigue groups (design 2026-11-16): heavy work is tracked per group — legs, press, pull, grip, neck — and each sport needs some fresh: boxing / kickboxing / muay thai press + legs; jiu-jitsu / wrestling grip + pull + neck + legs; MMA press + pull + grip + legs; other legs.
- A lift counts as heavy for a group only when prescribed as main/secondary strength work; endurance, tempo, accessory and power work never do.
- Protection: no heavy work on a group the sport needs on a hard session's day, the day before, or two days before a hard morning session; for medium (moderate / varies) sessions, not that day or the day before. Technical sessions are unprotected.
- When a lifting day can't avoid a window, the session keeps its type and only the blocked groups are made light ("Heavy pressing light today — fresh for Thursday's {session}."). No group is heavy on two days in a row.
- Legs, press and pull each get a heavy slot every week, or the week says "No clean slot for heavy {group} this week — kept it light."
- Maximum two heavy-leg sessions weekly (safety; counts heavy legs as prescribed).
- Five or more hard sport-training days trigger a reduced lifting schedule.
- Sport training precedes lifting when both occur on the same day, or they should be separated by at least six hours.

## Splits

| Lifting days | Split |
|---|---|
| 2 | Full body A/B |
| 3 | Full body A/B/C |
| 4 | Upper/lower × 2 |
| 5 | Upper, lower, power, upper, lower-light |
| 6 | Adds recovery |

Goals affect rep ranges and emphasis.

- Strength: 3–6 reps.
- Power: jumps and throws first.
- Size: 6–10 reps with additional volume.
- All-round: balanced programming.

## Readiness adjustments

Preserve the existing readiness scoring model.

| Result | Adjustment |
|---|---|
| Green | No changes |
| Amber | One fewer set per exercise, RIR +1, high-impact jumps replaced |
| Red | Recovery session |
| Hard training later today or tomorrow | Remove heavy legs |
| Mild pain | Remove exercises loading the affected region |
| Sharp pain | Mobility-only recommendation and stop message |

Sharp pain cannot be overridden.

Free gets every row in the free week. After it, Free keeps every row except amber, and Pro gets all of them.

## Progression

Preserve double progression on main lifts.

- Increase load when all sets reach the top of the rep range at target RIR.
- Reduce load 5–10% after two consecutive sessions significantly under target.
- Deload every fourth week outside camp.
- Trigger early deload after three or more amber/red check-ins within seven days.
- No max testing.

## Camp programming (date-driven sports)

Preserve the existing phases:

1. Strength.
2. Power.
3. Taper.

Short camps may skip earlier phases, but taper and event week always remain.

Camp programming is a Pro feature.

## Season programming (season sports)

Sports whose config says `periodization: 'season'` plan around a season's first and last game instead of one date (`src/engine/season.ts`): off-season (goal-driven, like general), pre-season (toward power), in-season (fewer sets by the sport's `inSeasonVolumeFactor`, real lifting capped at 3 days, no heavy legs the day before or the day of a hard session) and post-season (lighter, general strength and mobility). Every number is DRAFT until a coach for the sport reviews it, and none is presented as coaching authority. Safety limits still run last; age-band limits apply to every sport. Season programming is a Pro feature, like camp.

## Safety limits

All existing age-based and experience-based restrictions remain.

- Ages 13–15: no barbell max-strength work, reps at least six, RIR at least three, maximum 30 jump contacts and light neck isometrics only.
- Ages 16–17: reps at least three and RIR at least two.
- New lifters: first three weeks at RIR at least three and reps at least six; no max-strength phase.
- Everyone: maximum two heavy-leg days weekly.
- No heavy legs within five days of an event.
- Nothing loaded within three days of an event.

Safety checks execute last and override every other recommendation.

# 8. Retention and Product Analytics

Week-3 retention remains the primary product metric.

The goal is not simply to maximize downloads. The goal is to build a product athletes continue using because it improves their training organization.

## Required metrics

Each metric is a Supabase SQL view, available to the dashboard and service role only:

| Metric | View |
|---|---|
| Onboarding completion | `onboarding_completion` |
| First-week activation | `activation` (`activated_first_week`) |
| First workout completion | `activation` |
| Daily check-in completion | `checkin_completion` |
| Weekly active users | `weekly_active_users` |
| Week-1 retention | `retention_week1` |
| Week-3 retention | `retention_week3` |
| Free-to-paid conversion | `free_to_paid` |
| Monthly versus annual purchase distribution | `plan_mix` |
| Subscription renewal and cancellation | `renewals_cancellations` |
| Gym-code redemption | `subscriptions_by_gym` |
| Subscription revenue by acquisition source | `revenue_by_source` |
| Paywall conversion by where it was opened | `paywall_conversion_by_source` |

Use first-party analytics only.

No third-party advertising SDKs or ad identifiers.

## Initial validation targets

These are internal experimentation targets, not guaranteed industry benchmarks.

| Metric | Initial target |
|---|---:|
| Onboarding completion | 60%+ |
| Week-3 retention among activated users | 40%+ |
| Free-to-paid conversion | 5–10%+ |
| First paying customers | 25 |

## Definitions

These are fixed before any data is collected:

- **Onboarded:** finished onboarding. The first plan is generated in that same step.
- **Activated:** onboarded, first plan generated, and at least one workout completed.
- **Active:** used the app that day or week.
- **Retained in week N:** completed at least one session in days 7N to 7N+6 after onboarding.
- **Free-to-paid:** activated users who buy within 30 days of activation, grouped by activation week. A cohort is complete after 37 days.
- **Revenue views:** need an account, because RevenueCat only knows the signed-in user. Event views also count athletes who never signed in.

Avoid optimizing conversion at the expense of user trust or safety.

# 9. Distribution and Customer Acquisition

Prioritize low-cost, trust-based acquisition.

## Acquisition order

1. Home gym.
2. Local boxing coaches and gyms.
3. Other local gyms and clubs for the sport.
4. Amateur competitions and events.
5. Creators in the sport with approximately 5K–50K followers.
6. Founder-created content.
7. Helpful participation in relevant Reddit communities.
8. App Store search optimization.

Paid advertising and broad expansion into other sports should wait until initial retention and conversion are validated.

## Coach partnerships

Coach recommendations are an important potential distribution advantage.

The objective is to establish relationships with coaches who:
- Understand the problem Camp solves.
- Have athletes who could benefit.
- Are willing to test the programming.
- Can provide honest feedback.
- Are comfortable recommending the product when they believe it is useful.

Initial milestone: at least one independent coach recommending Camp.

Longer-term goal: build several gym relationships that consistently produce activated and paying users.

## Founder marketing

Use content that demonstrates the actual problem and product.

Content themes:
- Why heavy lifting right before a hard session can be counterproductive.
- How Camp reorganizes a training week.
- What happens after a hard session.
- How camp and season phases work.
- Real programming decisions.
- Athlete training examples.
- Coach feedback and testimonials, with permission.

Avoid generic fitness marketing.

Camp should look and sound like it was made for the athlete's own sport: each sport's words and colours come from its config.

# 10. Competitive Positioning and Defensibility

Relevant competitors include:

- Free fixed workout programs.
- Sport-specific training apps.
- Training trackers.
- Adaptive sport-specific programming apps.

(No competitor, league, team or brand names in docs or store material: rule 12.)

The primary positioning distinction:

"Camp plans your lifting around your practice, games and fights."

A fixed program does not know that an athlete had a hard session yesterday.

Camp's long-term defensibility should come from:

1. Coach relationships.
2. Trust and programming credibility.
3. Sport-specific programming quality.
4. Consistent athlete retention.
5. Recognizable positioning with amateur athletes, one sport at a time.
6. Distribution through gyms and coaches.

Do not assume the deterministic algorithm alone creates a competitive moat.

# 11. Revenue Goals and Business Validation

Use $29.99 annual pricing as the primary planning baseline.

Illustrative annual gross revenue:

| Paying users | Annual revenue |
|---:|---:|
| 25 | $749.75 |
| 50 | $1,499.50 |
| 100 | $2,999 |
| 250 | $7,497.50 |
| 500 | $14,995 |
| 1,000 | $29,990 |
| 2,500 | $74,975 |

These scenarios assume all paying users purchase the standard annual subscription and exclude Apple fees, refunds, taxes and operating costs.

Business milestones:

**First 25 paying customers**
- Validate willingness to pay.
- Gather feedback from paying users.
- Confirm that users understand the core value.

**100 paying customers**
- Demonstrate repeatable initial acquisition.
- Identify the strongest acquisition channels.
- Evaluate subscription retention.

**250–500 paying customers**
- Establish a legitimate recurring-revenue side business.
- Develop repeatable gym partnerships.
- Improve conversion and retention.

**1,000+ paying customers**
- Evaluate expansion into additional sports.
- Consider deeper coach-facing functionality.
- Assess whether additional development investment is justified.

Do not equate downloads with business validation.

# 12. February 15, 2027 Validation Checkpoint

The existing February 15 checkpoint remains.

Evaluate:

1. Week-3 retention.
2. Free-to-paid conversion.
3. Number of paying users.
4. Whether at least one independent coach recommends Camp.
5. Whether users consistently follow the generated recommendations.
6. Whether users understand the difference between Camp and free workout programs.
7. Whether the subscription price is accepted by the target market.

If both retention and coach adoption are weak, make a deliberate decision to change the product, reposition it, pause development or allocate time elsewhere.

Do not automatically respond to weak metrics by adding features.

# 13. Scope Control

Do not add the following to v1.0:

- Camera-based form checking.
- Server push notifications. Local lifting-day reminders are in v1.0.
- Apple Watch.
- HealthKit.
- Android.
- iPad.
- Social features.
- Coach accounts.
- AI-generated plans or meal plans. The food estimate (photo or description) is the only AI call.
- Weight-cut features beyond Fuel's capped Cut goal (§3.2).

Fuel (food logging, training-sized budget, goals and photo estimates) is in v1.0.

The product should remain focused on adaptive strength and conditioning.

Potential future features require evidence that they solve a real user problem and improve retention, conversion or distribution.

# 14. Technical Architecture

Preserve the existing implementation architecture:

- Expo (SDK 58).
- React Native.
- TypeScript strict mode.
- Expo Router.
- SQLite local-first storage.
- Supabase for authentication, backup, analytics and server functions.
- RevenueCat for subscriptions.
- expo-notifications for local reminders.
- Jest for programming-engine tests.
- Maestro for end-to-end testing.
- iOS 17+.
- iPhone-only launch.

Sign-in uses Apple and Google. Apple is always shown next to Google (guideline 4.8). Sign-in is optional and only adds a backup.

The application must continue working offline.

Preserve existing sync, database migration, row-level security, account deletion and privacy requirements. Account deletion revokes the Apple or Google sign-in.

## RevenueCat requirements

- One Pro entitlement: `pro`.
- Monthly subscription.
- Annual subscription.
- Founding annual offer.
- Subsequent eligible annual trial offer.
- No Fight Pass product or entitlement.
- No lifetime purchase at launch.
- Restore purchases.
- Server-authoritative entitlement verification.
- A webhook to Supabase recording purchase events, including the offer code for gym attribution.

Ensure production builds cannot unlock Pro through local development flags.

# 15. Quality Requirements

Preserve the existing technical quality bar:

- 100% branch coverage on safety, readiness, camp and season logic.
- Cold start under 1.5 seconds on iPhone 12.
- Replanning under 100 ms.
- Dynamic Type through XXL.
- VoiceOver labels.
- Reliable local persistence.
- Crash-safe workout logging.
- Migration tests against an MVP-shaped database.
- Privacy manifest and accurate App Store privacy disclosures.
- Correct subscription disclosures.
- Age rating 13+.

# 16. Final Product Direction

Camp should become the trusted strength and conditioning companion for amateur athletes.

Its business model should remain simple:

- Free users experience the core product for one complete adaptive week.
- Pro users receive ongoing adaptive programming and camp / season functionality.
- Monthly and annual subscriptions provide recurring revenue.
- Coaches and gyms provide trust-based distribution.
- Retention and paid conversion determine whether the business deserves further investment.

**The central product principle:**

Do not build more features to make Camp look valuable. Make the existing adaptive programming valuable enough that athletes want to keep paying for it.

**The central business principle:**

Prove that 25 paying customers genuinely value Camp before trying to acquire 1,000.
