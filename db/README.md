# Database setup

The app expects PostgreSQL 16 or newer.

1. Create an empty database and a dedicated application user.
2. Set `DATABASE_URL` in the server environment. Never expose it through a
   `NEXT_PUBLIC_*` variable or bundle it into the Android app.
3. Set `SUPABASE_URL` to the project URL used for authentication.
4. If your managed database requires TLS, set `DATABASE_SSL=true`.
5. Apply migrations in numeric order:

   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/001_create_jobs.sql
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/002_create_user_jobs.sql
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/003_create_candidate_profiles.sql
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/004_create_notifications.sql
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/005_create_project_runs.sql
   ```

The application does not run migrations automatically. Run them as a controlled
deployment step using a database role with the required DDL permissions.

The connection pool is created lazily on the server and reused between requests.
Do not import `src/lib/db.ts` into client components or mobile code.

## Authentication

The API verifies Supabase access-token signatures using the project's public
JWKS endpoint. Use the same Supabase Auth project for web and Android so both
clients share a user identity. The database stores user-to-job associations
in `user_jobs`; the UUID is taken only from the verified token subject.
