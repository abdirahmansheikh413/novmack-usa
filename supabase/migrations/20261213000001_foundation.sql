-- NovMack USA · Migration 0001 · Foundation
-- Organizations, profiles, memberships, invitations, audit log, demo requests, rate limiting.
-- Every table has RLS enabled. Helper functions live in schema `app` (not exposed over the API).

create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists app;
grant usage on schema app to authenticated, anon, service_role;

-- ───────────────────────── Types ─────────────────────────
create type public.member_role as enum ('owner', 'manager', 'driver', 'accountant');

-- ───────────────────────── Generic triggers ─────────────────────────
create or replace function app.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ───────────────────────── Tables ─────────────────────────
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  contact_name text not null check (char_length(btrim(contact_name)) between 2 and 120),
  contact_email extensions.citext not null check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text check (contact_phone is null or contact_phone ~ '^[0-9+()\-. ]{7,25}$'),
  fleet_size integer not null check (fleet_size between 1 and 100000),
  address_line1 text not null check (char_length(btrim(address_line1)) between 3 and 200),
  address_line2 text check (address_line2 is null or char_length(address_line2) <= 200),
  city text not null check (char_length(btrim(city)) between 2 and 100),
  state text not null check (char_length(btrim(state)) between 2 and 100),
  postal_code text not null check (postal_code ~ '^[A-Za-z0-9 \-]{3,12}$'),
  country text not null default 'US' check (country ~ '^[A-Z]{2}$'),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'es')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (full_name is null or char_length(btrim(full_name)) between 1 and 120),
  phone text check (phone is null or phone ~ '^[0-9+()\-. ]{7,25}$'),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'es')),
  active_organization_id uuid references public.organizations (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_active_org_idx on public.profiles (active_organization_id);

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index memberships_user_idx on public.organization_memberships (user_id) where revoked_at is null;
create index memberships_org_idx on public.organization_memberships (organization_id) where revoked_at is null;

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.member_role not null check (role <> 'owner'),
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index invitations_open_email_idx
  on public.organization_invitations (organization_id, email)
  where accepted_at is null and revoked_at is null;

create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid references public.organizations (id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  changes jsonb,
  at timestamptz not null default now()
);
create index audit_logs_org_at_idx on public.audit_logs (organization_id, at desc);

create table public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('demo', 'contact')),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company text check (company is null or char_length(company) <= 160),
  phone text check (phone is null or phone ~ '^[0-9+()\-. ]{7,25}$'),
  fleet_size text check (fleet_size is null or fleet_size in ('1-10', '11-50', '51-200', '200+')),
  message text check (message is null or char_length(message) <= 4000),
  created_at timestamptz not null default now()
);
create index demo_requests_created_idx on public.demo_requests (created_at desc);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

-- updated_at triggers
create trigger organizations_touch before update on public.organizations
  for each row execute function app.touch_updated_at();
create trigger profiles_touch before update on public.profiles
  for each row execute function app.touch_updated_at();
create trigger memberships_touch before update on public.organization_memberships
  for each row execute function app.touch_updated_at();
create trigger invitations_touch before update on public.organization_invitations
  for each row execute function app.touch_updated_at();

-- ───────────────────────── Helper functions ─────────────────────────
-- SECURITY DEFINER so policies can check membership without recursing into memberships' own RLS.

create or replace function app.is_member(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_memberships m
    where m.organization_id = org and m.user_id = auth.uid() and m.revoked_at is null
  );
$$;

create or replace function app.has_role(org uuid, roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_memberships m
    where m.organization_id = org and m.user_id = auth.uid()
      and m.revoked_at is null and m.role = any (roles)
  );
$$;

create or replace function app.current_org()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.active_organization_id from public.profiles p
  where p.id = auth.uid() and app.is_member(p.active_organization_id);
$$;

create or replace function app.shares_org_with(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.organization_memberships a
    join public.organization_memberships b on b.organization_id = a.organization_id
    where a.user_id = auth.uid() and a.revoked_at is null
      and b.user_id = other and b.revoked_at is null
  );
$$;

revoke all on function app.is_member(uuid), app.has_role(uuid, public.member_role[]),
  app.current_org(), app.shares_org_with(uuid) from public;
grant execute on function app.is_member(uuid), app.has_role(uuid, public.member_role[]),
  app.current_org(), app.shares_org_with(uuid) to authenticated, service_role;

-- Audit trigger: records who changed what. Insert-only table; nobody can update or delete rows.
create or replace function app.audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
  org uuid := coalesce((rec ->> 'organization_id')::uuid,
                       case when tg_table_name = 'organizations' then (rec ->> 'id')::uuid end);
  diff jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('from', o.value, 'to', n.value))
      into diff
      from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o using (key)
     where n.value is distinct from o.value and n.key not in ('updated_at', 'token_hash');
    if diff is null then return new; end if;
  elsif tg_op = 'INSERT' then
    diff := rec - 'token_hash';
  else
    diff := rec - 'token_hash';
  end if;
  insert into public.audit_logs (organization_id, actor_id, action, entity, entity_id, changes)
  values (org, auth.uid(), lower(tg_op), tg_table_name, (rec ->> 'id')::uuid, diff);
  return coalesce(new, old);
end $$;

create trigger organizations_audit after insert or update or delete on public.organizations
  for each row execute function app.audit();
create trigger memberships_audit after insert or update or delete on public.organization_memberships
  for each row execute function app.audit();
create trigger invitations_audit after insert or update or delete on public.organization_invitations
  for each row execute function app.audit();

-- An organization must always keep at least one active owner.
create or replace function app.keep_an_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.revoked_at is null
     and (tg_op = 'DELETE' or new.role <> 'owner' or new.revoked_at is not null)
     and not exists (
       select 1 from public.organization_memberships m
       where m.organization_id = old.organization_id and m.id <> old.id
         and m.role = 'owner' and m.revoked_at is null)
     and exists (select 1 from public.organizations o where o.id = old.organization_id)
  then
    raise exception 'An organization must keep at least one owner' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger memberships_keep_owner before update or delete on public.organization_memberships
  for each row execute function app.keep_an_owner();

-- A profile may only point at an organization the user belongs to.
create or replace function app.check_active_org()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.active_organization_id is not null and not exists (
    select 1 from public.organization_memberships m
    where m.organization_id = new.active_organization_id and m.user_id = new.id and m.revoked_at is null)
  then
    raise exception 'Not a member of that organization' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_check_active_org before insert or update of active_organization_id on public.profiles
  for each row execute function app.check_active_org();

-- New auth user → profile row.
create or replace function app.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 120), ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_user();

-- ───────────────────────── RPCs ─────────────────────────

-- Creates an organization and makes the caller its owner, atomically.
-- Only verified users with no active membership may call it (Phase 1: one organization per user).
create or replace function public.create_organization(
  p_name text, p_contact_name text, p_contact_email text, p_contact_phone text,
  p_fleet_size integer, p_address_line1 text, p_address_line2 text, p_city text,
  p_state text, p_postal_code text, p_country text, p_language text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  org uuid;
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users u where u.id = uid and u.email_confirmed_at is not null) then
    raise exception 'Verify your email before creating an organization' using errcode = '42501';
  end if;
  if exists (select 1 from public.organization_memberships m where m.user_id = uid and m.revoked_at is null) then
    raise exception 'You already belong to an organization' using errcode = 'P0001';
  end if;

  insert into public.organizations (name, contact_name, contact_email, contact_phone, fleet_size,
    address_line1, address_line2, city, state, postal_code, country, preferred_language, created_by)
  values (btrim(p_name), btrim(p_contact_name), btrim(p_contact_email), nullif(btrim(p_contact_phone), ''),
    p_fleet_size, btrim(p_address_line1), nullif(btrim(p_address_line2), ''), btrim(p_city), btrim(p_state),
    upper(btrim(p_postal_code)), upper(coalesce(nullif(btrim(p_country), ''), 'US')), coalesce(p_language, 'en'), uid)
  returning id into org;

  insert into public.organization_memberships (organization_id, user_id, role) values (org, uid, 'owner');
  update public.profiles set active_organization_id = org,
    preferred_language = coalesce(p_language, preferred_language)
  where id = uid;
  return org;
end $$;
revoke all on function public.create_organization(text, text, text, text, integer, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text, text, integer, text, text, text, text, text, text, text) to authenticated;

-- Fixed-window rate limiter. Server-only (service role): callers can't spoof the key.
create or replace function public.rate_limit_hit(p_key text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.rate_limits (key, window_start, hits) values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into n;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return n <= p_max;
end $$;
revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.organization_invitations enable row level security;
alter table public.audit_logs enable row level security;
alter table public.demo_requests enable row level security;
alter table public.rate_limits enable row level security;

-- organizations: members read; owners update. Created only via create_organization().
create policy org_select on public.organizations for select to authenticated
  using (app.is_member(id));
create policy org_update on public.organizations for update to authenticated
  using (app.has_role(id, '{owner}')) with check (app.has_role(id, '{owner}'));

-- profiles: read own and colleagues'; update own only.
create policy profile_select on public.profiles for select to authenticated
  using (id = auth.uid() or app.shares_org_with(id));
create policy profile_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- memberships: members see their org's roster; only owners change roles or revoke.
-- Inserts happen only through security-definer RPCs (create_organization, accept_invitation in M2).
create policy membership_select on public.organization_memberships for select to authenticated
  using (app.is_member(organization_id));
create policy membership_update on public.organization_memberships for update to authenticated
  using (app.has_role(organization_id, '{owner}')) with check (app.has_role(organization_id, '{owner}'));

-- invitations: owners only.
create policy invitation_select on public.organization_invitations for select to authenticated
  using (app.has_role(organization_id, '{owner}'));
create policy invitation_insert on public.organization_invitations for insert to authenticated
  with check (app.has_role(organization_id, '{owner}') and invited_by = auth.uid());
create policy invitation_update on public.organization_invitations for update to authenticated
  using (app.has_role(organization_id, '{owner}')) with check (app.has_role(organization_id, '{owner}'));

-- audit_logs: owners read their org's log. No insert/update/delete policies: written by triggers only.
create policy audit_select on public.audit_logs for select to authenticated
  using (organization_id is not null and app.has_role(organization_id, '{owner}'));

-- demo_requests, rate_limits: no policies → no access for anon/authenticated. Written by the server
-- with the service role after server-side validation and rate limiting.
revoke all on public.demo_requests, public.rate_limits from anon, authenticated;
revoke all on public.audit_logs from anon;
revoke insert, update, delete on public.audit_logs from authenticated;
