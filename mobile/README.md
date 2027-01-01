# Android app

This directory contains the native Android client built with React Native and Expo Router. It uses the same Supabase Auth project and the same Next.js API as the desktop web app.

## Requirements

- Node.js 22.13 or newer (Expo SDK 58 requirement)
- npm
- Expo account for cloud APK builds
- Supabase project shared with the web app
- A deployed HTTPS URL for the web API

## Configure

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the Supabase project.
3. Set `EXPO_PUBLIC_API_BASE_URL` to the deployed web application origin, without a trailing slash or path.
4. In Supabase Auth, add `freelanceagent://auth/callback` to the allowed redirect URLs for email confirmation.
5. Configure the web app's Supabase site URL and web redirect allowlist separately.
6. Do not put a Supabase service-role key, database password, JWT signing secret, or any other server secret in this folder. Expo public variables are bundled into the app.

## Run in development

```bash
npm install
npx expo install --fix
npx expo start
```

Open the project with Expo Go on a compatible Android device, or use an Android emulator. For testing custom-scheme email confirmation, use a development build or an installed standalone build.

## Build an installable APK

The repository is configured for an EAS cloud build, but each Expo account must link the project once before the first build. From this directory:

```bash
npm install
npx expo install --fix
npx eas-cli login
npx eas-cli project:init
```

When prompted, create a new EAS project or link the existing project owned by the intended Expo account. This command writes the account-specific `owner` and `extra.eas.projectId` into the app configuration. Review those values before continuing; do not copy another account's project ID.

Then configure the three public runtime values in a local `.env` file using `.env.example` as the template:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_API_BASE_URL`

Use the same Supabase project and deployed HTTPS API as the web app. Never commit `.env` or place server-only secrets in the mobile app.

Build the installable APK:

```bash
npx eas-cli build --platform android --profile preview
```

The `preview` EAS profile is configured to produce an installable APK. The `production` profile produces an Android App Bundle (AAB). EAS cloud builds require an authenticated Expo account and a linked EAS project; GitHub CI currently verifies the Android bundle but does not produce an APK.

## Video creation controls

The native agent screen can select an optional starting image from the device gallery and choose a duration of 6, 8, 10, 12, 14, 16, 18, or 20 seconds. Supported image formats are PNG, JPEG, WebP, and AVIF, with a 3 MB limit. The selected image is sent as a data URL to the authenticated API; no public image URL or client-side service key is required.

The displayed 1080p price is an estimate based on the configured model rate of USD 0.06 per second. Provider pricing can change, and the final provider charge may differ. Starting an approved video run can incur an external service charge.

## Current functionality

- Email/password sign-in and registration through the shared Supabase Auth project.
- Email confirmation deep link back into the Android app.
- Persistent mobile auth session using Expo SQLite's localStorage implementation.
- Loads the signed-in user's opportunities from `GET /api/jobs` with the Supabase access token.
- Refreshes the list and supports sign-out.
- Native gallery selection for image-to-video and duration selection for video generation.

The app requires a configured Supabase project and a deployed, reachable web API. No APK has been built or device-tested yet.
