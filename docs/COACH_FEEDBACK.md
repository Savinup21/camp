# Coach feedback process (Camp 2.0 §12–13)

Every sport joins production only after a coach with real experience in it reviews its config. Boxing first, then
BJJ and Muay Thai, then MMA and kickboxing, then wrestling, then other combat sports.

## What a coach reviews (one sport at a time)
1. **Words** — the sport's vocab in `src/sports/<sport>.ts`: session names, what "hard" means (sparring, live rounds,
   hard rolling), the event word, intensity labels. Wrong words lose athletes fast.
2. **Emphasis** — which body areas the sport needs fresh (`emphasis`, fatigue groups). Example: grappling needs
   grip and neck work kept light before hard rolling.
3. **Sample weeks** — `npm test -- sample-weeks` writes `__tests__/engine/__output__/sample-weeks.txt`. The coach
   reads three typical weeks (beginner 2 days, intermediate 3 days, a fight camp) and marks anything they'd change.
4. **Fight prep** — the strength → power → taper arc and the post-event week for that sport's typical camp length.
5. **Safety copy** — check-in messages for pain and low readiness. No diagnosis, no medical claims, no weight-cut advice.

## How feedback lands
- The coach fills the review sheet (one row per point: *where*, *what's wrong*, *what they'd do*). Free text is fine.
- Engineering turns each accepted point into a config or copy change plus a test. Physiological rules are not
  invented from one opinion: a change to engine rules needs two independent coach reviews agreeing.
- When every point is resolved, set `reviewed: true` in the sport's config, add the sport to `PRODUCTION_SPORTS`
  (`src/sports/production.ts`), and note the reviewer (initials + date) in `docs/AUDIT.md`.
  The production build guard refuses any listed sport that isn't `reviewed: true`.

## Gym partners
- Each partner gym gets a referral link `camp://gym/<gym-id>` (lower-case, dashes; e.g. `camp://gym/rumble-boxing`)
  and, if they offer a discount, an App Store offer code mapped in `public.gym_offers`.
- Reporting: `public.gym_referral_funnel` (opened → onboarded → first workout → week 3) and the existing
  revenue-by-gym views. Gyms see aggregate numbers only — never an individual athlete's data.
- Ask each partner coach for feedback after four weeks: what athletes asked about, what felt wrong, what they'd cut.
