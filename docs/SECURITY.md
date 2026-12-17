# Security

## Threat model (Phase 1)
| Threat | Control |
|---|---|
| User of org A reads/edits org B's data | RLS on every table keyed by membership; composite FKs; cross-tenant tests in CI |
| Driver sees other trucks or financials | RLS limits drivers to `app.driver_vehicle_ids()` and own records; server guards; role-aware nav |
| Direct object access to files | Private buckets; storage policies check org from path prefix; downloads only via signed URLs (5 min) issued after an RLS-checked lookup |
| Malicious upload | Server issues upload URL only for allowed MIME (PDF, JPEG, PNG, WebP) and size (≤15 MB); after upload, magic bytes verified server-side and mismatches deleted; files never served inline from our domain |
| Leaked service-role key | Only `lib/supabase/admin.ts` (imports `server-only`); never `NEXT_PUBLIC_`; build check fails if the key name appears in client bundles |
| Invitation token theft/replay | 32-byte random token, only SHA-256 stored, single use, 7-day expiry, email must match the accepting account |
| Brute force / spam | Supabase Auth rate limits; `app.rate_limit` on demo/contact forms, invites, uploads; honeypot field on public forms |
| Injection / bad input | Zod on every action/route; parameterized queries via supabase-js; no raw SQL string building |
| XSS | React escaping; no `dangerouslySetInnerHTML` on user data; strict CSP headers in `next.config` |
| CSRF | Server Actions' built-in origin check; route handlers verify `Origin` |
| Privilege escalation | Role changes owner-only, enforced in RLS; an org must keep ≥1 owner (trigger) |
| Repudiation | `audit_logs` written for every create/update/archive/approve/role change, insert-only (no update/delete policy) |

## Headers
`Content-Security-Policy` (self + Supabase URL), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera allowed for self only, for photo capture).

## Secrets
`.env.example` lists: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (safe in browser; RLS protects data), `SUPABASE_SERVICE_ROLE_KEY` (server only), `NEXT_PUBLIC_SITE_URL`. Real values live in `.env.local` (gitignored) and Vercel project env vars.

## Testing
- `tests/db/tenant-isolation.test.ts`: two orgs, every role; asserts select/insert/update on each table across orgs returns nothing or errors.
- Storage: user of org A cannot create a signed URL for org B's path.
- HTTP: unauthenticated and wrong-role requests to each dashboard route and API return redirect/403.

## Backup and recovery
- Supabase Pro plan includes daily backups; Point-in-Time Recovery is a paid add-on. The free plan has **no** downloadable backups — before real customer data, choose a paid plan (needs your approval) or schedule `pg_dump` exports.
- Storage files are not in database backups; document a periodic bucket export.
- Full runbook (restore steps, RPO/RTO targets) goes in `docs/DEPLOYMENT.md` in Milestone 5.

## Implemented in Milestone 1
- RLS on all 7 foundation tables; `demo_requests` and `rate_limits` have no policies (server-only).
- Audit trigger on organizations, memberships and invitations; `audit_logs` is insert-only via trigger.
- Last-owner protection trigger; invitations can never grant `owner`.
- Password policy: 10+ characters, letters and digits (Supabase config + Zod).
- Email verification required before sign-in; password change requires a recent login.
- Rate limits: login 20/10 min per IP and 8/10 min per email; register 5/h; resend and reset 5/h; lead forms 5/10 min per IP.
- Generic login error (no account enumeration); `safeNext()` blocks open redirects; sign-out is POST only.
- Headers: CSP, HSTS, nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy; `X-Powered-By` removed.
- Tests: `tests/db/tenant-isolation.test.ts` (23 cases) and e2e auth tests.

## Implemented in Milestone 2
- RLS on vehicles, drivers, driver_assignments, mileage_logs, documents. Drivers see only their assigned vehicles, their own driver record and files explicitly shared with them. Accountants read vehicles but not the driver list.
- Composite foreign keys `(organization_id, id)` so an assignment, mileage entry or document can never point at another organization's vehicle or driver.
- Uploads: server issues a one-time signed upload URL only after checking role, vehicle and declared type/size; after upload the server re-reads the file, checks its magic bytes and size, deletes it if it fails, and stores its SHA-256. Files open only via `/api/documents/[id]`, which reads the row through RLS and then redirects to a 5-minute signed URL.
- Invitations: 32 random bytes, only the SHA-256 stored, single use, 7-day expiry, must match the accepting user's verified email; managers may invite drivers only; owners can't be invited.
- Profile email is a server-maintained copy users can't edit.
- Role checks in pages and actions redirect to `/no-access` (production builds hide error details, so a thrown error couldn't explain itself).
- Tests: `tests/db/fleet.test.ts` (34 cases) plus the fleet e2e test, which also checks that a disguised HTML file is refused.

## Implemented in Milestone 3
- RLS on vendors, repair_requests, repair_approvals, repair_activity, maintenance_schedules, maintenance_records. Office roles (owner, manager, accountant) read repairs; only owners and managers change them.
- Drivers never read repair tables. They use `report_repair`, `my_repair_requests` and `cancel_my_repair`, which return only their own reports and no costs, shop or approval details.
- No insert policy on `repair_requests`: reporting goes through one function that checks role and vehicle assignment.
- The workflow is enforced by a database trigger, not just the UI: no skipped steps, no "approved" without an approval record, closed repairs locked. Approvals must be recorded as the signed-in user; a rejection needs a reason.
- The activity timeline is written by triggers; users may add comments only, as themselves, and can't edit or delete entries.
- Repair photos: images only (JPEG/PNG/WebP, magic bytes checked, 15 MB), at most 5 per report from the form, on a repair the uploader may see. Drivers may attach photos only to their own reports.
- Composite foreign keys keep a repair's vehicle, shop and photos inside one organization.
- Tests: `tests/db/repairs.test.ts` (35 cases), `tests/unit/repairs.test.ts`, `tests/e2e/repairs.spec.ts`.

## Implemented in Milestone 4
- RLS on invoices and invoice_line_items: owners, managers and accountants only. Drivers never read invoices; they file receipts through `submit_receipt` (checks role, vehicle assignment, that the photo is theirs and unused, amount 1¢–$100,000, date within a year) and see only their own via `my_receipts`.
- No deletes on invoices: mistakes are voided with a reason, and a void invoice is locked. Line items can't be changed on a void invoice.
- Duplicate protection is in the database (unique indexes on file SHA-256 and on vendor + invoice number), so it holds even if the form is bypassed. The server recomputes the file hash; the browser's hash is only used for an early warning.
- A trigger keeps the creator, submitter, kind and attached file immutable, records who reviewed a receipt, and checks a linked repair/maintenance record is for the same vehicle.
- Uploads: PDF/JPEG/PNG/WebP, magic bytes checked, 15 MB, rate limited (60/h per user for invoices, 30/h for receipts). Files that fail any check, or whose invoice fails to save, are removed.
- CSV exports require the right role (404 otherwise) and neutralise spreadsheet formulas (`=`, `+`, `-`, `@` prefixes).
- Demo data uses reserved `.test` addresses. The local password (`seed.sql`) is only set on a database with no real companies.
- Tests: `tests/db/invoices.test.ts` (20 cases), `tests/unit/invoices.test.ts` (23), `tests/e2e/invoices.spec.ts`.

## Phone app (installable web app)
- The service worker keeps only the three driver pages and the build files; office pages, API responses and documents are never stored. Saved pages are refreshed from the network whenever possible and deleted on sign-out (the app tells the service worker, and the sign-out response sends `Clear-Site-Data: "cache"`). A sign-out cancels any refresh already in progress.
- Unsent reports and receipts (text and photos) live in the phone's IndexedDB, tagged with the user who made them. They are only listed or sent while that same user is signed in, and they go through the same server actions, validation, role checks and row-level security as online sends.
- Retries can't create duplicates: report sends remember progress and look for an already-saved report before trying again; a receipt photo already on file is refused by the server and treated as sent.
- Limit: on a shared phone, anyone who opens the browser profile can see the last signed-in driver's saved truck page while offline until that driver signs out. Drivers should sign out on shared phones.

## Live demo
- Off unless `DEMO_MODE=on` on the server. When off, demo sessions are refused by `requireMembership` and `routeMembership`.
- Demo logins have random passwords nobody knows. `/try` signs visitors in on the server: the service-role key creates a one-time sign-in token and the server redeems it straight away. Nothing is emailed and the token never reaches the browser. Rate limited to 30 sign-ins per IP per hour.
- The demo company is an ordinary tenant, so RLS keeps visitors out of real companies' data.
- In the demo company, uploads are refused (each upload action, plus a backstop in `createUploadUrl`) and invitations are refused in the server actions.
- Limits: visitors share one company and can change or delete its sample data (reset fixes it). A determined visitor could call the Supabase API directly with their session to create an invitation row or change the demo login's own password/email; turning demo mode off blocks the site for them anyway, and `remove_demo.sql` deletes the logins. Run it when a demo period ends.

## Known Phase 1 limits
- CSP allows inline scripts (`'unsafe-inline'`) because Next's bootstrap needs it without per-request nonces.
- Local `email_sent` rate limit is raised to 100/h for testing; set production limits in the Supabase dashboard.
- No MFA yet. Supabase supports TOTP; recommended as required for owners and accountants (see Milestone 4 report).
- No malware scanning of uploads (type/size/magic-byte checks only).
- Invitation links are shown once for the inviter to send; there is no email delivery until an email provider is chosen.
- An "Unsafe to drive" report doesn't alert anyone; the form tells the driver to phone their manager. Push/SMS alerts need a provider (later phase).
- Archived documents stay in storage (hidden, not deleted), so records survive; there is no hard-delete yet.
- Privacy Policy and Terms are drafts requiring legal review.
