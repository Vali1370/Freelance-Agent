# Freelance Agent

A cross-platform assistant for discovering legitimate freelance opportunities, evaluating fit and effort, drafting proposals, and organizing delivery workflows. The desktop app and Android app use one secure API, one Supabase Auth project, and one PostgreSQL database.

## Project status

The web dashboard and initial Android React Native/Expo client are scaffolded. The web side includes PostgreSQL persistence, Supabase JWT verification, an authenticated user-scoped jobs API, and web sign-in/registration pages. The Android app includes native sign-in/registration screens and a workspace that reads opportunities from the same API. A live freelance source, production Supabase configuration, deployment, APK build, and device testing are still pending.

## Architecture

- `src/`: Next.js web dashboard and server-side API.
- `mobile/`: installable Android app built with React Native / Expo.
- PostgreSQL: shared storage for discovered opportunities and workflow data.
- Supabase Auth: shared identity provider for web and Android access tokens.

## Web requirements and setup

- Node.js 20 or newer
- npm
- PostgreSQL 16 or newer
- A Supabase project

1. Copy `.env.example` to `.env.local`.
2. Configure server database and Supabase values.
3. Apply SQL migrations in numeric order as described in [Database setup](db/README.md).
4. Run `npm install`, then `npm run dev`.

## Android setup

See [mobile/README.md](mobile/README.md). The Android app reads the same Supabase project and calls the deployed web API. It includes native login, registration, email-confirmation deep linking, and a personal opportunities list. Public Expo variables are bundled into the app; never add server secrets to the mobile environment. Expo SDK 58 requires Node.js 22.13 or newer.

## Authenticated API

`GET /api/jobs` requires a Supabase access token in the Authorization Bearer header. Results are scoped to the authenticated user through `user_jobs`. The API verifies JWT signature, issuer, audience, and subject. Asymmetric signing keys are verified through the project's public JWKS endpoint; legacy HS256 projects can use the server-only `SUPABASE_JWT_SECRET` variable.

## Candidate profile

Candidate preferences are stored per authenticated user in PostgreSQL and shared by the web and Android clients through the same API. Apply migration `003_create_candidate_profiles.sql` after the existing jobs migrations.

- `GET /api/profile`: read the signed-in user's saved profile.
- `PUT /api/profile`: replace the signed-in user's profile. The web workspace and native Android profile screen both use this API. Example body:

```json
{
  "skills": ["video editing", "Persian", "motion graphics"],
  "preferredCategories": ["video", "graphic"],
  "minimumBudget": 100,
  "preferredCurrency": "USD"
}
```

The profile is scoped to the verified Supabase user ID; clients cannot choose another user's ID.

## Opportunity evaluation (v1)

`POST /api/jobs/evaluate` requires the same authenticated Supabase Bearer token as the jobs list. It evaluates only opportunities already associated with the signed-in user and sorts them by score. The web workspace includes a profile editor and an opportunity evaluation panel. Android includes native profile and recommendations screens. Both clients use the same authenticated API and PostgreSQL profile record. The endpoint uses the saved profile by default. A JSON profile may optionally be sent for a one-off evaluation without changing the saved profile. Example:

```json
{
  "skills": ["video editing", "Persian", "motion graphics"],
  "preferredCategories": ["video", "graphic"],
  "minimumBudget": 100,
  "preferredCurrency": "USD"
}
```

The deterministic score uses category fit (25%), skill overlap (35%), budget fit (15%), deadline (15%), and description clarity (10%). If `minimumBudget` is supplied, also provide `preferredCurrency` as a three-letter ISO 4217 code. Budget is compared only when the job currency matches; no exchange rate is guessed or applied. Missing or mismatched currencies receive a neutral budget score and an explicit caution. The response includes the score breakdown, matched skills, reasons, and cautions. Missing profile preferences receive neutral/limited scores rather than being treated as confirmed matches. Scores are prioritization aids, not predictions of hiring, earnings, or project success. The endpoint does not generate or send proposals. Run the scoring unit tests with `npm test`.

## Safety and platform rules

- Only public APIs, feeds, or sources whose terms permit automated access may be connected.
- Never bypass authentication, paywalls, CAPTCHAs, rate limits, or platform restrictions.
- Human approval is required before sending proposals, accepting work, making payments, or final delivery.
- Keep database credentials and provider secrets on the server; never bundle them into the Android app.
- Validate and allowlist outbound source hosts to reduce SSRF risk.

## License

No license has been selected yet. Until one is added, normal copyright applies.
