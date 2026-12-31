# Freelance Agent

A cross-platform assistant for discovering legitimate freelance opportunities, evaluating fit and effort, drafting proposals, and organizing delivery workflows. The desktop app and Android app use one secure API, one Supabase Auth project, and one PostgreSQL database.

## Project status

The web dashboard and initial Android React Native/Expo client are scaffolded. The web side includes PostgreSQL persistence, Supabase JWT verification, an authenticated user-scoped jobs API, candidate profiles, opportunity scoring, in-app notifications, and a planning-only project workflow. The Android app includes native authentication and workspace screens. Production Supabase configuration, deployment, APK build, migration application, and device testing are still pending.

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

## Public job feeds

The first live-source adapters use the official public feeds from [Remote OK](https://remoteok.com/faq) and [We Work Remotely](https://weworkremotely.com/remote-job-rss-feed). Both sources ask aggregators to credit the source and link each listing to its original post; the app keeps the original listing URL and displays the source name.

- `POST /api/jobs/refresh`: fetch the public feeds, normalize listings, and associate the discovered jobs with the authenticated user.
- Manual refresh is available from the web workspace and native Android dashboard. A protected server-side scheduled endpoint at `GET /api/cron/jobs/refresh` also imports public listings while the phone is offline. It stores each listing once and associates it with users who have saved a candidate profile.
- These feeds include remote employment roles and may not all be freelance contracts or paid one-off gigs. Review each original listing before applying.
- The app does not log in to job boards or bypass access controls. Feed requests have fixed HTTPS destinations, redirects are rejected, and response size and time are bounded.

## Server-side scheduled discovery

The deployment includes a Vercel Cron configuration that calls the protected endpoint once per day. Set `CRON_SECRET` in the hosting provider's server environment; the scheduled request must send it as a Bearer token. Never add this secret to `NEXT_PUBLIC_*` variables or the Android app. The schedule only runs after the app is deployed to Vercel with the environment variable configured. Vercel documents the Bearer-token protection pattern for cron endpoints. The once-daily schedule is deliberately conservative because Vercel Hobby plans limit Cron Jobs to one run per day. See [Vercel Cron security](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs).

Scheduled imports are linked to accounts that have saved a candidate profile. Notifications and automatic proposal sending are not enabled yet; proposals and project acceptance still require human approval.

## Smart notifications

Apply migration `004_create_notifications.sql` after migration 003. During scheduled ingestion, newly linked opportunities are scored against each user's saved candidate profile. An in-app notification is created only for new matches scoring 60/100 or higher; each alert includes the score, matched skills, reasons, cautions, and the original listing link. Duplicate alerts are prevented by a database unique constraint. The web `/notifications` page and native Android notifications screen use the same authenticated API. `GET /api/notifications` lists a user's alerts; `PATCH /api/notifications` marks selected alerts or all alerts as read. This is in-app notification storage, not push notifications; OS push delivery is a later integration.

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

## Project planning engine (v1)

Apply migration `006_create_project_run_artifacts.sql` after migration 005 (and migrations 001–005 in order). The authenticated API provides:

- `POST /api/agent/runs`: create a planning-only run for a job already associated with the signed-in user. Optional `scope` text is limited to 2,000 characters.
- `GET /api/agent/runs`: list only the signed-in user's runs.
- `GET /api/agent/runs/:id`: view a run and its ordered steps.
- `POST /api/agent/runs/:id/approve`: approve the plan only.
- `POST /api/agent/runs/:id/execute`: explicitly start one supported execution after approval. It moves the run to human review when an artifact is produced.
- `GET /api/agent/artifacts/:id`: read a text artifact or receive a short-lived signed URL for a private image artifact.
- `GET /api/agent/capabilities`: show which execution categories have their server-side configuration present.
- `POST /api/agent/runs/:id/video-status`: refresh a queued video task; on completion, download the MP4 into private storage and move the run to human review.

The v1 planner selects a category-specific workflow and a preliminary hour range. The web page is available at `/agent`, and the native Android dashboard links to its planning screen. Both clients use the same authenticated API and shared PostgreSQL records. It does not claim that a task has been completed, does not calculate a monetary quote, and does not call external generation services. The first user-triggered execution adapters now support text drafts (writing, translation, programming notes) through the OpenAI Responses API and image/graphic generation through the OpenAI Images API. Text outputs are stored in PostgreSQL; generated images and MP4 videos use a private Supabase Storage bucket and short-lived signed URLs. Video generation uses the fal queue with the LTX 2.3 Fast text-to-video model; requests are asynchronous, status is refreshed from the web or Android client, and the final MP4 is copied into private storage before review. The current video preset is six seconds at 1080p with generated audio disabled. Provider billing applies when the user explicitly starts a video run, and rates may change. Automated test execution for generated code, full automated quality scoring, and native push notifications remain future work. Approval is recorded separately from execution. No client contact, proposal submission, contract acceptance, payment, or final delivery is automated.

## Safety and platform rules

- Only public APIs, feeds, or sources whose terms permit automated access may be connected.
- Never bypass authentication, paywalls, CAPTCHAs, rate limits, or platform restrictions.
- Human approval is required before sending proposals, accepting work, making payments, or final delivery.
- Keep database credentials and provider secrets on the server; never bundle them into the Android app.
- Validate and allowlist outbound source hosts to reduce SSRF risk.

## License

No license has been selected yet. Until one is added, normal copyright applies.

Execution requires server-only `OPENAI_API_KEY`; image/graphic tasks also require a private Supabase Storage bucket and `SUPABASE_SERVICE_ROLE_KEY`. See [database setup](db/README.md). Never place these credentials in mobile or public environment variables. A run must be explicitly approved and explicitly started. Video generation requires server-only `FAL_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, a private storage bucket, and migration 007. It is not available until these are configured.
