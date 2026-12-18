# Abdirahman USA

Fleet management platform for commercial trucking: vehicles, drivers, repairs, maintenance, invoices and expenses.

Phase 1 MVP in progress. See [TASKS.md](TASKS.md) for status and [docs/](docs/) for architecture, database, security and requirements.

## Run it locally (macOS)

Requirements: Node 22+, Docker Desktop (running).

```bash
npm install
npx supabase start          # local Postgres, Auth, Storage and an email inbox (first run downloads images)
npx supabase db reset       # apply migrations
npx supabase status -o env  # copy API_URL, PUBLISHABLE_KEY, SECRET_KEY into .env.local (see .env.example)
npm run dev                 # http://localhost:3000
```

Emails (verification, password reset) are not sent locally. Open the local inbox at http://127.0.0.1:54324.

## Checks

```bash
npm run lint
npm run typecheck
npm test            # unit + database security tests (needs local Supabase)
npm run test:e2e    # browser tests (builds the app; needs local Supabase)
npm run build
```

## Project layout

- `app/(marketing)` public site · `app/(auth)` sign-in flows · `app/(dashboard)` the app · `app/driver` mobile portal · `app/onboarding`
- `lib/supabase` clients · `lib/auth` session, guards, role permissions · `lib/validation` Zod schemas · `lib/services` server-side writes
- `supabase/migrations` database schema and security policies · `supabase/templates` auth emails
- `tests/unit`, `tests/db`, `tests/e2e`
