# Abdirahman USA — Phase 1 tasks

Status: **Milestone 4 complete — awaiting review before Milestone 5.**

## Milestone 0 — Planning
- [x] Inspect directory and local toolchain
- [x] CLAUDE.md, TASKS.md
- [x] docs/ARCHITECTURE.md, DATABASE.md, SECURITY.md, REQUIREMENTS.md
- [x] Owner approval of plan

## Milestone 1 — Foundation
- [x] `git init`, Next.js app (App Router, TS strict, Tailwind, ESLint), no `src/` folder, per brief
- [x] shadcn/ui init; Abdirahman theme tokens (navy / electric blue / white), light + dark
- [x] Supabase local stack (`supabase init`, Docker) and client helpers (browser, server, admin, proxy)
- [x] Migration 0001: extensions, `app` helper functions, enums, organizations, profiles, memberships, invitations, audit_logs, demo_requests + RLS
- [x] Public site: Home, Features, Fleet Solutions, Driver Solutions, About, Contact, Request a Demo, Login, Register, Privacy, Terms + 404
- [x] Demo request + contact forms persisted to `demo_requests` (rate-limited)
- [x] Auth: register, login, email verification, password reset, logout, protected `(dashboard)` routes via proxy.ts + server guards
- [x] Onboarding: create organization (company, contact, fleet size, address, language) → owner membership
- [x] Profile settings page
- [x] PWA manifest + icons + service worker (app shell only)
- [x] Vitest + Playwright configured; RLS tenant-isolation test harness
- [x] Placeholder pages for M2–M4 sections, clearly labelled
- [x] Milestone report

## Milestone 2 — Fleet operations
- [x] Migration 0002: vehicles, drivers, driver_assignments, mileage_logs, documents, private storage bucket, invitation functions + RLS
- [x] Employee invitations: one-time link (shown once, SHA-256 stored), accept flow, role; matched to verified email on onboarding (works across devices)
- [x] Team page: invite, change role, remove member, revoke invitation; managers may invite drivers
- [x] Owners edit organization details in Settings
- [x] Vehicle add/edit/archive/restore, search, status + category filters; profile tabs (Overview, Documents, Mileage, Drivers; Repairs/Maintenance/Invoices labelled for M3–M4)
- [x] Vehicle photos + registration/insurance uploads (signed upload URL, server re-checks real file type, private bucket, 5-minute view links)
- [x] Driver management, vehicle assignment + history, archive
- [x] Mileage logging (drivers can't roll back; managers correct with a note)
- [x] Driver phone home: assigned vehicle, mileage, shared documents
- [x] Dashboard v1 from real data (counts, status breakdown, unassigned vehicles, recent activity)
- [x] Permission-aware sidebar + mobile nav; /no-access page for blocked routes
- [x] Tests: 42 new database and unit tests, fleet e2e (owner → driver on phone), light/dark accessibility on fleet pages
- [x] Milestone report

## Milestone 3 — Repairs and maintenance
- [x] Migration: vendors, repair_requests, repair_approvals, repair_activity, maintenance_schedules, maintenance_records
- [x] Repair workflow (7 statuses, transition rules enforced in DB + server); approve / send back with note; vehicle status follows in-progress repairs
- [x] Mobile driver portal (`/driver`): my truck, mileage, report issue with photos, repair status, withdraw, maintenance due, documents
- [ ] Driver receipt upload: moved to Milestone 4 (Invoice Cloud), where receipts get their own records
- [x] Repair shops (vendors): add, edit, remove
- [x] Maintenance schedules by mileage/date, overdue + due-soon detection, record service → schedule moves forward
- [x] Activity timelines (per repair, and repairs/maintenance in the dashboard feed)
- [x] Vehicle profile Repairs + Maintenance tabs; dashboard open repairs + maintenance due

## Milestone 4 — Invoices and reporting
- [x] Migration: invoices, invoice_line_items, `save_invoice`, `submit_receipt`, `my_receipts`, `expense_rollup`
- [x] Invoice Cloud upload (PDF, JPEG, PNG, WebP; max 15 MB), SHA-256 duplicate detection + vendor/number block + vendor/date/total warning
- [x] Link to vehicle/repair, paid/unpaid, void with reason, search/filter, download via signed URL, CSV export
- [x] Line items (labor / parts / other) or summary amounts
- [x] Driver receipt upload from a phone (moved from M3): photo, merchant, amount, category; office review queue
- [x] Expense analytics (monthly by category, by vehicle, labor vs parts, paid vs outstanding, top vehicles, table view) + CSV
- [x] Dashboard spending metrics from the DB; date + vehicle filters
- [x] Vehicle Invoices tab; invoices section on repairs
- [x] Dev seed: 10 vehicles, 6 drivers, 5 repairs, 15 invoices (13 + 2 receipts), 8 maintenance records, 3 vendors, 4 demo logins
- [ ] Reading amounts from the file automatically (OCR): Phase 2
- [x] Apply the M4 migration to the hosted project (2026-12-15)

## Phone app (installable web app) — between M4 and M5
- [x] Install help: one-tap Install button where the browser offers it (Android/Chrome/Edge); Share → Add to Home Screen steps on iPhone/iPad Safari; hidden once installed or for 30 days after "Not now"
- [x] Manifest: opens on the driver's truck (`/driver`), home-screen shortcuts for Report a problem and Send a receipt
- [x] Driver pages (home, report, receipt) and their files kept on the phone; open with no signal; refreshed whenever online; deleted on sign-out
- [x] Outbox: reports (with photos) and receipts made with no signal are saved on the phone and sent automatically when back online, in order, without duplicates; "Waiting to send" list with Send now / delete
- [x] No-signal banner for drivers
- [ ] Push notifications (e.g. repair approved): Phase 2, needs a push key pair and a sending service
- [ ] Try on real phones once deployed (needs HTTPS)

## Live demo for clients
- [x] `/try` page: sign in as owner, manager, accountant or driver of the fictional demo company, no password
- [x] On/off with `DEMO_MODE` in Vercel; demo sessions end when it's off
- [x] Uploads and invitations off in the demo; banner on every signed-in demo page
- [x] `supabase/demo/demo_company.sql` and `remove_demo.sql` (load, reset, remove)
- [x] Fix: deleting an organization failed (audit trigger)
- [x] Apply migration `20261217000001_audit_deleted_org` to the live database (2026-12-17)
- [x] Load the demo company on the live database (2026-12-17)
- [ ] Add `SUPABASE_SERVICE_ROLE_KEY` and `DEMO_MODE=on` in Vercel (owner)

## Role home pages
- [x] Owner: approvals (approve from the home page), spending, owed to shops, availability, most expensive vehicles, activity
- [x] Owner with no fleet manager also gets new reports and maintenance due
- [x] Manager: new reports, open repairs with shop, maintenance due, trucks not working or without a driver, approvals
- [x] Accountant: receipts to review, invoices to pay (overdue first), this month vs last by category, Add invoice and CSV export
- [x] Sidebar ordered by role (views only; permissions unchanged)

## Milestone 5 — Quality assurance
- [ ] Auth, permission and cross-tenant tests (DB + HTTP + storage)
- [ ] Upload validation tests
- [ ] Repair workflow e2e (driver phone viewport → manager approve → complete)
- [ ] Accessibility pass (axe in Playwright)
- [ ] Lint, typecheck, build green
- [ ] docs/DEPLOYMENT.md, backup & recovery
- [ ] Acceptance criteria checklist signed off

## Acceptance criteria
- [x] Owner registers and creates organization (M1, e2e tested)
- [x] Manager registers a truck (M2, e2e tested as owner; manager covered by DB tests)
- [x] Driver invited and assigned a vehicle (M2, e2e tested on a phone viewport)
- [ ] Driver submits repair request from a phone
- [ ] Manager approves and completes repair
- [ ] Invoice uploaded and linked to vehicle
- [ ] Expenses accurate on dashboard
- [ ] Maintenance schedule created and completed
- [ ] Data persists after refresh (M1 data verified; re-check for later modules)
- [ ] Unauthorized users cannot access private records (M1–M2 tables proven by DB tests; re-check for M3–M4)
- [ ] Critical tests pass
- [ ] Production build succeeds
