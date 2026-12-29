# Core loop — device test (feature freeze until this passes)

Run it on a real iPhone with a **development build**. Do the whole list twice:
1. a Pro-unlocked build: `.env` has `EXPO_PUBLIC_PRO_UNLOCKED=true`;
2. a free build: `EXPO_PUBLIC_PRO_UNLOCKED=false`.

Restart with `npx expo start -c` after changing `.env`. Camp 2.0 removed the camera, image picker and widget native modules — rebuild the dev client once: `eas build --profile development`.

> Sections about Fuel, food logging, the Fuel widget, the shadow reveal and the old 18-step onboarding are obsolete since Camp 2.0 (D35): skip them. Run **Camp 2.0** at the end instead.

Mark each step ✅ / ❌, and add a screenshot for anything that's ❌.

## 1. Onboarding → Today
- [ ] Fresh install: Welcome shows the promise and the disclaimer.
- [ ] Go through all 9 screens. Kill the app on screen 5, reopen, and check it resumes on screen 5.
- [ ] Under 13 is blocked.
- [ ] Days screen: with hard sparring 5 days a week and 4 lifting days, it says "…2 of your 4 lifting days will be light."
- [ ] "Build my week" shows your real week, then the paywall once. "Not now" lands on Today, and the paywall never comes back.

## 2. Check-in → session
- [ ] Today's check-in has both hard-training questions, prefilled from your schedule.
- [ ] Red day (soreness 5, energy 1): recovery session, then "Do the original anyway" opens the sheet, and confirming switches the session.
- [ ] Sharp pain: stop message and a mobility-only session, with no override offered.
- [ ] Start the session. Log a set, undo it, swap an exercise, add an exercise.
- [ ] The rest timer runs while the app is in the background, and chimes and buzzes at zero.
- [ ] Force-quit mid-session, reopen, Resume: it lands on the right exercise with the timer intact.
- [ ] "Finish early" marks the untouched exercises skipped. The summary shows PRs and the next session's reason.

## 3. Week
- [ ] Move a sparring session to another day. You get a "Moved … — legs moved to …" message, and Reset undoes it.
- [ ] Past days show what you actually did. A finished session stays exactly as it was after you change your profile.
- [ ] Tap a scheduled session from today or earlier → "Log this session". The log saves and a ✓ appears.

## 4. Camp (middle tab)
- [ ] Create a camp: countdown, phase, timeline with week markers.
- [ ] Edit it. End it early: the recovery week starts. "How did it go?" note shows "Only on this phone".

## 5. Fuel
- [ ] Free: search, barcode and custom logging all work, totals show, and the budget, goal and photo show "Pro".
- [ ] Pro: add body weight, see the ranges. Ranges are higher on a hard sparring day than on a rest day.
- [ ] Set a goal (try ft/in height). Log cardio (Boxing — sparring, 6 × 3 min): it adds to the budget.
- [ ] Photo estimate: edit an item and log it. This needs `food-photo` deployed.

## 6. Log
- [ ] Log a workout for yesterday, then add sets in the editor.
- [ ] Log a workout today on a lift day and try both "planned lift" and "extra".
- [ ] Edit a finished session: change weight, remove a set and undo, move it a day.
- [ ] Edit a training log. Check that History filters, the month dots and Bests look right.

## 6b. Today as the hub
- [ ] Today shows Check-in → Training today → your lift → Your plan. "How Camp works" shows once.
- [ ] Each prefilled check-in answer shows why ("From your schedule: hard sparring tomorrow").
- [ ] Sparring card → Done: Logged ✓. It appears in Log, adds to Fuel burn, and tomorrow's check-in says "You logged hard sparring yesterday".
- [ ] Easier logs one step down. Skipped strikes it through on Today and Week; the week re-plans; Undo restores it.
- [ ] "Varies" session → Done asks how hard first.
- [ ] More or less time? → 20 min shrinks today's session, 90 min adds sets to the main lifts; "Back to 45 min" restores. Swap session then asks how long you have. Swap session → Upper: the rest of the week moves around it; no Legs offered the day before hard sparring.
- [ ] Your plan (from Today, Week icon and Settings): change split / days / minutes and watch the 7-day preview; Save rebuilds from today.
- [ ] Weekly layout (Your plan): pin Legs to Monday and Rest to Sunday → preview shows Legs on Monday ("Legs on Mondays — your weekly layout.") and nothing Sunday. Pin more days than your days-per-week → Save asks "Change to N days a week?" (Cancel keeps the screen). Switch split → pins it doesn't have show "Camp picks". With hard sparring Tuesday, pinned Monday legs stay Monday but light.

## 7. Account
- [ ] Sign in with Apple, then "Back up now". Sign out, then Continue with Google: the Settings header shows your email and "Google · backed up" (once the Google client ids are set).
- [ ] Delete account (type DELETE): you land on Welcome with the subscriptions note.

## Timing (iPhone 12 or similar)
- [ ] Cold start to Today: under 1.5 s.
- [ ] Changing a week setting: the plan updates with no visible lag.

## Onboarding 2.0 (D21)
- [ ] Sport tap advances on its own; the echo line matches the sport.
- [ ] Insight shows your hard days (flame) and protected days (shield).
- [ ] Reminders: "Remind me" shows the iOS prompt; "Not now" never does. A reminder arrives at the set time on a lifting day only.
- [ ] Hold to commit: fill follows the finger, lets go early springs back, completes with a haptic. With Reduce Motion on, a tap commits.
- [ ] With an event date: building screen shows the road-to-event timeline (season sport: the season timeline).
- [ ] Paywall after the reveal says "Continue with the free week"; it never pops again.
- [ ] Finish your first session: the App Store rating sheet may appear once.
- [ ] Kill the app mid-onboarding: it reopens on the same step; Back works.

## Fatigue groups (2026-11-16)
- [ ] "Do you lift already?": tapping a day marks it Full; Legs / Push / Pull / Full switch the type; Heavy starts off and toggles; tapping Heavy never toggles the whole row.
- [ ] VoiceOver reads each type button with its day ("Push on Wed") and Heavy as a switch.
- [ ] Boxer with medium bag work Tuesday: Monday's session has no heavy pressing or legs; its note says what was kept light and why.
- [ ] Grappler (jiu-jitsu) the day before hard rolling: no heavy pulling, grip or legs; pressing may stay heavy.
- [ ] Check-in "Hard training later today?" = yes on an upper day: pressing goes light, pulling stays.
- [ ] A week where every day is blocked shows "No clean slot for heavy … this week — kept it light."
- [ ] Reveal and Week timeline: lifting blocks show LEG / PRS / PUL / MIX / FUL labels at normal text size.

## Design polish (motion, haptics, icons, empty states)
Record the screen (QuickTime / Control Center → Screen Recording) for each flow and note any stutter:
- [ ] Onboarding → first week. Check-in → session: submitting slides today's card up; its reason line lands last.
- [ ] Log 3 sets with one undo: the button flashes "Logged" with a check (the next tap is never blocked), each row slides in, the rest ring drains smoothly; undo slides the row out and clears its rest. +30s springs the ring back.
- [ ] Lock the phone mid-rest for 20 s and come back: the ring and the digits agree with the real time.
- [ ] Finish a session with a new best: the stats count up, the "New best" card pulses once, one heavy tap. Reopen the same summary from Log: no count-up, no pulse, no tap.
- [ ] Week tab: add a one-week hard session: the heavy blocks slide to their new days, then the "what changed" line fades in.
- [ ] Tabs: the selected tab's icon is filled and pops slightly; the others are outlines. One light tap when switching, none when re-tapping the current tab.
- [ ] Haptics feel right: light (set, tab, small saves), medium (check-in), soft (undo), heavy (new best), success (rest done, session done), warning only for a red / sharp-pain check-in.
- [ ] Empty states: rest day, Log on a new account ("Your first session shows up here." → Go to Today), a lift with one session, Camp with no date, Week after the free week, a failed backup (airplane mode → Back up now) — each shows its drawing and line.
- [ ] Reduce Motion on (Settings › Accessibility › Motion): nothing slides or springs; everything still appears (fades / cuts) and nothing is missing.
- [ ] VoiceOver on: the rest timer reads "Resting, N seconds left"; tab icons aren't read twice; illustrations are skipped; empty-state buttons read their label.
- [ ] Largest text size: empty-state lines wrap, drawings shrink, nothing clips.
- [ ] Cold start < 1.5 s (iPhone 12 or similar), cold → Today visible.

## Fuel redesign and Pro mentions
- [ ] Fuel: day switcher shows a coloured load chip (Hard day red, Training day amber, Light day blue, Rest grey). Ring, Eaten / Budget / Burned tiles, coloured macro bars. All four meals always show; each "+" opens Add food on that meal. Barcode and camera buttons next to Add food. Recent foods scroll sideways.
- [ ] Fuel (free, body weight set): gold "Your budget for a hard sparring day" card with the real number blurred → taps open the paywall. Camera button has a PRO badge.
- [ ] Today (free week, Thursday–Sunday): one gold "Next week, planned around your training" card near the bottom. Not shown Monday–Wednesday, not shown to Pro.
- [ ] Week (free week, this week): gold "Next week is already planned" card above "Change my usual week".
- [ ] Summary after a lifting session (free): gold "Watch your … climb" card with today's top set. Paywall opens with source "summary".

## All sports and season mode (TestFlight build: draft sports listed)

- [ ] Onboarding sport list: grouped (Combat / Team / Individual), search box finds "hock" → Ice hockey and Field hockey; no match still shows "Other sport".
- [ ] Production build (`APP_VARIANT=production`): only the six combat sports and Other sport are listed, no search box.
- [ ] Settings → Sport opens the sport list. Pick Wrestling → "Switch to Wrestling?" → Cancel changes nothing.
- [ ] Boxer with a camp → switch to Soccer → asks "End your camp?" (Keep / End). Keep: camp stays. Logs untouched either way.
- [ ] Soccer athlete with a season → switch to Boxing → asks "End your season?".
- [ ] Season sport: middle tab reads "Season". Pro: Add season dates (first and last match) → phase card + timeline; "Starting points, not coaching rules" footnote shows.
- [ ] In-season week: no heavy legs the day before or the day of a game; notes say fewer sets; no neck exercises for non-contact sports.
- [ ] End season early → post-season lighter weeks; Add next season works.
- [ ] Today rest-day copy for a team sport reads "Hard practice today", never "Hard hard …".
- [ ] Buying Pro while signed out: paywall shows "Sign in to subscribe…" and the Apple / Google buttons instead of the buy button; after sign-in, the buy button appears. Restore still works signed out.
- [ ] Log cardio as a basketball player: Basketball is first in the list.

## Fuel (FormX layout, 2026-12-23)

- [ ] Fuel shows: budget ring (today) with load chip, log buttons (Snap or describe — PRO badge when free; Search or add food; Scan a barcode), weekly calories once anything is logged, today's training & cardio, meals by day.
- [ ] Pro: Snap or describe → consent once → photo + description → Analyse → draft plate shows skeletons, then items. Each item: drag the slider, ± buttons, rename, remove. VoiceOver: slider is adjustable (swipe up/down = 5 g).
- [ ] Description only (no photo) → Analyse → items. (Needs the redeployed `food-photo` function; old server says "Add a photo…".)
- [ ] Estimate v2 (needs `food-photo` redeployed): Camera → "Add angle" → up to 3 photos, thumbnails switch, Retake removes the shown one. Analyse → meal name fills in; fried food shows an ASSUMED oil item last ("Not visible — likely used in cooking"); a packaged item with a legible label shows FROM LABEL; common foods show USDA-CHECKED; each item shows portion · cooking and "Photo suggests X–Y g"; footer shows "kcal · likely A–B" when the spread is real. "Not right?" chip swaps (e.g. brown rice) at the same grams and can swap back. VoiceOver reads the range and swap calories.
- [ ] Add missing item → appears on the plate; totals update. Name the meal, pick Dinner and Yesterday → Log meal → it's under Yesterday as one meal with "N items".
- [ ] Close the plate mid-way (chevron) → Fuel shows the "Draft plate" banner → tap → resumes. Trash → Discard → banner gone, nothing logged.
- [ ] Airplane mode: estimate fails with a clear message and Retry; Retry after reconnecting works without a new photo.
- [ ] Today's meal → pencil → edit portions → Save meal → one meal, new numbers. Past days have no pencil.
- [ ] Log again (↻) → asks first → added to today. Remove (trash) → Undo brings the whole meal back.
- [ ] Log the same named meal twice → Vision log shows it under "You eat these a lot" → tap → opens on the plate (no estimate).
- [ ] Goal: Edit target → 4 steps (Maintain / Recomp skip the target step); body weight entered here updates Settings; Cut with an event < 3 weeks away shows the target step paused.
- [ ] Signed in on two phones: a plate logged on one shows as one meal on the other.

## Session screen, own workouts, onboarding look (2026-12-25)

- [ ] Start session (from Today or Week): preview lists every exercise with planned rows and the warm-up; Start turns it live (header shows TIME ticking, VOLUME, SETS 0/N).
- [ ] Each row prefilled (weight from the plan / last time, reps = top of range, RIR target). Check logs it; the rest timer floats at the bottom with +30s / Skip; chime + haptic at zero.
- [ ] Edit a logged row's weight → tap away → saved (reopen the session: still edited). Long-press a logged row → Delete → Undo brings it back.
- [ ] Tap a set number: 1 → W → D → F → 1. Log a W set: VOLUME and SETS don't count it; no rest timer after it.
- [ ] + Add set adds a row past the plan; long-press an added row → Remove.
- [ ] ··· → Swap exercise (3 options, away from today's pain); → Reorder: hold ≡ and drag, logged sets move with the exercise; VoiceOver: Move up / Move down actions.
- [ ] ··· → Remove exercise → it moves to "Removed" at the bottom with Bring back.
- [ ] Chevron (top left) minimises: every tab shows the live bar above the tab bar (name, sets, clock); tap → back in. Force-quit → relaunch → bar / Resume still there, sets intact, rest timer resumes.
- [ ] Finish with sets left → "Finish early?"; all done → summary. Finish with nothing logged → "Nothing logged yet".
- [ ] Keyboard never covers the row being typed in (KeyboardAvoidingView). Dynamic Type XXL: table still readable.
## Fuel widget (2026-12-27) — dev or TestFlight build, not Expo Go

- [ ] Home screen → add widget → Camp → "Fuel" small and medium both in the gallery. Before onboarding: "Open Camp to start logging food".
- [ ] Log a meal → leave the app → widget shows the new total within seconds. Medium: protein / carbs / fat grams.
- [ ] Pro: ring fills toward today's budget, "/ budget" and %; macro bars fill. Eat past the budget → amber, % above 100, ring stays full (no wrap).
- [ ] Free: number + "eaten today", no ring fill, bars show grams only.
- [ ] Change palette (Settings) → widget colours follow after leaving the app.
- [ ] Tap → opens on the Fuel tab. After midnight (or change the date) → widget shows 0 / "eaten today" until the app opens.

## Workouts tab (2026-12-26)

- [ ] Tab bar: Today · Week · Workouts · Fuel · Log. Today shows the Camp card (countdown / phase, or "Got a date coming up?"); tap → Camp screen with Done; free build shows PRO and the locked card.
- [ ] Workouts → split card → gallery → pick Push / Pull / Legs → board shows Push, Pull, Legs. Push → Use this template → editor shows "Push · Push / Pull / Legs" → Save → board and library show it; Week shows it on push days (also without Pro).
- [ ] Other splits → Upper / Lower → Upper → New workout → save → library tag greyed ("used when you switch"); switch split to Upper / Lower → it's on upper days.
- [ ] Library: Start opens the session; ⋯ → Duplicate ("… copy", no day), Delete asks first. Editor "Split day" sheet lists all 8 days, own split first; "No day" removes it.
- [ ] Season sport: Today card says Season; tap → Season screen.
- [ ] Onboarding: new "How do you want to lift?" step after Goal; pick "I'll build my own" → Today shows "Build your first workout" → Create workout with a starting weight → Today lists it with Start. Without Pro too, next lifting days show that workout's name (own mode is free). In Camp mode without Pro, "Let the plan use this" shows the Pro lock.
- [ ] Plan settings: "Who builds the sessions" switches Camp / I build my own; preview updates.
- [ ] Today always shows "Your workouts" / Create workout (Camp style too).
- [ ] Onboarding look: accent eyebrow + big headline on every step, option cards fill on select; welcome shows "YOUR WEEK · {sport}" sample week assembling row by row (Reduce Motion: fades). Non-combat sport (e.g. Soccer): no sparring / fight / rounds words anywhere in onboarding.

## Camp 2.0 (2026-12-28)
Free build and Pro-unlocked build.
- [ ] Fresh install: first screen reads "Your sport comes first. Your lifting follows." with the not-medical-advice line; tapping Boxing advances.
- [ ] Seven steps, progress bar moves a seventh each time; back works on every step; killing the app mid-way resumes on the same step.
- [ ] Schedule step: intensities read Technical / Moderate / Hard / Varies; competition is optional (Not now / Yes + date). Skipping the schedule still reaches Review.
- [ ] Goal step shows Strength, Power, General athletic development, Muscle development; no split picker.
- [ ] Equipment: Full gym / Basic gym / Home equipment / Custom (chips appear only for Custom).
- [ ] Lifting availability: pick 3 days/week, then pick Mon/Wed/Fri as preferred → after finishing, the week places lifts only on those days. Picking 2 preferred days with 3 lifts shows the warning and Camp picks the days.
- [ ] Review: one conflict card (current vs Camp's proposal, one sentence naming your hard day), start choice, the week; "Start training" saves; the paywall then opens once and "Or continue with Camp Free" closes it.
- [ ] Paywall: "Your training. Continuously coordinated.", three benefits, $29.99/year shown as about $2.50/month, local prices, Restore, no founding banner or countdown.
- [ ] Today order: Training overview (status pill + Up next), session or "No strength session scheduled today", check-in, This week strip with "x / y Completed strength sessions", workouts, recap. No "behind" wording, no make-up suggestions.
- [ ] Sharp pain check-in → the red card "rest from lifting today and get it assessed by a qualified professional"; no session to start, no mobility routine, no "do the original" option; status pill "Adjusted for pain".
- [ ] Free build after week 1: Today still shows this week's session (no lock); Week tab: this week open, next week shows the Pro lock.
- [ ] No Fuel tab anywhere (tabs: Today · Week · Workouts · Log); Log shows no calories; training log has no calorie field.
- [ ] Cyan accent across buttons, tab bar and highlights; Settings → Colours still switches palettes.
- [ ] `camp://gym/test-gym` (Safari or Notes link) opens the app; finishing onboarding afterwards sends `gym: test-gym` on onboarding_completed (check `events` in Supabase).
- [ ] TestFlight sport picker lists only combat sports + Other.
