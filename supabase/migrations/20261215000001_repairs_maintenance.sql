-- NovMack USA · Migration 0003 · Repairs and maintenance
-- Repair shops, repair requests with a database-enforced workflow, approvals, activity timeline,
-- repair photos, maintenance schedules and records.

-- ───────────────────────── Types ─────────────────────────
create type public.repair_status as enum ('reported', 'under_review', 'awaiting_approval', 'approved', 'in_progress', 'completed', 'cancelled');
create type public.repair_priority as enum ('low', 'normal', 'high', 'critical');
create type public.maintenance_category as enum ('oil_change', 'tires', 'inspection', 'engine_service', 'custom');

-- ───────────────────────── Repair shops ─────────────────────────
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  phone text check (phone is null or phone ~ '^[0-9+()\-. ]{7,25}$'),
  email extensions.citext check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address text check (address is null or char_length(address) <= 300),
  notes text check (notes is null or char_length(notes) <= 2000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);
create unique index vendors_name_idx on public.vendors (organization_id, lower(name)) where archived_at is null;

-- ───────────────────────── Repairs ─────────────────────────
create table public.repair_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  number integer not null,
  vehicle_id uuid not null,
  reported_by_user uuid not null references public.profiles (id),
  reported_by_driver uuid,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null check (char_length(btrim(description)) between 3 and 4000),
  priority public.repair_priority not null default 'normal',
  status public.repair_status not null default 'reported',
  status_changed_at timestamptz not null default now(),
  vendor_id uuid,
  estimated_cost_cents bigint check (estimated_cost_cents is null or estimated_cost_cents between 0 and 100000000),
  actual_cost_cents bigint check (actual_cost_cents is null or actual_cost_cents between 0 and 100000000),
  completed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, number),
  foreign key (organization_id, vehicle_id) references public.vehicles (organization_id, id) on delete cascade,
  foreign key (organization_id, reported_by_driver) references public.drivers (organization_id, id) on delete set null (reported_by_driver),
  foreign key (organization_id, vendor_id) references public.vendors (organization_id, id) on delete set null (vendor_id),
  check ((status = 'completed') = (completed_at is not null)),
  check ((status = 'cancelled') = (cancelled_at is not null))
);
create index repairs_org_status_idx on public.repair_requests (organization_id, status, created_at desc);
create index repairs_vehicle_idx on public.repair_requests (vehicle_id, created_at desc);
create index repairs_reporter_idx on public.repair_requests (reported_by_user);

create table public.repair_approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  repair_request_id uuid not null,
  approver_id uuid not null references public.profiles (id),
  decision text not null check (decision in ('approved', 'rejected')),
  approved_amount_cents bigint check (approved_amount_cents is null or approved_amount_cents between 0 and 100000000),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  foreign key (organization_id, repair_request_id) references public.repair_requests (organization_id, id) on delete cascade,
  check (decision = 'approved' or coalesce(btrim(note), '') <> '')
);
create index approvals_repair_idx on public.repair_approvals (repair_request_id, created_at);

create table public.repair_activity (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  repair_request_id uuid not null,
  actor_id uuid references public.profiles (id) on delete set null,
  event text not null check (event in ('reported', 'status', 'approval', 'vendor', 'estimate', 'actual_cost', 'comment', 'photo')),
  from_status public.repair_status,
  to_status public.repair_status,
  data jsonb not null default '{}',
  at timestamptz not null default now(),
  foreign key (organization_id, repair_request_id) references public.repair_requests (organization_id, id) on delete cascade,
  check (event <> 'comment' or char_length(btrim(data ->> 'text')) between 1 and 2000)
);
create index repair_activity_idx on public.repair_activity (repair_request_id, at);

-- Repair photos live in the existing documents table.
alter table public.documents add column repair_request_id uuid;
alter table public.documents add constraint documents_repair_fk
  foreign key (organization_id, repair_request_id) references public.repair_requests (organization_id, id) on delete cascade;
create index documents_repair_idx on public.documents (repair_request_id) where archived_at is null;

-- ───────────────────────── Maintenance ─────────────────────────
create table public.maintenance_schedules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  vehicle_id uuid not null,
  category public.maintenance_category not null,
  custom_label text check (custom_label is null or char_length(btrim(custom_label)) between 2 and 80),
  interval_miles integer check (interval_miles is null or interval_miles between 100 and 1000000),
  interval_days integer check (interval_days is null or interval_days between 1 and 3650),
  last_done_miles integer check (last_done_miles is null or last_done_miles between 0 and 5000000),
  last_done_on date,
  next_due_miles integer generated always as (last_done_miles + interval_miles) stored,
  next_due_on date generated always as (last_done_on + interval_days) stored,
  notes text check (notes is null or char_length(notes) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, vehicle_id) references public.vehicles (organization_id, id) on delete cascade,
  check (interval_miles is not null or interval_days is not null),
  check (interval_miles is null or last_done_miles is not null),
  check (interval_days is null or last_done_on is not null),
  check ((category = 'custom') = (custom_label is not null))
);
create index schedules_vehicle_idx on public.maintenance_schedules (vehicle_id) where archived_at is null;
create index schedules_due_idx on public.maintenance_schedules (organization_id, next_due_on) where archived_at is null;

create table public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  vehicle_id uuid not null,
  schedule_id uuid,
  category public.maintenance_category not null,
  custom_label text check (custom_label is null or char_length(btrim(custom_label)) between 2 and 80),
  performed_on date not null check (performed_on <= current_date + 1),
  odometer_miles integer check (odometer_miles is null or odometer_miles between 0 and 5000000),
  vendor_id uuid,
  cost_cents bigint check (cost_cents is null or cost_cents between 0 and 100000000),
  notes text check (notes is null or char_length(notes) <= 2000),
  recorded_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  foreign key (organization_id, vehicle_id) references public.vehicles (organization_id, id) on delete cascade,
  foreign key (organization_id, schedule_id) references public.maintenance_schedules (organization_id, id) on delete set null (schedule_id),
  foreign key (organization_id, vendor_id) references public.vendors (organization_id, id) on delete set null (vendor_id),
  check ((category = 'custom') = (custom_label is not null))
);
create index records_vehicle_idx on public.maintenance_records (vehicle_id, performed_on desc);

-- ───────────────────────── updated_at + audit ─────────────────────────
create trigger vendors_touch before update on public.vendors for each row execute function app.touch_updated_at();
create trigger repairs_touch before update on public.repair_requests for each row execute function app.touch_updated_at();
create trigger schedules_touch before update on public.maintenance_schedules for each row execute function app.touch_updated_at();
create trigger vendors_audit after insert or update or delete on public.vendors for each row execute function app.audit();
create trigger repairs_audit after insert or update or delete on public.repair_requests for each row execute function app.audit();
create trigger approvals_audit after insert on public.repair_approvals for each row execute function app.audit();
create trigger schedules_audit after insert or update or delete on public.maintenance_schedules for each row execute function app.audit();
create trigger records_audit after insert or update or delete on public.maintenance_records for each row execute function app.audit();

-- ───────────────────────── Repair workflow ─────────────────────────
create or replace function app.repair_transition_allowed(f public.repair_status, t public.repair_status)
returns boolean language sql immutable set search_path = '' as $$
  select (f, t) in (
    ('reported'::public.repair_status, 'under_review'::public.repair_status),
    ('under_review', 'awaiting_approval'),
    ('awaiting_approval', 'approved'),
    ('awaiting_approval', 'under_review'),   -- approval rejected: back for review
    ('approved', 'in_progress'),
    ('in_progress', 'completed')
  ) or (t = 'cancelled' and f not in ('completed', 'cancelled'));
$$;

-- Repair numbers start at 1001 per organization.
create or replace function app.repair_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('repair_number:' || new.organization_id::text));
  select coalesce(max(number), 1000) + 1 into new.number from public.repair_requests where organization_id = new.organization_id;
  new.status := 'reported';
  new.status_changed_at := now();
  new.completed_at := null;
  new.cancelled_at := null;
  return new;
end $$;
create trigger repairs_before_insert before insert on public.repair_requests for each row execute function app.repair_before_insert();

create or replace function app.repair_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.organization_id, new.vehicle_id, new.number, new.reported_by_user, new.created_at)
     is distinct from (old.organization_id, old.vehicle_id, old.number, old.reported_by_user, old.created_at) then
    raise exception 'These repair details can''t be changed' using errcode = '42501';
  end if;
  if old.status in ('completed', 'cancelled') then
    -- Closed repairs are read-only except the final cost, which often arrives later with the invoice.
    if (new.status, new.vendor_id, new.estimated_cost_cents, new.title, new.description, new.priority)
       is distinct from (old.status, old.vendor_id, old.estimated_cost_cents, old.title, old.description, old.priority) then
      raise exception 'This repair is closed' using errcode = 'P0001';
    end if;
    if old.status = 'cancelled' and new.actual_cost_cents is distinct from old.actual_cost_cents then
      raise exception 'This repair is closed' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if not app.repair_transition_allowed(old.status, new.status) then
      raise exception 'A repair can''t move from % to %', replace(old.status::text, '_', ' '), replace(new.status::text, '_', ' ')
        using errcode = 'P0001';
    end if;
    if new.status = 'approved' and not exists (
      select 1 from public.repair_approvals a
       where a.repair_request_id = new.id and a.decision = 'approved' and a.created_at >= old.status_changed_at
    ) then
      raise exception 'Approve the repair to move it to approved' using errcode = 'P0001';
    end if;
    new.status_changed_at := now();
    if new.status = 'completed' then new.completed_at := now(); end if;
    if new.status = 'cancelled' then new.cancelled_at := now(); end if;
  else
    new.status_changed_at := old.status_changed_at;
    new.completed_at := old.completed_at;
    new.cancelled_at := old.cancelled_at;
  end if;
  return new;
end $$;
create trigger repairs_before_update before update on public.repair_requests for each row execute function app.repair_before_update();

-- Timeline entries and vehicle status follow the repair.
create or replace function app.repair_after_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    insert into public.repair_activity (organization_id, repair_request_id, actor_id, event, to_status, data)
    values (new.organization_id, new.id, coalesce(uid, new.reported_by_user), 'reported', 'reported', jsonb_build_object('priority', new.priority));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.repair_activity (organization_id, repair_request_id, actor_id, event, from_status, to_status)
    values (new.organization_id, new.id, uid, 'status', old.status, new.status);
    if new.status = 'in_progress' then
      update public.vehicles set status = 'under_repair'
       where id = new.vehicle_id and status in ('active', 'maintenance_due');
    elsif old.status = 'in_progress' and not exists (
      select 1 from public.repair_requests r where r.vehicle_id = new.vehicle_id and r.status = 'in_progress' and r.id <> new.id
    ) then
      update public.vehicles set status = 'active' where id = new.vehicle_id and status = 'under_repair';
    end if;
  end if;
  if new.vendor_id is distinct from old.vendor_id then
    insert into public.repair_activity (organization_id, repair_request_id, actor_id, event, data)
    values (new.organization_id, new.id, uid, 'vendor',
            jsonb_build_object('vendor', (select name from public.vendors where id = new.vendor_id)));
  end if;
  if new.estimated_cost_cents is distinct from old.estimated_cost_cents then
    insert into public.repair_activity (organization_id, repair_request_id, actor_id, event, data)
    values (new.organization_id, new.id, uid, 'estimate', jsonb_build_object('cents', new.estimated_cost_cents));
  end if;
  if new.actual_cost_cents is distinct from old.actual_cost_cents then
    insert into public.repair_activity (organization_id, repair_request_id, actor_id, event, data)
    values (new.organization_id, new.id, uid, 'actual_cost', jsonb_build_object('cents', new.actual_cost_cents));
  end if;
  return new;
end $$;
create trigger repairs_after_write after insert or update on public.repair_requests for each row execute function app.repair_after_write();

-- Recording an approval decision moves the repair: approved → approved, rejected → back to under review.
create or replace function app.approval_apply()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  current_status public.repair_status;
begin
  select status into current_status from public.repair_requests where id = new.repair_request_id for update;
  if current_status is distinct from 'awaiting_approval' then
    raise exception 'Only repairs awaiting approval can be approved or rejected' using errcode = 'P0001';
  end if;
  insert into public.repair_activity (organization_id, repair_request_id, actor_id, event, data)
  values (new.organization_id, new.repair_request_id, new.approver_id, 'approval',
          jsonb_build_object('decision', new.decision, 'cents', new.approved_amount_cents, 'note', new.note));
  update public.repair_requests
     set status = case when new.decision = 'approved' then 'approved'::public.repair_status else 'under_review'::public.repair_status end
   where id = new.repair_request_id;
  return new;
end $$;
create trigger approvals_apply after insert on public.repair_approvals for each row execute function app.approval_apply();

-- Repairs reported by the signed-in user who is still an active member.
create or replace function app.my_repair_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select r.id from public.repair_requests r
  join public.organization_memberships m on m.organization_id = r.organization_id and m.user_id = r.reported_by_user and m.revoked_at is null
  where r.reported_by_user = auth.uid();
$$;
revoke all on function app.my_repair_ids() from public;
grant execute on function app.my_repair_ids() to authenticated, service_role;

-- ───────────────────────── Repair RPCs ─────────────────────────
-- The single way to report a problem: drivers for their assigned vehicles, owners/managers for any vehicle.
create or replace function public.report_repair(p_vehicle uuid, p_title text, p_description text, p_priority public.repair_priority)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  org uuid;
  drv uuid;
  rid uuid;
begin
  if uid is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  select organization_id into org from public.vehicles where id = p_vehicle and archived_at is null;
  if org is null or not (
    app.has_role(org, '{owner,manager}')
    or (app.has_role(org, '{driver}') and p_vehicle in (select app.my_vehicle_ids()))
  ) then
    raise exception 'Vehicle not found' using errcode = '42501';
  end if;
  select id into drv from public.drivers where organization_id = org and user_id = uid and archived_at is null;
  insert into public.repair_requests (organization_id, vehicle_id, reported_by_user, reported_by_driver, title, description, priority)
  values (org, p_vehicle, uid, drv, btrim(p_title), btrim(p_description), p_priority)
  returning id into rid;
  return rid;
end $$;
revoke all on function public.report_repair(uuid, text, text, public.repair_priority) from public, anon;
grant execute on function public.report_repair(uuid, text, text, public.repair_priority) to authenticated;

-- What a reporter sees about their own repairs: no costs, approvals or internal comments.
create or replace function public.my_repair_requests()
returns table (id uuid, number integer, vehicle_id uuid, unit_number text, title text, description text,
               priority public.repair_priority, status public.repair_status, created_at timestamptz, updated_at timestamptz, timeline jsonb)
language sql stable security definer set search_path = '' as $$
  select r.id, r.number, r.vehicle_id, v.unit_number, r.title, r.description, r.priority, r.status, r.created_at, r.updated_at,
    coalesce((select jsonb_agg(jsonb_build_object('status', a.to_status, 'at', a.at) order by a.at, a.id)
                from public.repair_activity a
               where a.repair_request_id = r.id and a.event in ('reported', 'status')), '[]'::jsonb)
  from public.repair_requests r
  join public.vehicles v on v.id = r.vehicle_id
  where r.id in (select app.my_repair_ids())
  order by r.created_at desc;
$$;
revoke all on function public.my_repair_requests() from public, anon;
grant execute on function public.my_repair_requests() to authenticated;

-- A reporter may withdraw their request before anyone has started reviewing it.
create or replace function public.cancel_my_repair(p_repair uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.repair_requests set status = 'cancelled'
   where id = p_repair and id in (select app.my_repair_ids()) and status = 'reported';
  if not found then raise exception 'This request can no longer be withdrawn' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.cancel_my_repair(uuid) from public, anon;
grant execute on function public.cancel_my_repair(uuid) to authenticated;

-- ───────────────────────── Maintenance records update their schedule ─────────────────────────
create or replace function app.maintenance_record_apply()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  current_miles integer;
begin
  if new.schedule_id is not null then
    if not exists (select 1 from public.maintenance_schedules s where s.id = new.schedule_id and s.vehicle_id = new.vehicle_id) then
      raise exception 'That schedule belongs to a different vehicle' using errcode = 'P0001';
    end if;
    update public.maintenance_schedules s set
      last_done_on = case when s.interval_days is null then s.last_done_on else greatest(coalesce(s.last_done_on, new.performed_on), new.performed_on) end,
      last_done_miles = case when s.interval_miles is null or new.odometer_miles is null then s.last_done_miles
                             else greatest(coalesce(s.last_done_miles, new.odometer_miles), new.odometer_miles) end
     where s.id = new.schedule_id;
  end if;
  if new.odometer_miles is not null then
    select odometer_miles into current_miles from public.vehicles where id = new.vehicle_id;
    if new.odometer_miles > current_miles then
      insert into public.mileage_logs (organization_id, vehicle_id, odometer_miles, note, recorded_by)
      values (new.organization_id, new.vehicle_id, new.odometer_miles, 'From maintenance record', new.recorded_by);
    end if;
  end if;
  return new;
end $$;
create trigger records_apply after insert on public.maintenance_records for each row execute function app.maintenance_record_apply();

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.vendors enable row level security;
alter table public.repair_requests enable row level security;
alter table public.repair_approvals enable row level security;
alter table public.repair_activity enable row level security;
alter table public.maintenance_schedules enable row level security;
alter table public.maintenance_records enable row level security;

-- vendors: office roles read; owners/managers write.
create policy vendors_select on public.vendors for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}'));
create policy vendors_insert on public.vendors for insert to authenticated
  with check (app.has_role(organization_id, '{owner,manager}'));
create policy vendors_update on public.vendors for update to authenticated
  using (app.has_role(organization_id, '{owner,manager}')) with check (app.has_role(organization_id, '{owner,manager}'));

-- repair_requests: office roles read; owners/managers update (the trigger enforces the workflow).
-- No insert policy: everyone reports through report_repair(). Drivers read their own via my_repair_requests().
create policy repairs_select on public.repair_requests for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}'));
create policy repairs_update on public.repair_requests for update to authenticated
  using (app.has_role(organization_id, '{owner,manager}')) with check (app.has_role(organization_id, '{owner,manager}'));

-- approvals: owners/managers decide; office roles read.
create policy approvals_select on public.repair_approvals for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}'));
create policy approvals_insert on public.repair_approvals for insert to authenticated
  with check (approver_id = auth.uid() and app.has_role(organization_id, '{owner,manager}'));

-- activity: written by triggers; office roles read and add comments.
create policy activity_select on public.repair_activity for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}'));
create policy activity_comment on public.repair_activity for insert to authenticated
  with check (event = 'comment' and actor_id = auth.uid() and from_status is null and to_status is null
              and app.has_role(organization_id, '{owner,manager,accountant}'));

-- maintenance: office roles read, drivers read their assigned vehicles; owners/managers write.
create policy schedules_select on public.maintenance_schedules for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}') or vehicle_id in (select app.my_vehicle_ids()));
create policy schedules_insert on public.maintenance_schedules for insert to authenticated
  with check (app.has_role(organization_id, '{owner,manager}') and created_by = auth.uid());
create policy schedules_update on public.maintenance_schedules for update to authenticated
  using (app.has_role(organization_id, '{owner,manager}')) with check (app.has_role(organization_id, '{owner,manager}'));
create policy records_select on public.maintenance_records for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}') or vehicle_id in (select app.my_vehicle_ids()));
create policy records_insert on public.maintenance_records for insert to authenticated
  with check (app.has_role(organization_id, '{owner,manager}') and recorded_by = auth.uid());

-- documents: drivers may add photos to repairs they reported.
create policy documents_insert_repair_photo on public.documents for insert to authenticated
  with check (uploaded_by = auth.uid() and kind = 'repair_photo' and repair_request_id is not null
              and repair_request_id in (select app.my_repair_ids()) and app.is_member(organization_id));

-- Managers' activity feed also covers repairs and maintenance.
drop policy audit_select on public.audit_logs;
create policy audit_select on public.audit_logs for select to authenticated
  using (organization_id is not null and (
    app.has_role(organization_id, '{owner}')
    or (app.has_role(organization_id, '{manager}')
        and entity in ('vehicles', 'drivers', 'driver_assignments', 'mileage_logs', 'documents', 'vendors',
                       'repair_requests', 'repair_approvals', 'maintenance_schedules', 'maintenance_records'))));

-- A photo added to a repair shows on its timeline.
create or replace function app.repair_photo_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.repair_request_id is not null then
    insert into public.repair_activity (organization_id, repair_request_id, actor_id, event, data)
    values (new.organization_id, new.repair_request_id, new.uploaded_by, 'photo', jsonb_build_object('document_id', new.id, 'file_name', new.file_name));
  end if;
  return new;
end $$;
create trigger documents_repair_activity after insert on public.documents for each row execute function app.repair_photo_activity();
