 <p align="center">
  <img src="assets/icon.png" width="120" alt="Camp app icon" />
</p>

<h1 align="center">Camp: Lifting for Athletes</h1>

<p align="center">

  iPhone app · iOS 17+ · Expo / React Native
</p>

<p align="center">
  <img src="docs/images/today.png" width="200" alt="Today screen" />
  <img src="docs/images/week.png" width="200" alt="Weekly schedule" />
  <img src="docs/images/session.png" width="200" alt="Workout log" />
  <img src="docs/images/fuel.png" width="200" alt="Nutrition tracking" />
</p>

## About

Camp is a workout app made for athletes who lift alongside their sport.

The App Store version supports:
- Boxing
- MMA
- Brazilian Jiu-Jitsu
- Muay Thai
- Wrestling
- Kickboxing
- Any other sport (general wording)

Team and individual sports (basketball, soccer, tennis, running and more) are in TestFlight until a coach reviews each one.

Unlike normal workout apps, Camp considers your sport training when creating workout plans.

Its goal is to help athletes get stronger, build muscle, and improve their performance without hurting their sport training.

## Features

### Workout Planning
- Creates workout plans based on the user's goals.
- Supports 2–6 lifting days per week.
- Offers different workout splits.
- Adjusts workouts around sport training.
- Includes recovery and deload periods.

### Daily Check-Ins
- Tracks daily sport training.
- Asks how difficult training was.
- Adjusts workouts based on the user's recovery and activity.

### Camp Mode
- Changes workouts when preparing for a fight, competition or race.
- Adjusts training as the event gets closer.
- Includes recovery after the event.

### Season Mode
- For sports with a season: plans pre-season, in-season and post-season.
- Fewer sets in season so you stay fresh for games.

### Workout Tracking
- Records completed workouts.
- Tracks exercises, sets, and weights.
- Shows workout history.
- Allows users to create and save their own workouts.

### Nutrition Tracking
- Tracks food and meals.
- Allows users to search for foods.
- Estimates nutrition information from food photos.
- Tracks daily nutrition goals.

### Personalization
- Supports different training goals: strength, size, power, and all-round performance.
- Offers different workout splits.
- Lets users choose exercises they want to do more or less often.
- Allows saved workouts to be included in their training plan.

### Safety Features
- Adjusts workouts based on pain and recovery.
- Replaces exercises when needed.
- Reduces training when the user is not ready.
- Helps protect sport training from excessive lifting fatigue.

### Accounts and Data
- Supports Apple sign-in and optional Google sign-in.
- Signing in is required to buy Pro.
- Saves supported data to the cloud.
- Stores workout information and history.

## Technology

Camp is built using:

- **React Native:** Builds the mobile app.
- **Expo:** Helps develop and run the app.
- **TypeScript:** Used to write the app's code.
- **SQLite:** Stores data on the device.
- **Supabase:** Handles accounts, cloud storage, and server functions.
- **Apple Sign-In:** Allows users to sign in with Apple.

## Project Structure

| Folder | Contents |
|---|---|
| `app/` | App screens and navigation |
| `src/engine/` | Workout planning system |
| `src/sports/` | One settings file per sport |
| `src/db/` | Local database |
| `src/sync/` | Cloud data syncing |
| `src/analytics/` | App usage tracking |
| `src/auth/` | Authentication |
| `src/ui/` | App design and components |
| `supabase/` | Database migrations and server functions |
| `docs/` | Project documentation and screenshots |
| `__tests__/` | Automated tests |
| `.maestro/` | App testing flows |

## Project Goal

Camp aims to make strength training easier to manage for athletes.

It brings lifting, sport training, recovery, and nutrition tracking together in one app.
