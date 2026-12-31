# Android app

This directory contains the native Android client built with React Native and Expo Router. It uses the same Supabase Auth project and the same Next.js API as the desktop web app.

## Requirements

- Node.js LTS
- npm
- Expo account for cloud APK builds
- Supabase project shared with the web app
- A deployed HTTPS URL for the web API

## Configure

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the Supabase project.
3. Set `EXPO_PUBLIC_API_BASE_URL` to the deployed web application origin, without a trailing slash.
4. Do not put a Supabase service-role key, database password, JWT signing secret, or any other server secret in this folder. Expo public variables are bundled into the app.

## Run in development

```bash
npm install
npx expo start
```

Open the project with Expo Go on a compatible Android device, or use an Android emulator.

## Build an installable APK

From this directory:

```bash
npm install
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

The `preview` EAS profile is configured to produce an installable APK. The `production` profile produces an Android App Bundle (AAB).

## Current functionality

- Email/password sign-in and registration through the shared Supabase Auth project.
- Persistent mobile auth session using Expo SQLite's localStorage implementation.
- Loads the signed-in user's opportunities from `GET /api/jobs` with the Supabase access token.
- Refreshes the list and supports sign-out.

The app requires a configured Supabase project and a deployed, reachable web API. No APK has been built or device-tested yet.
