# Freelance Agent

A cross-platform assistant for discovering legitimate freelance opportunities, evaluating fit and effort, drafting proposals, and organizing delivery workflows. The desktop app and Android app will use one secure API and shared PostgreSQL database.

## Project status

This repository starts with the web foundation and shared opportunity-discovery domain. Android, authentication, scheduled discovery, AI-assisted production, and payment integrations are planned phases; they are not represented as complete yet.

## Planned architecture

- `src/`: Next.js web dashboard and server-side API.
- `mobile/`: installable Android app built with React Native / Expo.
- `shared/`: shared types and validation used by web and mobile.
- PostgreSQL: one source of truth for jobs, proposals, and workflow state.

## Requirements

- Node.js 20 or newer
- npm
- PostgreSQL 16 or newer (or Docker)

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to your PostgreSQL connection string.
3. Install dependencies: `npm install`.
4. Start the development server: `npm run dev`.
5. Open `http://localhost:3000`.

The first dashboard uses clearly marked sample data until a permitted source adapter and database migrations are configured.

## Safety and platform rules

- Only public APIs, feeds, or sources whose terms permit automated access may be connected.
- Never bypass authentication, paywalls, CAPTCHAs, rate limits, or platform restrictions.
- Human approval is required before sending proposals, accepting work, making payments, or final delivery.
- Keep credentials and provider keys on the server; never put secrets in the Android app.
- Configure authentication and authorization before exposing API routes publicly.

## Configuration

See `.env.example`. Do not commit `.env.local` or production secrets.

## License

No license has been selected yet. Until one is added, normal copyright applies.
