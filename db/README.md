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
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/006_create_project_run_artifacts.sql
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/007_add_video_generation.sql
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

## AI execution and private artifact storage

The execution API is opt-in and requires server-side configuration:

- Set `OPENAI_API_KEY` only in the hosting provider's server environment.
- Optionally set `OPENAI_TEXT_MODEL` and `OPENAI_IMAGE_MODEL`; defaults are documented in `.env.example`.
- Create a **private** Supabase Storage bucket named `freelance-artifacts` (or set `SUPABASE_STORAGE_BUCKET` to another private bucket). Allow `image/png` and `video/mp4`, and set the bucket file-size limit to at least 100 MB for the current video adapter.
- Set `SUPABASE_SERVICE_ROLE_KEY` only as a server secret. Never prefix it with `NEXT_PUBLIC_`, and never add it to the Android app.

Text deliverables are stored in PostgreSQL. Image files are uploaded to the private bucket and served through short-lived signed URLs after the authenticated API verifies ownership. Do not make the bucket public.

The execution adapters support text drafts (writing, translation, programming notes), image/graphic generation, and asynchronous video generation. Video tasks use the fal queue and are copied into the same private Supabase Storage bucket before they appear as reviewable artifacts. Set `FAL_KEY` only as a server secret. Apply migration `007_add_video_generation.sql` to add provider request tracking and the video artifact type. The current video adapter uses the LTX 2.3 Fast text-to-video endpoint with a fixed six-second, 1080p output. Provider charges apply when a generation is submitted; rates can change. Do not expose `FAL_KEY` to the browser or Android app. Translation only works when source text is included in the approved scope or listing; otherwise the model should request the missing source text. Programming output is a draft and is never executed, tested, or committed by the agent.
