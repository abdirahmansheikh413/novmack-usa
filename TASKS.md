# NovMack USA — Phase 1 tasks

Status: **Milestone 3 complete — awaiting review before Milestone 4.**

## Milestone 0 — Planning
- [x] Inspect directory and local toolchain
- [x] CLAUDE.md, TASKS.md
- [x] docs/ARCHITECTURE.md, DATABASE.md, SECURITY.md, REQUIREMENTS.md
- [x] Owner approval of plan

## Milestone 1 — Foundation
- [x] `git init`, Next.js app (App Router, TS strict, Tailwind, ESLint), no `src/` folder, per brief
- [x] shadcn/ui init; NovMack theme tokens (navy / electric blue / white), light + dark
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
- [ ] Migration: invoices, invoice_line_items
- [ ] Invoice Cloud upload (PDF, JPEG, PNG, WebP; max 15 MB), SHA-256 duplicate detection + metadata match
- [ ] Link to vehicle/repair, paid/unpaid, search/filter, download via signed URL, CSV export
- [ ] Expense analytics (monthly, by vehicle, labor vs parts, paid vs outstanding, top vehicles) + CSV
- [ ] Dashboard metrics all from DB; date + vehicle filters
- [ ] Dev seed: 10 vehicles, 6 drivers, 5 repairs, 15 invoices, 8 maintenance records, 3 vendors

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
