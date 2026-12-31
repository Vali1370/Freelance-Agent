# Database setup

The app expects PostgreSQL 16 or newer.

1. Create an empty database and a dedicated application user.
2. Set `DATABASE_URL` in the server environment. Never expose it through a
   `NEXT_PUBLIC_*` variable or bundle it into the Android app.
3. If your managed database requires TLS, set `DATABASE_SSL=true`.
4. Apply migrations in numeric order, for example:

   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/001_create_jobs.sql
   ```

The application does not run migrations automatically. Run them as a controlled
deployment step using a database role with the required DDL permissions.

The connection pool is created lazily on the server and reused between requests.
Do not import `src/lib/db.ts` into client components or mobile code.
