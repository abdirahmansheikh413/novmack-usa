-- NovMack USA · Migration 0002 · Fleet operations
-- Vehicles, drivers, assignments, mileage, documents, private storage, invitation acceptance.

-- ───────────────────────── Types ─────────────────────────
create type public.vehicle_category as enum ('semi_truck', 'trailer', 'box_truck', 'commercial_van', 'other');
create type public.vehicle_status as enum ('active', 'under_repair', 'maintenance_due', 'out_of_service', 'archived');
create type public.driver_status as enum ('active', 'inactive');
create type public.document_kind as enum ('vehicle_photo', 'registration', 'insurance', 'repair_photo', 'invoice_original', 'receipt', 'other');

-- ───────────────────────── Tables ─────────────────────────
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  unit_number text not null check (char_length(btrim(unit_number)) between 1 and 30),
  vin text check (vin is null or vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  make text not null check (char_length(btrim(make)) between 1 and 60),
  model text not null check (char_length(btrim(model)) between 1 and 60),
  year integer not null check (year between 1960 and extract(year from now())::int + 2),
  engine_type text check (engine_type is null or char_length(engine_type) <= 80),
  license_plate text check (license_plate is null or license_plate ~ '^[A-Z0-9 \-]{1,12}$'),
  license_state text check (license_state is null or license_state ~ '^[A-Z]{2}$'),
  odometer_miles integer not null default 0 check (odometer_miles between 0 and 5000000),
  category public.vehicle_category not null,
  status public.vehicle_status not null default 'active',
  notes text check (notes is null or char_length(notes) <= 4000),
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  constraint vehicles_archive_consistent check ((status = 'archived') = (archived_at is not null))
);
create unique index vehicles_unit_idx on public.vehicles (organization_id, lower(unit_number)) where archived_at is null;
create unique index vehicles_vin_idx on public.vehicles (organization_id, vin) where archived_at is null and vin is not null;
create index vehicles_org_status_idx on public.vehicles (organization_id, status);

create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email extensions.citext check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^[0-9+()\-. ]{7,25}$'),
  license_number text check (license_number is null or char_length(license_number) <= 30),
  license_state text check (license_state is null or license_state ~ '^[A-Z]{2}$'),
  license_expires_on date,
  status public.driver_status not null default 'active',
  notes text check (notes is null or char_length(notes) <= 2000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);
create unique index drivers_user_idx on public.drivers (organization_id, user_id) where user_id is not null;
create unique index drivers_email_idx on public.drivers (organization_id, email) where email is not null and archived_at is null;
create index drivers_org_idx on public.drivers (organization_id) where archived_at is null;

create table public.driver_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  driver_id uuid not null,
  vehicle_id uuid not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  assigned_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organization_id, driver_id) references public.drivers (organization_id, id) on delete cascade,
  foreign key (organization_id, vehicle_id) references public.vehicles (organization_id, id) on delete cascade,
  check (ends_at is null or ends_at >= starts_at)
);
-- One driver per vehicle at a time. A driver may hold several (e.g. a tractor and a trailer).
create unique index assignments_open_vehicle_idx on public.driver_assignments (vehicle_id) where ends_at is null;
create index assignments_driver_idx on public.driver_assignments (driver_id, ends_at);
create index assignments_vehicle_idx on public.driver_assignments (vehicle_id, starts_at desc);

create table public.mileage_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  vehicle_id uuid not null,
  odometer_miles integer not null check (odometer_miles between 0 and 5000000),
  note text check (note is null or char_length(note) <= 500),
  recorded_by uuid not null references public.profiles (id),
  recorded_at timestamptz not null default now(),
  foreign key (organization_id, vehicle_id) references public.vehicles (organization_id, id) on delete cascade
);
create index mileage_vehicle_idx on public.mileage_logs (vehicle_id, recorded_at desc);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind public.document_kind not null,
  bucket text not null default 'documents' check (bucket = 'documents'),
  path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes bigint not null check (size_bytes between 1 and 15728640),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  vehicle_id uuid,
  driver_id uuid,
  driver_visible boolean not null default false,
  uploaded_by uuid not null references public.profiles (id),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organization_id, vehicle_id) references public.vehicles (organization_id, id) on delete cascade,
  foreign key (organization_id, driver_id) references public.drivers (organization_id, id) on delete cascade,
  -- Storage paths always start with the owning organization's id.
  check (split_part(path, '/', 1) = organization_id::text)
);
create index documents_vehicle_idx on public.documents (vehicle_id) where archived_at is null;
create index documents_org_idx on public.documents (organization_id, created_at desc);

-- updated_at + audit
create trigger vehicles_touch before update on public.vehicles for each row execute function app.touch_updated_at();
create trigger drivers_touch before update on public.drivers for each row execute function app.touch_updated_at();
create trigger vehicles_audit after insert or update or delete on public.vehicles for each row execute function app.audit();
create trigger drivers_audit after insert or update or delete on public.drivers for each row execute function app.audit();
create trigger assignments_audit after insert or update or delete on public.driver_assignments for each row execute function app.audit();
create trigger mileage_audit after insert on public.mileage_logs for each row execute function app.audit();
create trigger documents_audit after insert or update or delete on public.documents for each row execute function app.audit();

-- ───────────────────────── Helpers ─────────────────────────
-- Vehicles currently assigned to the signed-in user (as a driver).
create or replace function app.my_vehicle_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select a.vehicle_id
  from public.driver_assignments a
  join public.drivers d on d.id = a.driver_id
  join public.organization_memberships m on m.organization_id = d.organization_id and m.user_id = d.user_id
  where d.user_id = auth.uid() and a.ends_at is null and m.revoked_at is null and d.archived_at is null;
$$;

create or replace function app.my_driver_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select d.id from public.drivers d
  join public.organization_memberships m on m.organization_id = d.organization_id and m.user_id = d.user_id
  where d.user_id = auth.uid() and m.revoked_at is null;
$$;

revoke all on function app.my_vehicle_ids(), app.my_driver_ids() from public;
grant execute on function app.my_vehicle_ids(), app.my_driver_ids() to authenticated, service_role;

-- Mileage: drivers can't roll an odometer back; managers can, with a note. Updates the vehicle.
create or replace function app.apply_mileage()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  current_miles integer;
begin
  select odometer_miles into current_miles from public.vehicles
   where id = new.vehicle_id and organization_id = new.organization_id for update;
  if new.odometer_miles < current_miles then
    if not app.has_role(new.organization_id, '{owner,manager}') or coalesce(btrim(new.note), '') = '' then
      raise exception 'Odometer can''t go below the current reading (% mi). A manager can correct it with a note.', current_miles
        using errcode = 'P0001';
    end if;
  end if;
  update public.vehicles set odometer_miles = new.odometer_miles where id = new.vehicle_id;
  return new;
end $$;
create trigger mileage_apply before insert on public.mileage_logs for each row execute function app.apply_mileage();

-- Keep status and archived_at in step.
create or replace function app.vehicle_archive_sync()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'archived' and new.archived_at is null then new.archived_at := now(); end if;
  if new.status <> 'archived' then new.archived_at := null; end if;
  return new;
end $$;
create trigger vehicles_archive_sync before insert or update of status on public.vehicles
  for each row execute function app.vehicle_archive_sync();

-- Archiving a vehicle or driver ends its open assignment.
create or replace function app.end_assignments_on_archive()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    if tg_table_name = 'vehicles' then
      update public.driver_assignments set ends_at = now() where vehicle_id = new.id and ends_at is null;
    else
      update public.driver_assignments set ends_at = now() where driver_id = new.id and ends_at is null;
    end if;
  end if;
  return new;
end $$;
create trigger vehicles_end_assignments after update on public.vehicles for each row execute function app.end_assignments_on_archive();
create trigger drivers_end_assignments after update on public.drivers for each row execute function app.end_assignments_on_archive();

-- ───────────────────────── RPCs ─────────────────────────

-- Assign (or with null driver, unassign) a vehicle. Runs as the caller, so RLS decides who may.
create or replace function public.assign_vehicle(p_vehicle uuid, p_driver uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  org uuid;
begin
  select organization_id into org from public.vehicles where id = p_vehicle and archived_at is null;
  if org is null or not app.has_role(org, '{owner,manager}') then
    raise exception 'Vehicle not found' using errcode = '42501';
  end if;
  if p_driver is not null and not exists (
    select 1 from public.drivers where id = p_driver and organization_id = org and archived_at is null and status = 'active')
  then
    raise exception 'Driver not found or inactive' using errcode = 'P0001';
  end if;
  update public.driver_assignments set ends_at = now() where vehicle_id = p_vehicle and ends_at is null;
  if p_driver is not null then
    insert into public.driver_assignments (organization_id, driver_id, vehicle_id, assigned_by)
    values (org, p_driver, p_vehicle, auth.uid());
  end if;
end $$;
revoke all on function public.assign_vehicle(uuid, uuid) from public, anon;
grant execute on function public.assign_vehicle(uuid, uuid) to authenticated;

-- What an invitation link is for. Anyone holding the token may see this (it's shown before sign-in).
create or replace function public.invitation_preview(p_token text)
returns table (organization_name text, role public.member_role, email text, status text)
language sql stable security definer set search_path = '' as $$
  select o.name, i.role, i.email::text,
    case when i.revoked_at is not null then 'revoked'
         when i.accepted_at is not null then 'accepted'
         when i.expires_at < now() then 'expired'
         else 'open' end
  from public.organization_invitations i
  join public.organizations o on o.id = i.organization_id
  where i.token_hash = extensions.digest(convert_to(p_token, 'UTF8'), 'sha256');
$$;
revoke all on function public.invitation_preview(text) from public;
grant execute on function public.invitation_preview(text) to anon, authenticated;

-- Accepts an invitation for the signed-in, verified user whose email matches it.
-- Shared by the token link and by the onboarding screen (which finds invitations by verified email,
-- so an invite still works when the person signs up on a different device from the link).
create or replace function app.accept_invitation_row(p_invitation uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  user_email text;
  inv public.organization_invitations%rowtype;
  drv uuid;
begin
  if uid is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  select email into user_email from auth.users where id = uid and email_confirmed_at is not null;
  if user_email is null then raise exception 'Verify your email first' using errcode = '42501'; end if;

  select * into inv from public.organization_invitations where id = p_invitation for update;
  if inv.id is null or inv.revoked_at is not null then raise exception 'This invitation is not valid' using errcode = 'P0001'; end if;
  if inv.accepted_at is not null then raise exception 'This invitation has already been used' using errcode = 'P0001'; end if;
  if inv.expires_at < now() then raise exception 'This invitation has expired' using errcode = 'P0001'; end if;
  if lower(inv.email) <> lower(user_email) then
    raise exception 'This invitation was sent to a different email address' using errcode = '42501';
  end if;
  if exists (select 1 from public.organization_memberships where user_id = uid and revoked_at is null) then
    raise exception 'You already belong to an organization' using errcode = 'P0001';
  end if;

  insert into public.organization_memberships (organization_id, user_id, role)
  values (inv.organization_id, uid, inv.role)
  on conflict (organization_id, user_id) do update set role = excluded.role, revoked_at = null;

  update public.organization_invitations set accepted_at = now(), accepted_by = uid where id = inv.id;
  update public.profiles set active_organization_id = inv.organization_id where id = uid;

  if inv.role = 'driver' then
    select id into drv from public.drivers
     where organization_id = inv.organization_id and email = inv.email and user_id is null and archived_at is null limit 1;
    if drv is not null then
      update public.drivers set user_id = uid, status = 'active' where id = drv;
    elsif not exists (select 1 from public.drivers where organization_id = inv.organization_id and user_id = uid) then
      insert into public.drivers (organization_id, user_id, full_name, email)
      select inv.organization_id, uid, coalesce(p.full_name, split_part(user_email, '@', 1)), user_email
      from public.profiles p where p.id = uid;
    end if;
  end if;
  return inv.organization_id;
end $$;
revoke all on function app.accept_invitation_row(uuid) from public, anon, authenticated;

create or replace function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  inv_id uuid;
begin
  select id into inv_id from public.organization_invitations
   where token_hash = extensions.digest(convert_to(p_token, 'UTF8'), 'sha256');
  if inv_id is null then raise exception 'This invitation is not valid' using errcode = 'P0001'; end if;
  return app.accept_invitation_row(inv_id);
end $$;
revoke all on function public.accept_invitation(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated;

-- Open invitations addressed to the signed-in user's verified email.
create or replace function public.my_invitations()
returns table (id uuid, organization_name text, role public.member_role, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, o.name, i.role, i.expires_at
  from public.organization_invitations i
  join public.organizations o on o.id = i.organization_id
  join auth.users u on u.id = auth.uid() and u.email_confirmed_at is not null
  where lower(i.email) = lower(u.email) and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
  order by i.created_at desc;
$$;
revoke all on function public.my_invitations() from public, anon;
grant execute on function public.my_invitations() to authenticated;

create or replace function public.accept_my_invitation(p_invitation uuid)
returns uuid language sql security definer set search_path = '' as $$
  select app.accept_invitation_row(p_invitation);
$$;
revoke all on function public.accept_my_invitation(uuid) from public, anon;
grant execute on function public.accept_my_invitation(uuid) to authenticated;

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.vehicles enable row level security;
alter table public.drivers enable row level security;
alter table public.driver_assignments enable row level security;
alter table public.mileage_logs enable row level security;
alter table public.documents enable row level security;

-- vehicles: office roles see all; drivers see only vehicles assigned to them. Owners/managers write.
create policy vehicles_select on public.vehicles for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}') or id in (select app.my_vehicle_ids()));
create policy vehicles_insert on public.vehicles for insert to authenticated
  with check (app.has_role(organization_id, '{owner,manager}') and created_by = auth.uid());
create policy vehicles_update on public.vehicles for update to authenticated
  using (app.has_role(organization_id, '{owner,manager}')) with check (app.has_role(organization_id, '{owner,manager}'));

-- drivers: owners/managers manage; a driver sees their own record.
create policy drivers_select on public.drivers for select to authenticated
  using (app.has_role(organization_id, '{owner,manager}') or user_id = auth.uid());
create policy drivers_insert on public.drivers for insert to authenticated
  with check (app.has_role(organization_id, '{owner,manager}'));
create policy drivers_update on public.drivers for update to authenticated
  using (app.has_role(organization_id, '{owner,manager}')) with check (app.has_role(organization_id, '{owner,manager}'));

-- assignments
create policy assignments_select on public.driver_assignments for select to authenticated
  using (app.has_role(organization_id, '{owner,manager}') or driver_id in (select app.my_driver_ids()));
create policy assignments_insert on public.driver_assignments for insert to authenticated
  with check (app.has_role(organization_id, '{owner,manager}'));
create policy assignments_update on public.driver_assignments for update to authenticated
  using (app.has_role(organization_id, '{owner,manager}')) with check (app.has_role(organization_id, '{owner,manager}'));

-- mileage: office roles read; owners/managers log for any vehicle, drivers for their own.
create policy mileage_select on public.mileage_logs for select to authenticated
  using (app.has_role(organization_id, '{owner,manager,accountant}') or vehicle_id in (select app.my_vehicle_ids()));
create policy mileage_insert on public.mileage_logs for insert to authenticated
  with check (recorded_by = auth.uid() and (
    app.has_role(organization_id, '{owner,manager}')
    or (vehicle_id in (select app.my_vehicle_ids()) and app.is_member(organization_id))));

-- documents: office roles read; drivers read files shared with them for their vehicles, and their own uploads.
create policy documents_select on public.documents for select to authenticated
  using (archived_at is null and (
    app.has_role(organization_id, '{owner,manager,accountant}')
    or (driver_visible and vehicle_id in (select app.my_vehicle_ids()))
    or uploaded_by = auth.uid()));
create policy documents_insert on public.documents for insert to authenticated
  with check (uploaded_by = auth.uid() and app.has_role(organization_id, '{owner,manager}'));
create policy documents_update on public.documents for update to authenticated
  using (app.has_role(organization_id, '{owner,manager}')) with check (app.has_role(organization_id, '{owner,manager}'));

-- Managers can now read fleet activity in the audit log (owners still see everything).
drop policy audit_select on public.audit_logs;
create policy audit_select on public.audit_logs for select to authenticated
  using (organization_id is not null and (
    app.has_role(organization_id, '{owner}')
    or (app.has_role(organization_id, '{manager}')
        and entity in ('vehicles', 'drivers', 'driver_assignments', 'mileage_logs', 'documents'))));

-- ───────────────────────── Storage ─────────────────────────
-- Private bucket. No storage.objects policies are created for browser roles, so files can only be
-- reached through short-lived signed URLs the server issues after an RLS-checked lookup.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 15728640, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ───────────────────────── Profile email (for team lists) ─────────────────────────
-- Copied from auth.users and kept in sync, so colleagues' emails are readable under profile RLS
-- without the service role.
alter table public.profiles add column email extensions.citext;
update public.profiles p set email = u.email from auth.users u where u.id = p.id;

create or replace function app.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 120), ''), new.email);
  return new;
end $$;

create or replace function app.sync_profile_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function app.sync_profile_email();

-- Users may not change their own copied email.
create or replace function app.protect_profile_email()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.email is distinct from old.email and current_user = 'authenticated' then
    raise exception 'Email is managed by your account settings' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_protect_email before update of email on public.profiles
  for each row execute function app.protect_profile_email();

-- ───────────────────────── Managers can invite drivers ─────────────────────────
-- Owners invite anyone (foundation policies). Managers may invite, see and revoke driver invitations only.
create policy invitation_manager_select on public.organization_invitations for select to authenticated
  using (role = 'driver' and app.has_role(organization_id, '{manager}'));
create policy invitation_manager_insert on public.organization_invitations for insert to authenticated
  with check (role = 'driver' and invited_by = auth.uid() and app.has_role(organization_id, '{manager}'));
create policy invitation_manager_update on public.organization_invitations for update to authenticated
  using (role = 'driver' and app.has_role(organization_id, '{manager}'))
  with check (role = 'driver' and app.has_role(organization_id, '{manager}'));
