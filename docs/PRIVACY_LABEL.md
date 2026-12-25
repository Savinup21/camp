# App Store privacy "nutrition label": draft

This must match `ios.privacyManifests` in `app.config.ts` (PrivacyInfo.xcprivacy). If you change one, change the other.

**Tracking: No.** No ad SDKs, no IDFA, no App Tracking Transparency prompt, no third-party analytics, no data brokers.

## Data linked to you
These are collected only when the athlete signs in with Apple, so their training can be backed up and restored.

| Category (App Store) | What exactly | Purpose |
|---|---|---|
| Health & Fitness → **Fitness** | Training schedule, planned and logged sessions, sets / reps / loads, camps | App Functionality |
| Health & Fitness → **Health** | Daily check-in: soreness, energy, pain region and severity | App Functionality |
| Identifiers → **User ID** | Supabase account id | App Functionality |
| Contact Info → **Email Address** | The sign-in email: Apple (often a private relay address) or Google, shown in Settings | App Functionality |
| Health & Fitness → **Health** (body weight) | One current body-weight number, optional, to size nutrition ranges — not tracked over time | App Functionality |
| Health & Fitness → **Fitness** (goal, cardio) | Nutrition goal (cut / build / maintain / recomp, age, height, sex, activity, optional target weight + timeline) and logged cardio | App Functionality |
| Health & Fitness → **Fitness** (diet) | Logged food: name, amount, calories, protein, carbs, fat, optional note | App Functionality |
| User Content → **Photos or Videos** | Meal photo(s) (up to 3 angles of one meal), only when the athlete uses a photo estimate (one-time consent). Downscaled to 1024 px, sent to OpenAI via our server for the estimate, not stored by us | App Functionality |
| User Content → **Other User Content** | The athlete's description of a meal ("chicken burrito, no cheese"), only when they use the food estimate, with or without a photo. Sent to OpenAI via our server for the estimate, not stored by us. Meal names they type are stored with their food log (synced when signed in) | App Functionality |
| Purchases → **Purchase History** | Subscription status (RevenueCat) | App Functionality |

## Data not linked to you
| Category | What exactly | Purpose |
|---|---|---|
| Usage Data → **Product Interaction** | First-party events (§6.2), keyed by a random per-install id. They're linked to the account only while signed in, and that link is removed on account deletion. | Analytics |

## Third parties
OpenAI receives the meal photo and/or the athlete's description for the food estimate only (processor; nothing stored by us). USDA FoodData Central receives search text and Open Food Facts receives scanned barcodes — no identifiers either way.

## Not collected
Name, phone, physical address, location, contacts, browsing history, search history, diagnostics / crash data. No weight history (one current body-weight number only).

## Never leaves the phone
"How did it go?" camp notes (`camp_notes`, local only, labelled "Only on this phone").

## Deletion
Settings → Delete account and data (typed "DELETE"):
- revokes Sign in with Apple,
- deletes every server row and the auth user,
- unlinks analytics events,
- wipes the phone.

## Required-reason APIs declared
- UserDefaults `CA92.1`
- File timestamp `C617.1`
- System boot time `35F9.1`
- Disk space `E174.1`

These cover React Native, Expo modules and SQLite. Before submitting, re-check the generated `PrivacyInfo.xcprivacy` in the archive after any dependency upgrade.
