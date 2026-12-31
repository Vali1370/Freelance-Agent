# Freelance Agent

A cross-platform assistant for discovering legitimate freelance opportunities, evaluating fit and effort, drafting proposals, and organizing delivery workflows. The desktop app and Android app will use one secure API and shared PostgreSQL database.

## Project status

The initial Next.js dashboard, source-adapter contracts, normalization, PostgreSQL schema, server-side connection pool, and job persistence repository are in place. Android, authentication, scheduled discovery, AI-assisted production, and payment integrations remain planned phases. No live freelance source is connected yet.

## Planned architecture

- `src/`: Next.js web dashboard and server-side API.
- `mobile/`: installable Android app built with React Native / Expo.
- `shared/`: shared types and validation used by web and mobile.
- PostgreSQL: one source of truth for jobs, proposals, and workflow state.

## Requirements

- Node.js 20 or newer
- npm
- PostgreSQL 16 or newer

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to your PostgreSQL connection string.
3. Apply the SQL migrations as described in [Database setup](db/README.md).
4. Install dependencies: `npm install`.
5. Start the development server: `npm run dev`.
6. Open `http://localhost:3000`.

The database repository is server-only. It inserts discovered jobs and updates duplicate records by `(source, external_id)`, while preserving their workflow status.

## Safety and platform rules

- Only public APIs, feeds, or sources whose terms permit automated access may be connected.
- Never bypass authentication, paywalls, CAPTCHAs, rate limits, or platform restrictions.
- Human approval is required before sending proposals, accepting work, making payments, or final delivery.
- Keep credentials and provider keys on the server; never put secrets in the Android app.
- Configure authentication and authorization before exposing API routes publicly.
- Validate and allowlist outbound source hosts to reduce SSRF risk.

## Configuration

See `.env.example` and [Database setup](db/README.md). Do not commit `.env.local` or production secrets.

## License

No license has been selected yet. Until one is added, normal copyright applies.
