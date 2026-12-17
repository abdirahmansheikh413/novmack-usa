# Architecture

## Overview

```mermaid
flowchart LR
  B[Browser / installed PWA] -->|HTTPS| N[Next.js on Vercel]
  N -->|anon key + user JWT cookie| SB[(Supabase Postgres + RLS)]
  N -->|signed upload / download URLs| ST[(Supabase Storage, private buckets)]
  N -.->|service role, server-only| SB
  SB --> AU[Supabase Auth: email + password, verification, reset]
```

One Next.js app serves the marketing site, auth, the desktop dashboard and the mobile driver portal. Supabase supplies the database, auth and file storage. There is no separate backend service in Phase 1.

## Key decisions

| Decision | Choice | Why |
|---|---|---|
| Rendering | Server Components + Server Actions | Data is fetched on the server with the user's own session, so RLS applies and no API layer has to be duplicated. |
| Data access | `@supabase/ssr` with cookie sessions | The official way to use Supabase Auth with the App Router; the same session works in proxy.ts, server components and actions. |
| Authorization | RLS **and** server guards | RLS is the last line of defence (even a bug in our code can't leak another org's data); guards give clear errors and stop wasted work. |
| Tenancy | Shared schema, `organization_id` on every row | Simplest model that Postgres RLS handles well; scales to thousands of orgs. |
| Active organization | Stored in `profiles.active_organization_id` | A user can belong to more than one org later; Phase 1 UI assumes one. |
| Money | `bigint` cents | Avoids floating-point rounding in totals and reports. |
| Files | Private buckets, path `org/{org_id}/{entity}/{uuid}.{ext}` | Storage policies can check the org from the path; nothing is public. |
| Uploads | Browser uploads directly to Storage with a signed upload URL issued by the server after validation | Large files never pass through Vercel function limits; the server still decides what may be uploaded. |
| Duplicate invoices | SHA-256 of file computed in browser, verified server-side after upload, plus (vendor, invoice number, total) match | Catches both identical files and re-scanned copies of the same invoice. |
| Rate limiting | Postgres-backed fixed-window counter (`app.rate_limit` table + function) | No extra paid service needed in Phase 1; swap for Upstash/Vercel KV later behind the same interface. |
| PWA | Web manifest + small service worker caching the app shell only | Installable on phones; no offline data sync in Phase 1 (avoids stale/insecure cached records). |
| Charts | Recharts | Requested; works well with server-computed series. |
| Validation | Zod 4 schemas shared by forms and server | One source of truth for rules. |
| Tests | Vitest (units, services, RLS via local Supabase), Playwright (e2e, mobile viewport, axe) | Requested; local Supabase in Docker makes real RLS tests possible. |

## Versions (checked 2026-12-13)

Next 16.5 · React 19.3 · Tailwind 4.3 · @supabase/supabase-js 2.120 · @supabase/ssr 0.12 · Zod 4.6 · Recharts 3.11 · Vitest 5.1 · Playwright 1.66 · lucide-react latest.

TypeScript: **5.x** (decided in M1). `create-next-app` 16.5 pins `typescript ^5` and typescript-eslint targets 5.x; TypeScript 7 can be adopted once both support it.

## Decisions made during Milestone 1

| Decision | Why |
|---|---|
| **Cache Components off** (`cacheComponents: false`) | Next 16 turns it on by default. With it on, every session/cookie read must sit inside `<Suspense>` or the build fails. Almost every app page is per-user, so it added complexity with no caching benefit yet. Marketing pages are still pre-rendered as static. Revisit when dashboards get heavy. |
| **`proxy.ts`, not `middleware.ts`** | Next 16 renamed Middleware to Proxy. It only refreshes the Supabase session and does optimistic redirects; real checks are in `lib/auth/guards.ts` and RLS. |
| **Email links use token hashes** (`/auth/confirm?token_hash=…`) | Supabase's default PKCE links only work in the browser that started sign-up. Drivers often open email on a different device. Custom templates live in `supabase/templates/`. |
| **Server Actions + `useActionState`** for every form | Validation errors come back per field; forms work before JavaScript loads. Passwords are never echoed back. |
| **Native `<select>`** in forms | Best on phones and posts cleanly in FormData. |
| **Organization address as columns** (not JSON) | Lets the database validate each part. |
| **Lead forms written with the service role** | `demo_requests` has no RLS policies at all (nobody can read or write it from a browser). The server validates, rate-limits by IP, then inserts. |
| **Rate limiter callable only by the service role** | Otherwise anyone with the public key could call it with fake keys. |
| **Sidebar state in a cookie** | Server renders the right width immediately (no flash). |
| **CSP without nonces** | Nonces would force every page dynamic. `script-src` includes `'unsafe-inline'`; noted in SECURITY.md. |

## Decisions made during Milestone 2

| Decision | Why |
|---|---|
| **Uploads go browser → storage with a signed upload URL**, then the server verifies | Server Actions cap request bodies at 1 MB; streaming 15 MB through Next would also cost memory. The server still decides who may upload and checks the real bytes afterwards. |
| **No storage policies for browser roles** | Every file read goes through an RLS check on `documents` first. One rule to reason about instead of two. |
| **Invitations as one-time links** (no email yet) | No email provider is chosen. The link is shown once to the inviter. Acceptance also works from onboarding by verified email, so it survives signing up on another device. |
| **Managers may invite drivers** | Day-to-day driver onboarding is a manager's job; inviting managers/accountants stays with owners. |
| **A driver can hold several vehicles; a vehicle has one driver** | Tractor + trailer is normal. The plan said one each; relaxed after review. |
| **Mileage only via `mileage_logs`** | Every odometer change is recorded with who and when; the form's odometer field writes a log entry. |
| **Activity feed from `audit_logs`** | Already written by triggers for every change; no second event table. Managers now see fleet entries. |
| **`requireCapability` redirects to `/no-access`** | Error messages are stripped in production, so error.tsx couldn't tell "forbidden" from "crashed". Next's `forbidden()` is still experimental. |
| **Status breakdown drawn with CSS bars**, not Recharts | Server-rendered, no client JavaScript, readable without a chart library. Recharts arrives with the spend charts in M4. |

## Decisions made during Milestone 3

| Decision | Why |
|---|---|
| **Workflow rules live in a Postgres trigger**, mirrored in `lib/repairs.ts` for the UI | The database is the one place every write passes through; the UI copy only decides which buttons to show. |
| **Approving is inserting an approval row**; a trigger moves the status | The decision and the status can't disagree, and every approval has a named approver and time. |
| **Rejecting sends a repair back to review** (not cancelled) | Usually the answer is "get another quote", not "don't fix the truck". Cancel stays a separate action. |
| **Drivers use three RPCs instead of table access** | Simplest way to guarantee they never see costs or shop details, even by crafting queries. |
| **Vehicle status follows repairs automatically** (`in_progress` → under repair) | Removes a step managers would forget; "out of service" stays manual. |
| **Next-due mileage/date are generated columns** | Always consistent with the interval and last-done values; due-soon/overdue is computed at read time because it depends on today and the odometer. |
| **Due soon = within 1,000 miles or 14 days; "today" in US Central time** | Simple fixed thresholds for Phase 1; per-org settings later. |
| **Receipts moved to Milestone 4** | Receipts belong with Invoice Cloud (duplicate detection, paid/unpaid), not as loose repair photos. |
| **Report form saves first, then uploads photos** | A weak phone signal can't lose the report itself; failed photos are reported and can be retried from the repair page. |

## Decisions made during Milestone 4

| Decision | Why |
|---|---|
| **Spending is counted from invoices only**, not repair final cost or maintenance cost fields | Those fields describe the same money; adding all three would double count. Invoices are the record of what was billed. |
| **Invoices and receipts share one table** (`kind`) | Same reporting, duplicate checks and paid/unpaid handling; receipts just start as "paid, needs review". |
| **Totals are generated columns**; line items, when given, set labor/parts/other in `save_invoice` | The total can never disagree with its parts, and saving an invoice with its lines is one transaction. |
| **Hard duplicate blocks vs soft warning** | Same file or same vendor + invoice number is certainly a duplicate (blocked in the database). Same vendor + date + total is only probably one, so the user confirms. |
| **One roll-up function (`expense_rollup`) feeds every figure**, aggregated in `lib/expenses.ts` | The dashboard, Expenses page and CSV can't disagree, and the aggregation is unit tested. |
| **Chart colours are fixed per category** (`--series-1..6`, checked for colour-blind separation in light and dark) with a table view | Colour follows the category, never its rank; the table covers anyone who can't use the chart. |
| **Automatic reading of amounts is not built** | Marked as Phase 2 on the form; amounts are typed in. |

## Decisions made for the phone app

| Decision | Why |
|---|---|
| **Installable web app (PWA), not an app-store app** | Free, no store review, one codebase, updates instantly. A store wrapper (Capacitor) or native app can come later if needed. |
| **Only driver pages work offline** | Drivers are the ones out of signal. Office users are at a desk; caching their pages would mean storing more private data on devices for little gain. |
| **Network first, saved copy as fallback** | Drivers always see fresh data when they have signal; the copy only covers no-signal moments. |
| **Outbox in IndexedDB, replayed through the same Server Actions** | No second API to secure; offline sends get exactly the same checks as online ones. |
| **Progress saved on each item** | A send that drops halfway resumes instead of filing a second report or receipt. |
| **No library for the service worker or IndexedDB** | The worker is ~100 lines and easy to read; fewer dependencies to keep updated. |

## Local environment (this Mac)

Present: Node 24, npm 11, git, Docker, gh.
Supabase CLI is a dev dependency (`npx supabase …`). Vercel CLI is not needed until deployment, which needs your approval.

## Folder structure

Follows the brief's layout:

```text
app/
  (marketing)/   home, features, fleet-solutions, driver-solutions, about, contact, demo, privacy, terms
  (auth)/        login, register, verify, forgot-password, reset-password, invite/[token]
  (dashboard)/   overview, fleet, drivers, repairs, maintenance, invoices, expenses, documents, settings
  driver/        mobile portal: home, vehicle, report, documents, profile
  onboarding/    create organization
  api/           upload-url, export/[kind].csv, health
components/ui|dashboard|fleet|repairs|invoices|maintenance|marketing
lib/supabase (browser.ts, server.ts, admin.ts, proxy.ts)
lib/auth (session.ts, guards.ts, permissions.ts)
lib/validation (zod schemas)   lib/services (one file per domain, all mutations)
supabase/migrations, supabase/seed.sql   tests/unit|db|e2e   docs/
```

Deviation: `onboarding/` sits outside `(dashboard)` because a signed-in user with no organization must reach it, while every `(dashboard)` route requires an organization.

## Permissions model

`lib/auth/permissions.ts` maps role → capabilities. The same map drives nav visibility, server guards and (mirrored in SQL) RLS policies.

| Capability | Owner | Manager | Driver | Accountant |
|---|---|---|---|---|
| Org settings, invite/remove members, roles | ✓ | invite drivers only | | |
| Vehicles & drivers: create/edit/archive | ✓ | ✓ | | |
| Vehicles: read | all | all | assigned only | all |
| Repairs: report | ✓ | ✓ | assigned vehicles | |
| Repairs: review, assign shop, approve, complete | ✓ | ✓ | | |
| Maintenance | ✓ | ✓ | read assigned | read |
| Invoices & expenses | ✓ | ✓ | upload receipts for own repairs | ✓ |
| Audit log / recent activity | ✓ | fleet entries | | |

## Extension points for later phases (not built now)
- `lib/services/invoices.ts` exposes `extractInvoice()` returning "not available"; Phase 2 AI extraction plugs in there.
- `vendors.kind` already distinguishes repair shop / parts supplier for a future marketplace.
- `profiles.preferred_language` stored now; translations later.
- No billing tables; Stripe will attach to `organizations` in its own phase.

## Role home pages

`/overview` renders a different home for each office role (`components/overview/*-home.tsx`); drivers
are sent to `/driver`. They are views only: capabilities in `lib/auth/permissions.ts` and RLS still
decide access, and the queries in `lib/services/overview.ts` run as the signed-in user. Pure logic
(month windows, due buckets, sidebar order) lives in `lib/role-home.ts` and is unit tested.

| Decision | Why |
|---|---|
| Spending compares this month so far with the same days of last month | A full last month against a partial current month always looks like a drop early in the month |
| Owner approves a repair for its estimate from the home page; sending back goes to the repair page | Approve is one click; sending back needs a written reason |
| An owner with no fleet manager also gets the manager's to-do lists | In small fleets the owner does the day-to-day work |
| Trailers are left out of "No driver assigned" | Trailers aren't assigned to drivers |
