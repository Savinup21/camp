# Camp 2.0 — known limitations

- **Boxing only in production.** Other combat sports are TestFlight-only until a coach reviews each config
  (`docs/COACH_FEEDBACK.md`). Team and individual sports and season mode are deferred; their configs remain so
  existing TestFlight athletes keep working, but they can't be picked.
- **General fitness guidance.** Camp isn't an AI trainer, a medical product or a replacement for a strength coach.
  It never diagnoses; sharp pain always means rest and a qualified assessment.
- **No nutrition.** Food logging, calories and macros were removed from the app. Old food data stays in the
  database and in backups (nothing deleted); there's no screen to view it.
- **Rules, not learning.** The engine is deterministic: same inputs, same plan. It doesn't learn from history beyond
  the logged sets that drive progression and the check-ins that drive readiness.
- **Preferred days are a whole-week choice.** They become rest pins on the other days; per-day session types are set
  in the Workouts tab (split board).
- **Free plans the current week.** Weeks ahead and automatic replanning are Pro. Safety changes are free, always.
- **Founding price.** Removed in the app; the App Store Connect introductory offer must be removed by hand.
- **Gym attribution** counts link opens per install, first link wins; it can't see installs that never open a link.
- **Server leftovers.** The `food-photo` and `food-search` Edge Functions are still deployed but unused by Camp 2.0.
