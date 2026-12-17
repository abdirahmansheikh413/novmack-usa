-- Deleting an organization failed: removing it cascades to its vehicles, invoices and so on, and the
-- audit trigger on each of those tried to write an audit row pointing at the organization that was
-- just deleted (a foreign-key error). The audit trail is deleted along with the organization anyway,
-- so the trigger now skips writing when the organization no longer exists.
-- Same function as in 20261213000001_foundation.sql, plus the one check marked below.
create or replace function app.audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
  org uuid := coalesce((rec ->> 'organization_id')::uuid,
                       case when tg_table_name = 'organizations' then (rec ->> 'id')::uuid end);
  diff jsonb;
begin
  -- New: the organization is being deleted, so there is nothing to attach an audit row to.
  if tg_op = 'DELETE' and org is not null and not exists (select 1 from public.organizations where id = org) then
    return old;
  end if;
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
