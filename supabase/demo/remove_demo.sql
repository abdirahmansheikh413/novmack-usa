-- Abdirahman USA · REMOVE THE DEMO COMPANY
--
-- Deletes the fictional demo company, everything in it, and its four logins. Safe to run on the live
-- database: it only touches the fixed demo ids, and any company that only demo logins belong to
-- (for example one a demo visitor created). Real companies and real people's accounts are kept.
-- A real person who joined the demo company by invitation keeps their account but leaves the demo.
-- Running it twice is harmless.
--
-- Files: demo visitors can't upload, so the demo has no stored files to clean up.

do $remove$
declare
  demo_org uuid := '00000000-0000-4000-b000-000000000001';
  demo_users uuid[] := array[
    '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002',
    '00000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000004']::uuid[];
  orgs int;
  users int;
begin
  -- Rows inside a company are removed with it (on delete cascade).
  delete from public.organizations o
  where o.id = demo_org
     or (exists (select 1 from public.organization_memberships m where m.organization_id = o.id and m.user_id = any (demo_users))
         and not exists (select 1 from public.organization_memberships m where m.organization_id = o.id and not (m.user_id = any (demo_users))));
  get diagnostics orgs = row_count;
  delete from auth.users where id = any (demo_users);
  get diagnostics users = row_count;
  raise notice 'Removed % demo compan(ies) and % demo login(s)', orgs, users;
end
$remove$;
