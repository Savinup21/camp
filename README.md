 <p align="center">
  <img src="assets/icon.png" width="120" alt="Camp app icon" />
</p>

<h1 align="center">Camp</h1>

<p align="center">
  **A workout app built for combat-sport athletes.**

  iPhone app · iOS 17+ · Expo / React Native
</p>

<p align="center">
  <img src="docs/images/today.png" width="200" alt="Today screen" />
  <img src="docs/images/week.png" width="200" alt="Weekly schedule" />
  <img src="docs/images/session.png" width="200" alt="Workout log" />
  <img src="docs/images/fuel.png" width="200" alt="Nutrition tracking" />
</p>

## About

Camp is a workout app made for combat-sport athletes.

It is designed for people who train in:
- Boxing
- MMA
- Brazilian Jiu-Jitsu
- Muay Thai
- Wrestling

Unlike normal workout apps, Camp considers fight training when creating workout plans.

Its goal is to help athletes get stronger, build muscle, and improve their performance without hurting their fight training.

## Features

### Workout Planning
- Creates workout plans based on the user's goals.
- Supports 2–6 lifting days per week.
- Offers different workout splits.
- Adjusts workouts around fight training.
- Includes recovery and deload periods.

### Daily Check-Ins
- Tracks daily fight training.
- Asks how difficult training was.
- Adjusts workouts based on the user's recovery and activity.

### Fight Camp Mode
- Changes workouts when preparing for a fight.
- Adjusts training as fight day gets closer.
- Includes recovery after a fight.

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
- Supports different training goals: strength, size, power, and fight performance.
- Offers different workout splits.
- Lets users choose exercises they want to do more or less often.
- Allows saved workouts to be included in their training plan.

### Safety Features
- Adjusts workouts based on pain and recovery.
- Replaces exercises when needed.
- Reduces training when the user is not ready.
- Helps protect fight training from excessive lifting fatigue.

### Accounts and Data
- Supports Apple sign-in and optional Google sign-in.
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

Camp aims to make strength training easier to manage for combat-sport athletes.

It brings lifting, fight training, recovery, and nutrition tracking together in one app.
