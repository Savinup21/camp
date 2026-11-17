# Store setup — what you configure by hand

Camp reads prices and offers **only** from RevenueCat, so everything below lives in App Store Connect (ASC) and RevenueCat — no app release needed to change it. Fight Pass is not sold (D23).

## 1. App Store Connect — business
- [ ] **Paid Apps agreement** accepted (Business → Agreements). Purchases fail silently until it's active.
- [ ] Banking + tax forms complete.
- [ ] **App Store Small Business Program**: enrol (Business → Small Business Program). Commission drops from 30% to 15% while proceeds are under $1M/year. Takes effect from the next fiscal month after approval.

## 2. App Store Connect — subscriptions
One subscription group: **Camp Pro**.

| Product ID | Duration | Price (USA) |
|---|---|---|
| `camp_pro_monthly` | 1 month | $4.99 |
| `camp_pro_yearly` | 1 year | $29.99 |

- [ ] Both products: display name, description, review screenshot (the paywall), **Ready to Submit**.
- [ ] Let ASC fill other countries from the USA price (or set them yourself).
- [ ] Attach both to the first app version when you submit it.

## 3. Launch offer on `camp_pro_yearly` (through Jan 7, 2027)
ASC → `camp_pro_yearly` → Subscription Prices → **Introductory Offers** → Create:
- [ ] Type **Pay up front**, duration **1 year**, price **$19.99**, eligibility **new subscribers**.
- [ ] Start: launch day. **End: January 7, 2027.**

The app shows "Founding price — ends Jan 7" only while this pay-up-front offer is live *and* it's on or before Jan 7 in New York (`LAUNCH_OFFER_END` in `src/config.ts`). If you end it early or extend it, change `LAUNCH_OFFER_END` too (banner copy says "Jan 7").

## 4. Switch back to the free trial (January 8, 2027)
- [ ] Create a new Introductory Offer on `camp_pro_yearly`: **Free trial, 1 week**, new subscribers, **start Jan 8, 2027**, no end date.
- Apple allows only one intro offer active per territory at a time — the dates must not overlap. You can create the Jan 8 offer in advance.
- Nothing to change in the app: the paywall switches to "7 days free, then $29.99/year" automatically, and the trial timeline appears.

## 5. Offer codes (not in v1.0)
v1.0 ships without offer codes: "Redeem a code" is hidden (`FEATURES.OFFER_CODES`, off) and the production release guard fails if it's switched on. When you add codes later: create them below, set `EXPO_PUBLIC_OFFER_CODES=true` in the production profile and remove the check in `scripts/releaseGuard.js`.

ASC → `camp_pro_yearly` → **Offer Codes** → Create:
- [ ] Choose eligibility (new / lapsed / current subscribers), type (free or discounted), duration.
- [ ] **One-time-use codes** (unique per person, up to 25k per quarter) for creators, coaches and giveaways, or **custom codes** (e.g. `FIGHTCAMP`) for a shared promo.
- Users redeem in **Settings → Pro → Have a code?** or on the paywall. The app opens Apple's sheet; Apple handles the code. We only record that a redemption happened (`offer_code_redeemed`), never the code.
- Codes also work from a URL: `https://apps.apple.com/redeem?ctx=offercodes&id=<APP_ID>&code=<CODE>`.
- [ ] **One offer per gym** (home gym $9.99 first year, testers free year, one per other gym). Give each a clear reference name, e.g. `gym-home`, `gym-<name>`, `beta-testers`.
- [ ] After creating each, map it in Supabase → SQL Editor:
  `insert into public.gym_offers (offer_code, gym) values ('gym-home', 'Home gym');`
  The value must match what RevenueCat sends as `offer_code` — check the first real event in `revenue_events` and fix the row if it differs. Unmapped codes show as "code (unmapped)" in `subscriptions_by_gym`.

## 6. RevenueCat
- [ ] iOS app added; App Store Connect **In-App Purchase key** (.p8) uploaded.
- [ ] Products `camp_pro_monthly`, `camp_pro_yearly` imported.
- [ ] Entitlement **`pro`** — both products attached.
- [ ] Offering marked **Current** with packages **Monthly** (`$rc_monthly`) and **Annual** (`$rc_annual`).
- [ ] Public iOS key (`appl_…`) → `EXPO_PUBLIC_REVENUECAT_IOS_KEY` (done: `.env` + EAS).
- [ ] Secret API key (`sk_…`) → Supabase secret `REVENUECAT_SECRET_KEY` (photo estimates check Pro with it).
- [ ] Webhook → `https://fbhurwozsznazfniwozj.supabase.co/functions/v1/revenuecat-webhook`, Authorization header = a long random string; same string → Supabase secret `REVENUECAT_WEBHOOK_AUTH`. Feeds the `trial_to_paid` analytics view.

## 7. Before submitting
- [ ] Sandbox purchase of each product on a dev build (Settings → App Store → Sandbox Account).
- [ ] Restore purchases after reinstall.
- [ ] (Not in v1.0) Redeem a test offer code once codes exist.
- [ ] `EXPO_PUBLIC_PRO_UNLOCKED` is `false` in the production build (the release guard enforces it).
