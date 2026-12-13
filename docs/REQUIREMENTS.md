# Phase 1 requirements

Source: owner's "NovMack USA — Phase 1: Functional MVP" brief (2026-12-13). This file restates it as testable requirements. IDs are referenced from tests.

## Public website (M1)
- R-WEB-1 Pages: Home, Features, Fleet Solutions, Driver Solutions, About, Contact, Request a Demo, Login, Register, Privacy Policy, Terms of Service.
- R-WEB-2 Home headline "Your Fleet. Your Repairs. Your Business. One Platform." with the brief's supporting text, interactive dashboard preview, benefits, feature demos, how it works, mobile preview, demo form, footer.
- R-WEB-3 Demo and contact forms persist to `demo_requests`, validated and rate-limited.
- R-WEB-4 No fabricated testimonials, partners or statistics. Previews use labelled sample data.
- R-WEB-5 Privacy and Terms pages are drafts marked "requires legal review".

## Auth & onboarding (M1, invitations M2)
- R-AUTH-1 Email + password registration with email verification before dashboard access.
- R-AUTH-2 Login, logout, password recovery.
- R-AUTH-3 All `(dashboard)` and `driver` routes require a verified session and an organization.
- R-AUTH-4 Onboarding collects company name, contact name/phone/email, fleet size, business address, preferred language; creator becomes Owner.
- R-AUTH-5 Owners invite employees by email with a role; single-use token, 7-day expiry.
- R-AUTH-6 Profile settings: name, phone, language, password change.

## Roles (all milestones)
- R-ROLE-1 Owner, Manager, Driver, Accountant per ARCHITECTURE.md matrix.
- R-ROLE-2 Enforced in RLS and server code; navigation adapts to role.

## Dashboard (M2 + M4)
- R-DASH-1 Total, active, under-repair vehicles; fleet availability %; upcoming maintenance; monthly repair expenses; outstanding invoices; recent activity; maintenance expense trend chart.
- R-DASH-2 Date range and vehicle filters.
- R-DASH-3 Every figure computed from DB rows (SQL views/functions), no hardcoded numbers.

## Vehicles (M2)
- R-VEH-1 Add, edit, archive, search, filter.
- R-VEH-2 Fields: unit number, VIN (17 chars, no I/O/Q, unique per org), make, model, year, engine type, plate, mileage, assigned driver, category, status, photos, registration documents, notes.
- R-VEH-3 Categories: semi-truck, trailer, box truck, commercial van, other. Statuses: active, under repair, maintenance due, out of service, archived.
- R-VEH-4 Profile tabs: overview, documents, repair history, maintenance history, expenses.

## Drivers (M2)
- R-DRV-1 Driver records (linked to a user once invite accepted), contact info, status.
- R-DRV-2 Assign/unassign vehicles with history.
- R-DRV-3 Drivers see only assigned vehicles and their own records.

## Driver portal (M3)
- R-PORT-1 Mobile-first, bottom nav: Home, Vehicles, Report Issue, Documents, Profile.
- R-PORT-2 View assigned truck, update mileage, report problem with photos, view repair status, upload receipts, view authorized documents.

## Repairs (M3)
- R-REP-1 Workflow: reported → under review → awaiting approval → approved → in progress → completed; cancelled from any non-completed state.
- R-REP-2 Record: vehicle, reporting driver, description, priority, shop (vendor), estimated and actual cost, photos, documents, approval history, activity timeline.
- R-REP-3 Invalid transitions rejected by the database.
- R-REP-4 Completed repairs appear in vehicle history. No mechanic marketplace.

## Invoice Cloud (M4)
- R-INV-1 Upload PDFs and receipt photos to private storage; originals preserved.
- R-INV-2 Link to vehicle and/or repair; vendor, number, date, labor, parts, tax, total; paid/unpaid.
- R-INV-3 Search, filter, download original (signed URL), CSV export.
- R-INV-4 Duplicate detection by file hash and by (vendor, invoice number) / (vendor, date, total).
- R-INV-5 AI extraction not built; shows "coming in Phase 2".

## Maintenance (M3)
- R-MNT-1 Schedules by mileage interval and/or date interval; categories: oil change, tires, inspection, engine service, custom.
- R-MNT-2 Record completed maintenance; schedule's next due recalculates.
- R-MNT-3 Overdue and upcoming lists, shown on dashboard.

## Expenses (M4)
- R-EXP-1 Monthly maintenance, repair by vehicle, labor, parts, outstanding, paid, top vehicles, trends; date filters; CSV export.
- R-EXP-2 Money stored as integer cents.

## Security (all) — see SECURITY.md
## Demo data (M4)
- R-DEMO-1 Dev-only seed: 10 vehicles, 6 drivers, 5 repairs, 15 invoices, 8 maintenance records, 3 vendors, in an org named "Demo Fleet (fictional)". Never run against production.

## Out of scope for Phase 1
Native apps, AI chatbot, AI invoice extraction, translations, mechanic marketplace, GPS, OEM integrations, payments, subscription billing, advanced warranty claims.

## Open questions for the owner
1. Sender for verification/invite emails: Supabase's built-in mailer (rate-limited, fine for testing) or your own SMTP (e.g. a domain address)? Needed before real users.
2. Should accountants be able to mark invoices paid? (Assumed yes.)
3. Does an Owner also act as Manager everywhere? (Assumed yes.)
4. Language options at onboarding: English and Spanish? (Stored only; no translation in Phase 1.)
