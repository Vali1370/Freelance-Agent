# Freelance Agent

A cross-platform assistant for discovering legitimate freelance opportunities, evaluating fit and effort, drafting proposals, and organizing delivery workflows. The desktop app and Android app will use one secure API and shared PostgreSQL database.

## Project status

The initial Next.js dashboard, source-adapter contracts, normalization, PostgreSQL persistence, Supabase JWT verification, and an authenticated user-scoped jobs read endpoint are in place. Android, sign-in screens, scheduled discovery, AI-assisted production, and payment integrations remain planned phases. No live freelance source is connected yet.

## Planned architecture

- `src/`: Next.js web dashboard and server-side API.
- `mobile/`: installable Android app built with React Native / Expo.
- `shared/`: shared types and validation used by web and mobile.
- PostgreSQL: one source of truth for jobs, proposals, and workflow state.
- Supabase Auth: shared identity provider for web and Android access tokens.

## Requirements

- Node.js 20 or newer
- npm
- PostgreSQL 16 or newer
- A Supabase project for authentication

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL`, `DATABASE_SSL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Apply SQL migrations in numeric order as described in [Database setup](db/README.md).
4. Install dependencies: `npm install`.
5. Start the development server: `npm run dev`.
6. Open `http://localhost:3000`.

## Authenticated API

`GET /api/jobs` requires a Supabase access token:

```http
Authorization: Bearer <access-token>
```

Optional query parameters: `limit` (1–100), `offset` (0 or greater), `status`, and `category`. Results are scoped to the authenticated user through `user_jobs`. The API verifies JWT signature, issuer, audience, and subject. Asymmetric Supabase signing keys are verified through the project's public JWKS endpoint; legacy HS256 projects can use the server-only `SUPABASE_JWT_SECRET` variable.

A basic web sign-in page (`/login`) and user workspace (`/workspace`) are included. Create/confirm users in Supabase Auth; account registration is intentionally not exposed by the app yet. The Android sign-in client is the next implementation phase. Until a real Supabase project is configured and tested, treat the flow as scaffold code rather than a verified production login.

## Safety and platform rules

- Only public APIs, feeds, or sources whose terms permit automated access may be connected.
- Never bypass authentication, paywalls, CAPTCHAs, rate limits, or platform restrictions.
- Human approval is required before sending proposals, accepting work, making payments, or final delivery.
- Keep database credentials and provider secrets on the server; never bundle them into the Android app.
- Keep API routes behind authentication and authorization before public deployment.
- Validate and allowlist outbound source hosts to reduce SSRF risk.

## Configuration

See `.env.example` and [Database setup](db/README.md). Do not commit `.env.local` or production secrets.

## License

No license has been selected yet. Until one is added, normal copyright applies.
