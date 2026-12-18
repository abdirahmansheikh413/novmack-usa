# Abdirahman USA — engineering standards

Fleet management SaaS for commercial trucking: vehicles, drivers, repairs, maintenance, invoices, expenses.
Phase 1 = functional MVP. See `docs/REQUIREMENTS.md` for scope and `TASKS.md` for progress.

## Stack
Next.js (App Router) · TypeScript (strict) · Tailwind CSS · shadcn/ui · Supabase (Postgres, Auth, Storage) · Zod · Recharts · Lucide · Vitest · Playwright. PWA, Vercel-ready.

## Commands
```bash
npm run dev            # Next dev server on :3000
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm test               # Vitest unit + integration
npm run test:e2e       # Playwright (builds and starts the app; needs local Supabase running)
npm run build          # production build
npx supabase start     # local Postgres/Auth/Storage (needs Docker)
npx supabase db reset  # re-apply migrations + dev seed (LOCAL ONLY)
npm run db:types       # regenerate types/database.ts from local schema
```

## Next.js 16.5 notes
- This Next version differs from older docs: read `node_modules/next/dist/docs/` before using an unfamiliar API (see `AGENTS.md`).
- `proxy.ts` replaces `middleware.ts`. `cacheComponents` is deliberately off (see docs/ARCHITECTURE.md).

## Rules
- **Tenant isolation is non-negotiable.** Every business table has `organization_id`, RLS enabled, and policies using `app.is_member()` / `app.has_role()`. A new table without RLS fails review.
- **Authorize twice.** RLS in the database *and* a role check in the server action/route (`lib/auth/guards.ts`). Never rely on hiding UI.
- **Service-role key is server-only.** Only `lib/supabase/admin.ts` may read `SUPABASE_SERVICE_ROLE_KEY`; it imports `server-only`. Use it only for invitations, seed, demo sign-in and audit writes that RLS cannot express.
- **Validate every input with Zod** at the boundary (server actions, route handlers). Schemas live in `lib/validation/`, shared with forms.
- **Money is integer cents** (`bigint` in Postgres, `number` in TS, formatted only at display). Never floats for currency.
- **Mutations go through `lib/services/*`**, which write the matching `audit_logs` / `repair_activity` row in the same call.
- **Files go to private buckets.** Read via signed URLs that expire (default 5 min). Validate MIME + size server-side.
- **Migrations are append-only.** Never edit an applied migration; add a new one. Archive (`archived_at`) instead of deleting business records.
- **No secrets in code or git.** `.env.local` is gitignored; `.env.example` lists every variable with no values.
- **No fake integrations.** Anything not built shows a clear "Not available in Phase 1" state.
- Demo data comes only from `supabase/demo/demo_company.sql` (fixed ids, random passwords, safe on the live database) plus `supabase/seed.sql` (local password only), and is labelled as demo. Demo visitors can't upload or invite (`lib/demo.ts`).

## Code style
- Server Components by default; `"use client"` only where interaction needs it.
- Server Actions for form mutations; route handlers (`app/api`) for uploads, CSV export, webhooks later.
- Name files kebab-case; components PascalCase; one component per file in `components/<domain>/`.
- Every list view has loading (`loading.tsx`), error (`error.tsx`) and empty states.
- Accessibility: labelled inputs, 44px touch targets, visible focus, WCAG AA contrast in both themes.

## Before finishing a milestone
lint → typecheck → unit tests → e2e → build, all green; update `TASKS.md`; write the milestone report.
