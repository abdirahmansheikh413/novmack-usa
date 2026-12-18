-- Abdirahman USA · DEVELOPMENT SEED · LOCAL ONLY
--
-- Runs automatically after `npx supabase db reset`, right after demo/demo_company.sql (see
-- config.jsonc → db.seed.sql_paths). It gives the demo logins a password so you can sign in with them
-- on your Mac. Never run it against the live database: the password is published in this file.
--
-- Sign in at http://localhost:3000/login with any of these, password  DemoFleet2026
--   owner@demo.novmack.test       Fleet owner
--   manager@demo.novmack.test     Fleet manager
--   accountant@demo.novmack.test  Accountant
--   driver@demo.novmack.test      Driver (assigned Unit 101)
-- Or, with DEMO_MODE=on in .env.local, use http://localhost:3000/try like a visitor would.

do $seed$
begin
  -- Safety guard: a database holding any company besides the demo one (such as the live one) is left untouched.
  if exists (select 1 from public.organizations where id <> '00000000-0000-4000-b000-000000000001') then
    raise notice 'Database has real companies; demo passwords not set';
    return;
  end if;
  update auth.users set encrypted_password = extensions.crypt('DemoFleet2026', extensions.gen_salt('bf'))
  where email like '%@demo.novmack.test';
end
$seed$;
