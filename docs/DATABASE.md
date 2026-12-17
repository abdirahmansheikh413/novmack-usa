# Database

Supabase PostgreSQL. All tables in `public` unless noted; helper functions in schema `app`.

## Conventions
- `id uuid primary key default gen_random_uuid()`
- `created_at timestamptz not null default now()`, `updated_at` maintained by trigger `app.touch_updated_at()`
- Every business table: `organization_id uuid not null references organizations(id)`, indexed, RLS on
- Money: `*_cents bigint not null default 0 check (>= 0)`
- Soft archive: `archived_at timestamptz` (vehicles, drivers, vendors, schedules). Invoices and repairs are never deleted; repairs use status `cancelled`.
- Enums as Postgres types so invalid values can't be stored.
- Composite foreign keys `(organization_id, id)` where a child references a parent, so a row can't point at another org's record even by a bug.

## Enums
- `member_role`: owner, manager, driver, accountant
- `vehicle_category`: semi_truck, trailer, box_truck, commercial_van, other
- `vehicle_status`: active, under_repair, maintenance_due, out_of_service, archived
- `driver_status`: invited, active, inactive
- `repair_status`: reported, under_review, awaiting_approval, approved, in_progress, completed, cancelled
- `repair_priority`: low, normal, high, critical
- `invoice_status`: unpaid, paid, void
- `vendor_kind`: repair_shop, parts_supplier, other
- `document_kind`: vehicle_photo, registration, repair_photo, invoice_original, receipt, other
- `maintenance_category`: oil_change, tires, inspection, engine_service, custom

## ERD

```mermaid
erDiagram
  organizations ||--o{ organization_memberships : has
  organizations ||--o{ organization_invitations : sends
  profiles ||--o{ organization_memberships : "belongs via"
  organizations ||--o{ vehicles : owns
  organizations ||--o{ drivers : employs
  profiles |o--o| drivers : "is (once invite accepted)"
  drivers ||--o{ driver_assignments : has
  vehicles ||--o{ driver_assignments : has
  vehicles ||--o{ mileage_logs : records
  vehicles ||--o{ repair_requests : has
  drivers |o--o{ repair_requests : reports
  vendors |o--o{ repair_requests : "assigned shop"
  repair_requests ||--o{ repair_approvals : has
  repair_requests ||--o{ repair_activity : timeline
  vehicles ||--o{ maintenance_schedules : has
  maintenance_schedules |o--o{ maintenance_records : fulfils
  vehicles ||--o{ maintenance_records : has
  vendors |o--o{ invoices : bills
  vehicles |o--o{ invoices : "charged to"
  repair_requests |o--o{ invoices : "for"
  invoices ||--o{ invoice_line_items : contains
  documents |o--o| invoices : "original file"
  organizations ||--o{ documents : stores
  organizations ||--o{ audit_logs : logs

  organizations {
    uuid id PK
    text name
    text contact_name
    text contact_email
    text contact_phone
    int fleet_size
    text address_line1
    text address_line2
    text city
    text state
    text postal_code
    text country
    text preferred_language
    uuid created_by FK
  }
  profiles {
    uuid id PK "= auth.users.id"
    text full_name
    text phone
    text preferred_language
    uuid active_organization_id FK
  }
  organization_memberships {
    uuid id PK
    uuid organization_id FK
    uuid user_id FK
    member_role role
    timestamptz revoked_at
  }
  organization_invitations {
    uuid id PK
    uuid organization_id FK
    citext email
    member_role role
    bytea token_hash
    timestamptz expires_at
    timestamptz accepted_at
    uuid invited_by FK
  }
  vehicles {
    uuid id PK
    uuid organization_id FK
    text unit_number
    text vin
    text make
    text model
    int year
    text engine_type
    text license_plate
    int odometer_miles
    vehicle_category category
    vehicle_status status
    text notes
    timestamptz archived_at
  }
  drivers {
    uuid id PK
    uuid organization_id FK
    uuid user_id FK
    text full_name
    citext email
    text phone
    text license_number
    driver_status status
    timestamptz archived_at
  }
  driver_assignments {
    uuid id PK
    uuid organization_id FK
    uuid driver_id FK
    uuid vehicle_id FK
    timestamptz starts_at
    timestamptz ends_at
    uuid assigned_by FK
  }
  mileage_logs {
    uuid id PK
    uuid organization_id FK
    uuid vehicle_id FK
    int odometer_miles
    uuid recorded_by FK
    timestamptz recorded_at
  }
  vendors {
    uuid id PK
    uuid organization_id FK
    text name
    vendor_kind kind
    text phone
    citext email
    jsonb address
    timestamptz archived_at
  }
  repair_requests {
    uuid id PK
    uuid organization_id FK
    uuid vehicle_id FK
    uuid reported_by_driver_id FK
    uuid reported_by_user FK
    text title
    text description
    repair_priority priority
    repair_status status
    uuid vendor_id FK
    bigint estimated_cost_cents
    bigint actual_cost_cents
    timestamptz completed_at
  }
  repair_approvals {
    uuid id PK
    uuid organization_id FK
    uuid repair_request_id FK
    uuid approver_id FK
    text decision
    bigint approved_amount_cents
    text note
  }
  repair_activity {
    uuid id PK
    uuid organization_id FK
    uuid repair_request_id FK
    uuid actor_id FK
    text event
    repair_status from_status
    repair_status to_status
    jsonb data
  }
  maintenance_schedules {
    uuid id PK
    uuid organization_id FK
    uuid vehicle_id FK
    maintenance_category category
    text custom_label
    int interval_miles
    int interval_days
    int last_done_miles
    date last_done_on
    int next_due_miles
    date next_due_on
    timestamptz archived_at
  }
  maintenance_records {
    uuid id PK
    uuid organization_id FK
    uuid vehicle_id FK
    uuid schedule_id FK
    maintenance_category category
    date performed_on
    int odometer_miles
    uuid vendor_id FK
    bigint cost_cents
    text notes
  }
  invoices {
    uuid id PK
    uuid organization_id FK
    uuid vendor_id FK
    uuid vehicle_id FK
    uuid repair_request_id FK
    uuid document_id FK
    text invoice_number
    date invoice_date
    bigint labor_cents
    bigint parts_cents
    bigint tax_cents
    bigint total_cents
    invoice_status status
    date paid_on
    text file_sha256
  }
  invoice_line_items {
    uuid id PK
    uuid organization_id FK
    uuid invoice_id FK
    text description
    text kind
    numeric quantity
    bigint unit_price_cents
    bigint amount_cents
  }
  documents {
    uuid id PK
    uuid organization_id FK
    document_kind kind
    text bucket
    text path
    text mime_type
    bigint size_bytes
    text sha256
    uuid vehicle_id FK
    uuid repair_request_id FK
    uuid uploaded_by FK
    boolean driver_visible
  }
  audit_logs {
    bigint id PK
    uuid organization_id FK
    uuid actor_id
    text action
    text entity
    uuid entity_id
    jsonb changes
    inet ip
    timestamptz at
  }
  demo_requests {
    uuid id PK
    text name
    citext email
    text company
    text phone
    text fleet_size
    text message
    text source
    timestamptz created_at
  }
```

## Key constraints and indexes
- `vehicles`: unique `(organization_id, lower(unit_number))` and `(organization_id, vin)` among non-archived vehicles; `vin ~ '^[A-HJ-NPR-Z0-9]{17}$'`; `year between 1960 and current year + 2`; `status = 'archived'` ⇔ `archived_at is not null` (kept in step by a trigger). Search uses `ilike` (a trigram index can be added if fleets grow into the thousands).
- `driver_assignments`: partial unique index so a vehicle has at most one open assignment (`ends_at is null`). A driver may hold several (a tractor and its trailer). Archiving a vehicle or driver ends its open assignments. Changes go through `public.assign_vehicle()`.
- `mileage_logs`: trigger rejects a reading lower than the vehicle's current odometer unless entered by an owner/manager with a note; updates `vehicles.odometer_miles`. `recorded_by` must be the caller.
- `documents`: `path` must start with the organization id; MIME limited to PDF/JPEG/PNG/WebP; ≤ 15 MB; SHA-256 stored. Bucket `documents` is private with no `storage.objects` policies for browser roles.
- `repair_requests`: trigger `app.enforce_repair_transition()` allows only the transitions in REQUIREMENTS R-REP-1 and writes `repair_activity`. `approved` requires a `repair_approvals` row by an owner/manager.
- `invoices`: `total_cents` is generated (labor + parts + other + tax) and must be > 0; unique file SHA-256 and unique (lower vendor name, invoice number), both ignoring void invoices; index on (organization_id, lower vendor name, invoice_date, total_cents) for the soft duplicate warning.
- `organization_invitations`: store only `sha256(token)`; partial unique on `(organization_id, email)` where not accepted.
- Indexes on every FK and on `(organization_id, status)`, `(organization_id, invoice_date)`, `(organization_id, next_due_on)`.

## Helper functions (schema `app`, `security definer`, `search_path` pinned)
- `app.current_org()` → caller's active organization id
- `app.is_member(org uuid)` → bool
- `app.has_role(org uuid, roles member_role[])` → bool
- `app.my_vehicle_ids()` / `app.my_driver_ids()` → vehicles and driver records belonging to the caller (M2)
- `app.shares_org_with(user)` → bool (colleague profile visibility)
- `public.rate_limit_hit(key, max, window_seconds)` → bool — service role only
- `public.create_organization(...)` → uuid — verified user with no org; creates org + owner membership atomically
- `public.assign_vehicle(vehicle, driver|null)` → void — runs as the caller (RLS applies); ends the open assignment and starts a new one (M2)
- `public.invitation_preview(token)` → org name, role, email, status — callable before sign-in (M2)
- `public.accept_invitation(token)` / `public.accept_my_invitation(id)` / `public.my_invitations()` — invitation must match the caller's verified email; links a matching driver record (M2)
- `app.my_repair_ids()` → repairs the caller reported while still a member (M3)
- `app.repair_transition_allowed(from, to)` → the workflow graph; used by the `repair_requests` update trigger (M3)
- `public.report_repair(vehicle, title, description, priority)` → uuid — the only way to create a repair: drivers for assigned vehicles, owners/managers for any (M3)
- `public.my_repair_requests()` → the caller's own reports with a status timeline and **no cost fields** (M3)
- `public.cancel_my_repair(id)` → a reporter withdraws a report that is still `reported` (M3)

### Repair and maintenance triggers (M3)
- `repair_before_insert`: per-organization number from 1001 (advisory lock), status forced to `reported`.
- `repair_before_update`: identity columns are immutable; closed repairs are read-only except `actual_cost_cents` on completed ones; transitions must follow the graph; `approved` requires an approval row since the last status change; stamps `status_changed_at`, `completed_at`, `cancelled_at`.
- `repair_after_write`: writes `repair_activity` rows (status, vendor, estimate, final cost); sets the vehicle to `under_repair` while a repair is `in_progress`, back to `active` when none is.
- `approval_apply`: an approval needs status `awaiting_approval`; approve → `approved`, reject (note required) → `under_review`.
- `repair_photo_activity`: a photo document on a repair adds a timeline entry.
- `maintenance_record_apply`: a service record moves its schedule's last-done mileage/date forward and logs higher mileage.

### Invoice triggers and functions (M4)
- `invoice_before_write`: void invoices are locked; kind, creator, submitter and an attached file are immutable; copies the vendor name and the file's SHA-256; a linked repair or maintenance record sets (or must match) the vehicle; the file must be an invoice or receipt document; stamps `paid_on`, `voided_at`, `reviewed_by`/`reviewed_at`.
- `save_invoice(p_id, p_data, p_items)` (`security invoker`): insert or update plus line items in one transaction.
- `submit_receipt(...)` (`security definer`): driver receipts, see SECURITY.md. `my_receipts()` returns the caller's own.
- Unique indexes: `invoices_file_unique` (file SHA-256) and `invoices_number_unique` (lower vendor name + invoice number), both ignoring void invoices.

## Reporting
`public.expense_rollup(org, from, to, vehicle)` (`security invoker`, so RLS applies) returns invoice totals grouped by month, vehicle, category, kind and status, leaving void invoices out. `lib/expenses.ts` turns it into every figure on the dashboard, the Expenses page and the CSV.

## Migrations plan
| File | Milestone | Contents |
|---|---|---|
| 20261213000001_foundation.sql | M1 ✅ | extensions (pgcrypto, citext, pg_trgm, btree_gist), enums, `app` helpers, organizations, profiles (+ trigger on auth.users), memberships, invitations, audit_logs, demo_requests, rate_limit, RLS |
| 20261214000001_fleet.sql | M2 ✅ | vehicles, drivers, driver_assignments, mileage_logs, documents, private storage bucket, invitation functions, profile email copy, manager driver-invite policies |
| 20261215000001_repairs_maintenance.sql | M3 ✅ | vendors, repair_requests, repair_approvals, repair_activity, maintenance_schedules (generated next-due columns), maintenance_records, `documents.repair_request_id`, workflow triggers, driver RPCs |
| 20261215000002_invoices_expenses.sql | M4 ✅ | invoices, invoice_line_items, expense enums, invoice/receipt document policies, `save_invoice`, `submit_receipt`, `my_receipts`, `expense_rollup` |
| demo/demo_company.sql | ✅ | fictional demo org with fixed ids and random-password logins; safe on the live database; runs first on `supabase db reset` |
| demo/remove_demo.sql | ✅ | deletes the demo org, everything in it and its logins; keeps real companies |
| seed.sql | ✅ | local only: sets the published demo password; skips any database with a real company |
| 20261217000001_audit_deleted_org | ✅ | audit trigger skips orgs being deleted, so deleting an organization works |
