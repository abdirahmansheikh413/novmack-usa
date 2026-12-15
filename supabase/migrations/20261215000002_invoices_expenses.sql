-- NovMack USA · Migration 0004 · Invoice Cloud and expenses
-- Invoices and driver receipts (one table, `kind` tells them apart), optional line items, duplicate
-- protection, and one roll-up function every expense figure in the app is computed from.
--
-- Spending is counted from invoices only. Repair "actual cost" and maintenance-record "cost" stay as
-- quick notes on those records; adding them too would count the same bill twice.

-- ───────────────────────── Types ─────────────────────────
create type public.invoice_kind as enum ('invoice', 'receipt');
create type public.invoice_status as enum ('unpaid', 'paid', 'void');
create type public.expense_category as enum ('repair', 'maintenance', 'tires', 'parts', 'fuel', 'other');

-- Composite keys so invoices can reference these rows only inside the same organization.
alter table public.documents add constraint documents_org_id_key unique (organization_id, id);
alter table public.maintenance_records add constraint maintenance_records_org_id_key unique (organization_id, id);

-- ───────────────────────── Invoices ─────────────────────────
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind public.invoice_kind not null default 'invoice',
  category public.expense_category not null,
  vendor_id uuid,
  -- Copied from the vendor when one is chosen; typed in for one-off merchants (fuel stops, tolls).
  vendor_name text not null check (char_length(btrim(vendor_name)) between 2 and 120),
  invoice_number text check (invoice_number is null or char_length(btrim(invoice_number)) between 1 and 60),
  invoice_date date not null check (invoice_date between date '2000-01-01' and current_date + 1),
  due_on date,
  vehicle_id uuid,
  repair_request_id uuid,
  maintenance_record_id uuid,
  labor_cents bigint not null default 0 check (labor_cents between 0 and 100000000),
  parts_cents bigint not null default 0 check (parts_cents between 0 and 100000000),
  other_cents bigint not null default 0 check (other_cents between 0 and 100000000),
  tax_cents bigint not null default 0 check (tax_cents between 0 and 100000000),
  total_cents bigint generated always as (labor_cents + parts_cents + other_cents + tax_cents) stored,
  status public.invoice_status not null default 'unpaid',
  paid_on date,
  voided_at timestamptz,
  void_reason text check (void_reason is null or char_length(btrim(void_reason)) between 3 and 500),
  document_id uuid unique,
  file_sha256 text check (file_sha256 is null or file_sha256 ~ '^[0-9a-f]{64}$'),
  needs_review boolean not null default false,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  notes text check (notes is null or char_length(notes) <= 2000),
  submitted_by uuid references public.profiles (id) on delete set null,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, vendor_id) references public.vendors (organization_id, id) on delete set null (vendor_id),
  foreign key (organization_id, vehicle_id) references public.vehicles (organization_id, id) on delete set null (vehicle_id),
  foreign key (organization_id, repair_request_id) references public.repair_requests (organization_id, id) on delete set null (repair_request_id),
  foreign key (organization_id, maintenance_record_id) references public.maintenance_records (organization_id, id) on delete set null (maintenance_record_id),
  foreign key (organization_id, document_id) references public.documents (organization_id, id),
  check (labor_cents + parts_cents + other_cents + tax_cents > 0),
  check (due_on is null or due_on >= invoice_date),
  check ((status = 'paid') = (paid_on is not null)),
  check ((status = 'void') = (voided_at is not null and void_reason is not null))
);
create index invoices_org_date_idx on public.invoices (organization_id, invoice_date desc);
create index invoices_vehicle_idx on public.invoices (vehicle_id, invoice_date desc);
create index invoices_repair_idx on public.invoices (repair_request_id);
create index invoices_review_idx on public.invoices (organization_id) where needs_review;

-- Duplicate protection. Void invoices don't count, so a mistake can be voided and re-entered.
-- 1) The same file can't be filed twice.
create unique index invoices_file_unique on public.invoices (organization_id, file_sha256)
  where file_sha256 is not null and status <> 'void';
-- 2) The same vendor can't have the same invoice number twice.
create unique index invoices_number_unique on public.invoices (organization_id, lower(btrim(vendor_name)), lower(btrim(invoice_number)))
  where invoice_number is not null and status <> 'void';
-- 3) Same vendor + date + total is only a warning (checked by the app), because it can be legitimate.
create index invoices_match_idx on public.invoices (organization_id, lower(btrim(vendor_name)), invoice_date, total_cents)
  where status <> 'void';

create table public.invoice_line_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id uuid not null,
  position smallint not null check (position between 1 and 100),
  kind text not null check (kind in ('labor', 'parts', 'other')),
  description text not null check (char_length(btrim(description)) between 1 and 200),
  quantity numeric(10, 2) not null check (quantity > 0 and quantity <= 100000),
  unit_price_cents bigint not null check (unit_price_cents between 0 and 100000000),
  amount_cents bigint generated always as (round(quantity * unit_price_cents)::bigint) stored,
  foreign key (organization_id, invoice_id) references public.invoices (organization_id, id) on delete cascade,
  unique (invoice_id, position)
);
create index line_items_invoice_idx on public.invoice_line_items (invoice_id, position);

-- ───────────────────────── Invoice rules ─────────────────────────
create or replace function app.invoice_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  linked_vehicle uuid;
  doc record;
begin
  if tg_op = 'UPDATE' then
    if old.status = 'void' then
      raise exception 'A void invoice can''t be changed' using errcode = 'P0001';
    end if;
    if new.kind <> old.kind or new.created_by <> old.created_by or new.submitted_by is distinct from old.submitted_by then
      raise exception 'Those fields can''t be changed' using errcode = 'P0001';
    end if;
    if new.document_id is distinct from old.document_id and old.document_id is not null then
      raise exception 'The original file can''t be replaced' using errcode = 'P0001';
    end if;
    new.updated_at := now();
  end if;

  if new.vendor_id is not null and (tg_op = 'INSERT' or new.vendor_id is distinct from old.vendor_id) then
    select name into new.vendor_name from public.vendors where id = new.vendor_id;
  end if;
  new.vendor_name := btrim(new.vendor_name);
  new.invoice_number := nullif(btrim(new.invoice_number), '');

  -- A linked repair or maintenance record decides the vehicle.
  if new.repair_request_id is not null then
    select vehicle_id into linked_vehicle from public.repair_requests where id = new.repair_request_id;
    if new.vehicle_id is null then new.vehicle_id := linked_vehicle;
    elsif new.vehicle_id <> linked_vehicle then
      raise exception 'That repair is for a different vehicle' using errcode = 'P0001';
    end if;
  end if;
  if new.maintenance_record_id is not null then
    select vehicle_id into linked_vehicle from public.maintenance_records where id = new.maintenance_record_id;
    if new.vehicle_id is null then new.vehicle_id := linked_vehicle;
    elsif new.vehicle_id <> linked_vehicle then
      raise exception 'That maintenance record is for a different vehicle' using errcode = 'P0001';
    end if;
  end if;

  -- The original file: must be an invoice or receipt file, used by one invoice only; its hash is copied.
  if new.document_id is not null then
    select kind, sha256, archived_at into doc from public.documents where id = new.document_id;
    if doc.kind not in ('invoice_original', 'receipt') or doc.archived_at is not null then
      raise exception 'That file can''t be attached to an invoice' using errcode = 'P0001';
    end if;
    new.file_sha256 := doc.sha256;
  else
    new.file_sha256 := null;
  end if;

  -- Paid / unpaid / void bookkeeping.
  if new.status = 'paid' and new.paid_on is null then new.paid_on := current_date; end if;
  if new.status <> 'paid' then new.paid_on := null; end if;
  if new.status = 'void' then
    new.voided_at := coalesce(new.voided_at, now());
  else
    new.voided_at := null;
    new.void_reason := null;
  end if;

  -- Review of driver receipts.
  if tg_op = 'UPDATE' and old.needs_review and not new.needs_review then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  elsif tg_op = 'UPDATE' and new.needs_review and not old.needs_review then
    raise exception 'A reviewed receipt can''t be sent back to review' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger invoices_before_write before insert or update on public.invoices
  for each row execute function app.invoice_before_write();
create trigger invoices_audit after insert or update or delete on public.invoices for each row execute function app.audit();
create trigger line_items_audit after insert or update or delete on public.invoice_line_items for each row execute function app.audit();

-- ───────────────────────── Saving an invoice with line items ─────────────────────────
-- One call, one transaction. Runs as the caller, so row-level security applies to every statement.
-- When line items are given, the labor / parts / other amounts are their sums (tax stays as entered).
create or replace function public.save_invoice(p_id uuid, p_data jsonb, p_items jsonb default '[]'::jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  inv_id uuid := p_id;
  org uuid := (p_data ->> 'organization_id')::uuid;
  itemized boolean := jsonb_array_length(coalesce(p_items, '[]'::jsonb)) > 0;
  v_labor bigint := coalesce((p_data ->> 'labor_cents')::bigint, 0);
  v_parts bigint := coalesce((p_data ->> 'parts_cents')::bigint, 0);
  v_other bigint := coalesce((p_data ->> 'other_cents')::bigint, 0);
begin
  if itemized then
    select coalesce(sum(round((i ->> 'quantity')::numeric * (i ->> 'unit_price_cents')::bigint)) filter (where i ->> 'kind' = 'labor'), 0)::bigint,
           coalesce(sum(round((i ->> 'quantity')::numeric * (i ->> 'unit_price_cents')::bigint)) filter (where i ->> 'kind' = 'parts'), 0)::bigint,
           coalesce(sum(round((i ->> 'quantity')::numeric * (i ->> 'unit_price_cents')::bigint)) filter (where i ->> 'kind' = 'other'), 0)::bigint
      into v_labor, v_parts, v_other
      from jsonb_array_elements(p_items) i;
  end if;

  if inv_id is null then
    insert into public.invoices (organization_id, kind, category, vendor_id, vendor_name, invoice_number, invoice_date, due_on,
                                 vehicle_id, repair_request_id, maintenance_record_id, labor_cents, parts_cents, other_cents,
                                 tax_cents, status, paid_on, document_id, notes, created_by)
    values (org, 'invoice', (p_data ->> 'category')::public.expense_category, (p_data ->> 'vendor_id')::uuid,
            coalesce(p_data ->> 'vendor_name', ''), p_data ->> 'invoice_number', (p_data ->> 'invoice_date')::date,
            (p_data ->> 'due_on')::date, (p_data ->> 'vehicle_id')::uuid, (p_data ->> 'repair_request_id')::uuid,
            (p_data ->> 'maintenance_record_id')::uuid,
            v_labor,
            v_parts,
            v_other,
            coalesce((p_data ->> 'tax_cents')::bigint, 0), coalesce((p_data ->> 'status')::public.invoice_status, 'unpaid'),
            (p_data ->> 'paid_on')::date, (p_data ->> 'document_id')::uuid, p_data ->> 'notes', auth.uid())
    returning id into inv_id;
  else
    update public.invoices set
      category = (p_data ->> 'category')::public.expense_category,
      vendor_id = (p_data ->> 'vendor_id')::uuid,
      vendor_name = coalesce(p_data ->> 'vendor_name', vendor_name),
      invoice_number = p_data ->> 'invoice_number',
      invoice_date = (p_data ->> 'invoice_date')::date,
      due_on = (p_data ->> 'due_on')::date,
      vehicle_id = (p_data ->> 'vehicle_id')::uuid,
      repair_request_id = (p_data ->> 'repair_request_id')::uuid,
      maintenance_record_id = (p_data ->> 'maintenance_record_id')::uuid,
      labor_cents = v_labor,
      parts_cents = v_parts,
      other_cents = v_other,
      tax_cents = coalesce((p_data ->> 'tax_cents')::bigint, 0),
      document_id = coalesce(document_id, (p_data ->> 'document_id')::uuid),
      notes = p_data ->> 'notes'
    where id = inv_id and organization_id = org;
    if not found then raise exception 'Invoice not found' using errcode = '42501'; end if;
    delete from public.invoice_line_items where invoice_id = inv_id;
  end if;

  if itemized then
    insert into public.invoice_line_items (organization_id, invoice_id, position, kind, description, quantity, unit_price_cents)
    select org, inv_id, ord::smallint, i ->> 'kind', btrim(i ->> 'description'), (i ->> 'quantity')::numeric, (i ->> 'unit_price_cents')::bigint
      from jsonb_array_elements(p_items) with ordinality as t(i, ord);
  end if;
  return inv_id;
end $$;
revoke all on function public.save_invoice(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_invoice(uuid, jsonb, jsonb) to authenticated;

-- ───────────────────────── Driver receipts ─────────────────────────
-- Drivers never touch the invoices table directly: they upload the photo (documents policy below),
-- then file it here for a vehicle they're assigned to. The office reviews it afterwards.
create or replace function public.submit_receipt(p_document uuid, p_vehicle uuid, p_merchant text, p_date date,
                                                 p_amount_cents bigint, p_category public.expense_category, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  org uuid;
  rid uuid;
begin
  if uid is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  select organization_id into org from public.vehicles where id = p_vehicle and archived_at is null;
  if org is null or not app.is_member(org) or p_vehicle not in (select app.my_vehicle_ids()) then
    raise exception 'Vehicle not found' using errcode = '42501';
  end if;
  if not exists (select 1 from public.documents d
                  where d.id = p_document and d.organization_id = org and d.uploaded_by = uid
                    and d.kind = 'receipt' and d.archived_at is null)
     or exists (select 1 from public.invoices i where i.document_id = p_document) then
    raise exception 'Receipt photo not found' using errcode = '42501';
  end if;
  if p_amount_cents is null or p_amount_cents < 1 or p_amount_cents > 10000000 then
    raise exception 'Enter the amount on the receipt' using errcode = '22023';
  end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 365 then
    raise exception 'Enter the date on the receipt' using errcode = '22023';
  end if;
  insert into public.invoices (organization_id, kind, category, vendor_name, invoice_date, vehicle_id, parts_cents, other_cents,
                               status, paid_on, document_id, notes, needs_review, submitted_by, created_by)
  values (org, 'receipt', p_category, btrim(p_merchant), p_date, p_vehicle,
          case when p_category = 'parts' then p_amount_cents else 0 end,
          case when p_category = 'parts' then 0 else p_amount_cents end,
          'paid', p_date, p_document, nullif(btrim(p_note), ''), true, uid, uid)
  returning id into rid;
  return rid;
end $$;
revoke all on function public.submit_receipt(uuid, uuid, text, date, bigint, public.expense_category, text) from public, anon;
grant execute on function public.submit_receipt(uuid, uuid, text, date, bigint, public.expense_category, text) to authenticated;

-- What a driver sees about receipts they sent.
create or replace function public.my_receipts()
returns table (id uuid, vehicle_id uuid, unit_number text, vendor_name text, invoice_date date, total_cents bigint,
               category public.expense_category, status public.invoice_status, needs_review boolean, document_id uuid, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.vehicle_id, v.unit_number, i.vendor_name, i.invoice_date, i.total_cents, i.category, i.status, i.needs_review, i.document_id, i.created_at
  from public.invoices i
  left join public.vehicles v on v.id = i.vehicle_id
  join public.organization_memberships m on m.organization_id = i.organization_id and m.user_id = i.submitted_by and m.revoked_at is null
  where i.submitted_by = auth.uid() and i.kind = 'receipt'
  order by i.created_at desc
  limit 50;
$$;
revoke all on function public.my_receipts() from public, anon;
grant execute on function public.my_receipts() to authenticated;

-- ───────────────────────── Expense roll-up ─────────────────────────
-- Every spending figure (dashboard, Expenses page, CSV) is summed from these rows.
-- Runs as the caller: row-level security means only owners, managers and accountants get rows.
create or replace function public.expense_rollup(p_org uuid, p_from date, p_to date, p_vehicle uuid default null)
returns table (month date, vehicle_id uuid, category public.expense_category, kind public.invoice_kind, status public.invoice_status,
               invoices bigint, labor_cents bigint, parts_cents bigint, other_cents bigint, tax_cents bigint, total_cents bigint)
language sql stable security invoker set search_path = '' as $$
  select date_trunc('month', i.invoice_date)::date, i.vehicle_id, i.category, i.kind, i.status,
         count(*), sum(i.labor_cents)::bigint, sum(i.parts_cents)::bigint, sum(i.other_cents)::bigint, sum(i.tax_cents)::bigint, sum(i.total_cents)::bigint
  from public.invoices i
  where i.organization_id = p_org and i.status <> 'void'
    and i.invoice_date between p_from and p_to
    and (p_vehicle is null or i.vehicle_id = p_vehicle)
  group by 1, 2, 3, 4, 5
  order by 1, 2, 3;
$$;
revoke all on function public.expense_rollup(uuid, date, date, uuid) from public, anon;
grant execute on function public.expense_rollup(uuid, date, date, uuid) to authenticated;

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.invoices enable row level security;
alter table public.invoice_line_items enable row level security;

-- invoices: owners, managers and accountants read and write. No delete: invoices are voided instead.
-- Drivers file receipts through submit_receipt() and read them through my_receipts().
create policy invoices_select on public.invoices for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}'));
create policy invoices_insert on public.invoices for insert to authenticated
  with check (created_by = auth.uid() and kind = 'invoice' and not needs_review and submitted_by is null
              and app.has_role(organization_id, '{owner,manager,accountant}'));
create policy invoices_update on public.invoices for update to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}'))
  with check (app.has_role(organization_id, '{owner,manager,accountant}'));

create policy line_items_select on public.invoice_line_items for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}'));
create policy line_items_insert on public.invoice_line_items for insert to authenticated
  with check (app.has_role(organization_id, '{owner,manager,accountant}'));
create policy line_items_delete on public.invoice_line_items for delete to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}')
         and exists (select 1 from public.invoices i where i.id = invoice_id and i.status <> 'void'));

-- documents: accountants may upload invoice and receipt files (owners/managers already may upload anything).
create policy documents_insert_invoice_file on public.documents for insert to authenticated
  with check (uploaded_by = auth.uid() and kind in ('invoice_original', 'receipt') and repair_request_id is null
              and app.has_role(organization_id, '{accountant}'));
-- documents: drivers may upload receipt photos for vehicles assigned to them.
create policy documents_insert_receipt on public.documents for insert to authenticated
  with check (uploaded_by = auth.uid() and kind = 'receipt' and repair_request_id is null and not driver_visible
              and vehicle_id in (select app.my_vehicle_ids()) and app.is_member(organization_id));

-- Managers' activity feed also covers invoices.
drop policy audit_select on public.audit_logs;
create policy audit_select on public.audit_logs for select to authenticated
  using (organization_id is not null and (
    app.has_role(organization_id, '{owner}')
    or (app.has_role(organization_id, '{manager}')
        and entity in ('vehicles', 'drivers', 'driver_assignments', 'mileage_logs', 'documents', 'vendors',
                       'repair_requests', 'repair_approvals', 'maintenance_schedules', 'maintenance_records',
                       'invoices', 'invoice_line_items'))));
