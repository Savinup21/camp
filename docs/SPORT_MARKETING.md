# Per-sport marketing: hooks and rules

One app (Camp: Lifting for Athletes). Each production sport gets its own social account and its own App Store
custom product page (`docs/STORE.md`). The bio link goes to that sport's page. Never a separate app.

**Only market a sport that's in `PRODUCTION_SPORTS`** (`src/sports/production.ts`): its config is reviewed and
the build lets people pick it. A sport still in TestFlight gets no posts, no page and no ads.

## Rules for every post (read before writing one)
- **No weight-cut advice. Ever.** No "make weight", "cut", "drop pounds", water-loading or sauna content, including as a joke. If someone asks, the answer is "talk to your coach or a medical professional."
- **No medical or injury claims.** Never "prevents injury", "rehab", "heals" or "safe for injuries". Say what the app does: "keeps heavy legs away from your hard days", "sharp pain → rest and get it checked".
- **No marks.** No league, team, school, federation, athlete, gym or brand names, logos, uniforms or music you don't have rights to. Film your own training or stock footage you've licensed.
- **No fake proof.** No invented reviews, ratings, user counts, before/after photos or "as seen on".
- **No pressure.** No countdown timers, "only today" or fake scarcity. The founding price has a real end date (Jan 7, 2027) and may be stated plainly; nothing else is urgent.
- **Real UI only.** Screen recordings from a real build. Reason lines come from the engine: capture them, don't type them.
- **Under-18s:** don't target ads at under-18s. Organic posts are fine; nothing that pushes a teen to train through pain or to add volume.
- **The free week is real:** say "first week free", never "free app".

Every post ends (caption or last frame) with one trust point: *No weight-cut advice.* / *Safety limits by age.* / *Sharp pain means rest and a check by a qualified professional.*

## Boxing (first custom page)
1. "Heavy squats the day before sparring? Camp won't let that happen."
2. Screen recording: add sparring on Thursday → Wednesday's heavy legs move. "Your coach moved sparring. Your lifting moved with it."
3. "Beat up from sparring? 10-second check-in. Today gets lighter."
4. "Lifting that knows you box." Show the Week tab with sparring days marked.
5. "Got a fight date? Strength, then power, then a taper so you show up fresh."
6. "Every session tells you why it's there." Close-up of a reason line.
7. "Shoulders cooked from pads? Pressing moves away from your hard sparring days."
8. "Neck work, built in. Light, and never right before hard sparring."
9. "Log a set one-handed between rounds of your life." Logger with big buttons.
10. "Works offline. No ads. No tracking. Just your plan."

## MMA
1. "Sparring, wrestling, pads — Camp plans your lifting around all of it."
2. "Hard wrestling Tuesday? Heavy legs aren't on Monday."
3. "One check-in, ten seconds: today's lifting matches how you feel."
4. "Fight date set. Camp builds the block: strength → power → taper → fight week → recovery week."
5. "Grip, neck, legs, pressing: every body part your training hammers gets protected."
6. "Week changed? Change it for this week only. Your usual week stays."
7. "No weight-cut advice. That's your coach's job, not an app's."
8. "Your lifting, placed around the sessions that actually matter."
9. "Swap a session in one tap. Short on time? Make it shorter."
10. "First week free. Then decide."

## BJJ
1. "Hard rolls tomorrow? Today's lifting keeps your grip and pulling fresh."
2. "Lifting built for people who roll." Week tab with rolling days.
3. "Camp moves heavy pulls away from your hardest rolling days."
4. "Comp coming up? Set the date. Camp tapers you into it."
5. "Smashed in class? Tell the check-in. Today gets lighter."
6. "Neck work, light and never right before hard rolling."
7. "Every lift has a reason line. No guessing why it's there."
8. "Open mat moved? Change this week only."
9. "Log in seconds, one hand, big buttons."
10. "No weight-cut advice. No ads. Works offline."

## Muay Thai
1. "Heavy legs and hard sparring don't share a day in Camp."
2. "Shins and legs cooked? The check-in lightens today's session."
3. "Fight date? Strength → power → taper. Recovery week after."
4. "Clinch work hammers your neck and grip. Camp plans around that."
5. "Your trainer moved sparring. Change it for this week; your lifting re-plans."
6. "Lifting that knows the difference between pads and hard sparring."
7. "Every session shows why it's placed where it is."
8. "Sharp pain? Camp says rest and get it checked."
9. "Short session today? Make it shorter in one tap."
10. "First week free. No ads. No tracking."

## Wrestling
1. "Live goes tomorrow? Today's lifting keeps your legs fresh."
2. "Practice, live wrestling, matches — Camp plans your lifting around them."
3. "Match or tournament on the calendar? Camp builds toward it, then tapers."
4. "Neck and grip take a beating. Camp protects them before hard days."
5. "Beat up from practice? Ten-second check-in. Lighter session."
6. "No weight-cut advice. Ever. Talk to your coach."
7. "Safety limits by age: 13–15, 16–17, 18+." (Organic only; no ads to under-18s.)
8. "Every lift tells you why it's there."
9. "Practice moved? Change this week only."
10. "Works offline, in the gym with no signal."

## Kickboxing
1. "Heavy legs never land the day before hard sparring."
2. "Lifting that fits around pads, bag work and sparring."
3. "Check in, ten seconds. Today's session matches how you feel."
4. "Fight date? Strength, power, taper — then a recovery week."
5. "Shoulders cooked? Pressing moves off your hard days."
6. "Coach changed the week? Change it for this week only."
7. "Every session shows its reason."
8. "Sharp pain means rest and a check by a qualified professional. No pushing through."
9. "Log fast, one-handed."
10. "No weight-cut advice. No ads. First week free."

## Default page / all athletes ("Other sport")
Posts for the main account. Generic words only ("practice", "games", "hard days").
1. "Lifting that plans around practice and games."
2. "Hard practice tomorrow? Today's lifting keeps your legs fresh."
3. "Add a hard day. Your lifting moves around it."
4. "Ten-second check-in. Today adjusts."
5. "Game or competition coming up? Camp tapers you into it."
6. "Every lift tells you why it's there."
7. "Safety limits by age. Sharp pain means rest and a check by a qualified professional."
8. "Your week changed? Change it for this week only."
9. "Works offline. No ads. No tracking."
10. "First week free."

## When a new sport ships (Part 4)
Write its 10 hooks here from its config: its words (`vocab`), event types and emphasis. Same rules. Check every
claim against what the build does for that sport (season mode, event types) before posting.
