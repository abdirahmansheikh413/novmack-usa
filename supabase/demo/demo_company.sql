-- Abdirahman USA · DEMO COMPANY
--
-- Loads the fictional "Demo Fleet (fictional)" company with four logins. Safe to run on the live
-- database: it only adds rows with the fixed demo ids below and skips itself if they already exist.
-- The logins get a random password that nobody knows, so they can't be signed in to with a password.
-- On the live site, visitors get in through the "Try the demo" page, which the site's server signs
-- in for them, and only while DEMO_MODE=on is set in Vercel.
-- Locally, seed.sql runs after this file and gives the logins the password DemoFleet2026.
--
-- Everything here is fictional demo data, labelled as such: people use @demo.novmack.test addresses
-- (a reserved .test domain that can't receive mail), and no figure here describes a real business.
--
-- Logins: owner@, manager@, accountant@ and driver@demo.novmack.test (driver assigned Unit 101).
-- Contents: 10 vehicles, 6 drivers, 3 repair shops, 5 repairs, 8 maintenance records,
-- 15 invoices (13 shop invoices + 2 driver receipts). Invoices have no file attached.
--
-- Turn off for good: run remove_demo.sql. Refresh after visitors have changed things:
-- run remove_demo.sql, then this file.

do $demo$
declare
  -- A random password nobody knows. Demo visitors are signed in by the site's server, never with a password.
  pw text := extensions.crypt(encode(extensions.gen_random_bytes(32), 'hex'), extensions.gen_salt('bf'));
  u_owner uuid := '00000000-0000-4000-a000-000000000001';
  u_manager uuid := '00000000-0000-4000-a000-000000000002';
  u_accountant uuid := '00000000-0000-4000-a000-000000000003';
  u_driver uuid := '00000000-0000-4000-a000-000000000004';
  org uuid := '00000000-0000-4000-b000-000000000001';
  veh uuid[];
  drv uuid[];
  shop uuid[];
  sched uuid[];
  rep uuid[];
  inv uuid;
  i int;
  today date := (now() at time zone 'America/Chicago')::date;
  u record;
begin
  -- Loads once: if the demo company is already there, nothing changes. To refresh it, run
  -- remove_demo.sql first. Real companies in the same database are never touched.
  if exists (select 1 from public.organizations where id = org) then
    raise notice 'Demo company already loaded; nothing to do';
    return;
  end if;
  if exists (select 1 from auth.users where id in (u_owner, u_manager, u_accountant, u_driver)
             or email like '%@demo.novmack.test') then
    raise exception 'Demo logins exist without the demo company. Run remove_demo.sql first.';
  end if;

  -- ── People ──
  for u in select * from (values
      (u_owner, 'owner@demo.novmack.test', 'Dana Whitfield (demo)'),
      (u_manager, 'manager@demo.novmack.test', 'Marco Ruiz (demo)'),
      (u_accountant, 'accountant@demo.novmack.test', 'Priya Shah (demo)'),
      (u_driver, 'driver@demo.novmack.test', 'Leon Carter (demo)')) as t(id, email, name)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, pw, now(),
            '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.name), now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now());
    update public.profiles set email = u.email where id = u.id;
  end loop;

  insert into public.organizations (id, name, contact_name, contact_email, contact_phone, fleet_size, address_line1, city, state, postal_code, country, created_by)
  values (org, 'Demo Fleet (fictional)', 'Dana Whitfield (demo)', 'owner@demo.novmack.test', '555-0100', 12,
          '100 Example Way', 'Springfield', 'IL', '62701', 'US', u_owner);
  insert into public.organization_memberships (organization_id, user_id, role) values
    (org, u_owner, 'owner'), (org, u_manager, 'manager'), (org, u_accountant, 'accountant'), (org, u_driver, 'driver');
  update public.profiles set active_organization_id = org where id in (u_owner, u_manager, u_accountant, u_driver);

  -- ── Vehicles (10) ──
  with rows as (
    insert into public.vehicles (organization_id, unit_number, make, model, year, category, odometer_miles, license_plate, license_state, created_by)
    select org, t.unit, t.make, t.model, t.yr, t.cat::public.vehicle_category, t.miles, t.plate, 'IL', u_owner
    from (values
      (1, '101', 'Freightliner', 'Cascadia', 2021, 'semi_truck', 412300, 'DEMO101'),
      (2, '102', 'Volvo', 'VNL 860', 2022, 'semi_truck', 288950, 'DEMO102'),
      (3, '103', 'Kenworth', 'T680', 2020, 'semi_truck', 501120, 'DEMO103'),
      (4, '104', 'Peterbilt', '579', 2023, 'semi_truck', 154400, 'DEMO104'),
      (5, '105', 'International', 'LT625', 2019, 'semi_truck', 618700, 'DEMO105'),
      (6, '201', 'Isuzu', 'NPR-HD', 2021, 'box_truck', 98760, 'DEMO201'),
      (7, '202', 'Hino', 'L6', 2022, 'box_truck', 74300, 'DEMO202'),
      (8, '301', 'Ford', 'Transit 250', 2023, 'commercial_van', 41200, 'DEMO301'),
      (9, 'T-11', 'Utility', '4000D-X', 2020, 'trailer', 0, 'DEMOT11'),
      (10, 'T-12', 'Great Dane', 'Champion', 2021, 'trailer', 0, 'DEMOT12')
    ) as t(n, unit, make, model, yr, cat, miles, plate)
    order by t.n
    returning id, unit_number
  )
  select array_agg(id order by unit_number) into veh from rows;
  -- veh order: 101,102,103,104,105,201,202,301,T-11,T-12

  -- ── Drivers (6), the first one linked to the driver login ──
  with rows as (
    insert into public.drivers (organization_id, user_id, full_name, email, phone, license_state)
    select org, t.uid, t.name, t.email, t.phone, 'IL'
    from (values
      (1, u_driver, 'Leon Carter (demo)', 'driver@demo.novmack.test', '555-0111'),
      (2, null::uuid, 'Ana Lopez (demo)', 'ana@demo.novmack.test', '555-0112'),
      (3, null, 'Sam Okafor (demo)', 'sam@demo.novmack.test', '555-0113'),
      (4, null, 'Jordan Blake (demo)', 'jordan@demo.novmack.test', '555-0114'),
      (5, null, 'Mei Chen (demo)', 'mei@demo.novmack.test', '555-0115'),
      (6, null, 'Ray Dubois (demo)', 'ray@demo.novmack.test', '555-0116')
    ) as t(n, uid, name, email, phone)
    order by t.n
    returning id, full_name
  )
  select array_agg(id order by full_name) into drv from rows;
  -- drv order (alphabetical): Ana, Jordan, Leon, Mei, Ray, Sam
  insert into public.driver_assignments (organization_id, driver_id, vehicle_id, assigned_by) values
    (org, drv[3], veh[1], u_manager),  -- Leon → 101
    (org, drv[1], veh[2], u_manager),  -- Ana → 102
    (org, drv[6], veh[3], u_manager),  -- Sam → 103
    (org, drv[2], veh[4], u_manager),  -- Jordan → 104
    (org, drv[4], veh[6], u_manager),  -- Mei → 201
    (org, drv[5], veh[8], u_manager);  -- Ray → 301

  -- ── Repair shops (3) ──
  with rows as (
    insert into public.vendors (organization_id, name, phone, address)
    values (org, 'Example Diesel Repair (demo)', '555-0200', '12 Sample Rd, Springfield IL'),
           (org, 'Sample Tire & Lube (demo)', '555-0201', '40 Test Ave, Springfield IL'),
           (org, 'Placeholder Truck Parts (demo)', '555-0202', '7 Demo St, Decatur IL')
    returning id, name
  )
  select array_agg(id order by name) into shop from rows;
  -- shop order: Example Diesel, Placeholder Parts, Sample Tire

  -- ── Maintenance schedules (6) and records (8) ──
  with rows as (
    insert into public.maintenance_schedules (organization_id, vehicle_id, category, interval_miles, interval_days, last_done_miles, last_done_on, created_by)
    values (org, veh[1], 'oil_change', 25000, null, 395000, null, u_manager),
           (org, veh[2], 'oil_change', 25000, null, 270000, null, u_manager),
           (org, veh[3], 'inspection', null, 365, null, today - 380, u_manager),
           (org, veh[4], 'tires', 100000, null, 60000, null, u_manager),
           (org, veh[5], 'engine_service', 50000, 180, 590000, today - 170, u_manager),
           (org, veh[6], 'inspection', null, 365, null, today - 120, u_manager)
    returning id, vehicle_id
  )
  select array_agg(id order by vehicle_id) into sched from rows;

  insert into public.maintenance_records (organization_id, vehicle_id, schedule_id, category, performed_on, odometer_miles, vendor_id, cost_cents, notes, recorded_by)
  select org, s.vehicle_id, s.id, s.category, t.d, t.miles, shop[3], t.cents, 'Demo record', u_manager
  from (values
    (veh[1], today - 150, 395000, 48500),
    (veh[2], today - 120, 270000, 46200),
    (veh[3], today - 380, null, 18500),
    (veh[4], today - 200, 60000, 312000),
    (veh[5], today - 170, 590000, 129900),
    (veh[6], today - 120, null, 16500)
  ) as t(v, d, miles, cents)
  join public.maintenance_schedules s on s.vehicle_id = t.v and s.organization_id = org;
  insert into public.maintenance_records (organization_id, vehicle_id, category, custom_label, performed_on, odometer_miles, vendor_id, cost_cents, notes, recorded_by)
  values (org, veh[7], 'custom', 'Brake adjustment', today - 60, 73000, shop[1], 22000, 'Demo record', u_manager),
         (org, veh[8], 'oil_change', null, today - 45, 40100, shop[3], 9800, 'Demo record', u_manager);

  -- ── Repairs (5), each in a different stage ──
  for i in 1..5 loop
    insert into public.repair_requests (organization_id, vehicle_id, reported_by_user, reported_by_driver, title, description, priority, vendor_id)
    values (org,
            (array[veh[1], veh[3], veh[2], veh[5], veh[6]])[i],
            case when i = 1 then u_driver else u_manager end,
            case when i = 1 then drv[3] else null end,
            (array['Air leak at rear brake chamber', 'Check engine light, low power on grades', 'Cracked windshield, passenger side',
                   'Coolant leak at water pump', 'Liftgate not closing fully'])[i],
            'Demo repair request with fictional details.',
            (array['high', 'normal', 'low', 'high', 'normal'])[i]::public.repair_priority,
            case when i >= 3 then shop[1] else null end)
    returning id into inv;
    rep := rep || inv;
  end loop;
  -- 2: under review · 3: awaiting approval · 4: in progress · 5: completed (1 stays reported)
  update public.repair_requests set status = 'under_review' where id = any (rep[2:5]);
  update public.repair_requests set status = 'awaiting_approval', estimated_cost_cents = (array[0, 0, 65000, 185000, 42000])[array_position(rep, id)] where id = any (rep[3:5]);
  insert into public.repair_approvals (organization_id, repair_request_id, approver_id, decision, approved_amount_cents)
  select org, r, u_owner, 'approved', 200000 from unnest(rep[4:5]) r;
  update public.repair_requests set status = 'in_progress' where id = any (rep[4:5]);
  update public.repair_requests set status = 'completed', actual_cost_cents = 39875 where id = rep[5];

  -- ── Invoices (13) and driver receipts (2), spread over the last six months ──
  insert into public.invoices (organization_id, category, vendor_id, vendor_name, invoice_number, invoice_date, due_on, vehicle_id, repair_request_id,
                               labor_cents, parts_cents, other_cents, tax_cents, status, paid_on, notes, created_by)
  select org, t.cat::public.expense_category, shop[t.s], '', t.num, today - t.ago, today - t.ago + 30, veh[t.v],
         case when t.r is null then null else rep[t.r] end,
         t.labor, t.parts, t.other, t.tax, t.status::public.invoice_status,
         case when t.status = 'paid' then today - t.ago + 14 end, 'Demo invoice (fictional)', u_accountant
  from (values
    ('maintenance', 3, 'ST-1041', 170, 5, null::int, 45000, 75000, 2500, 7400, 'paid'),
    ('tires', 3, 'ST-1052', 160, 4, null, 30000, 248000, 4500, 17200, 'paid'),
    ('repair', 1, 'EDR-5520', 150, 3, null, 96000, 41000, 3000, 3300, 'paid'),
    ('maintenance', 3, 'ST-1077', 120, 2, null, 18000, 26000, 1200, 1000, 'paid'),
    ('parts', 2, 'PTP-889', 110, 1, null, 0, 64500, 0, 4200, 'paid'),
    ('repair', 1, 'EDR-5571', 95, 7, null, 52000, 18800, 1500, 1500, 'paid'),
    ('maintenance', 3, 'ST-1102', 60, 7, null, 14000, 8500, 0, 0, 'paid'),
    ('repair', 1, 'EDR-5608', 50, 1, null, 120000, 86500, 6000, 4800, 'paid'),
    ('maintenance', 3, 'ST-1120', 45, 8, null, 4500, 5300, 0, 0, 'paid'),
    ('parts', 2, 'PTP-934', 30, 4, null, 0, 31900, 0, 2100, 'unpaid'),
    ('repair', 1, 'EDR-5633', 12, 6, 5, 21000, 17500, 0, 1375, 'unpaid'),
    ('repair', 1, 'EDR-5640', 6, 5, null, 88000, 54000, 2500, 3600, 'unpaid'),
    ('other', 2, 'PTP-951', 3, null, null, 0, 0, 12500, 0, 'unpaid')
  ) as t(cat, s, num, ago, v, r, labor, parts, other, tax, status);

  -- Line items for one invoice, matching its labor and parts totals.
  select id into inv from public.invoices where organization_id = org and invoice_number = 'EDR-5520';
  insert into public.invoice_line_items (organization_id, invoice_id, position, kind, description, quantity, unit_price_cents) values
    (org, inv, 1, 'labor', 'Diagnose and replace turbo actuator', 6, 16000),
    (org, inv, 2, 'parts', 'Turbo actuator (demo part)', 1, 38000),
    (org, inv, 3, 'parts', 'Gasket kit', 1, 3000);

  -- Driver receipts: one reviewed, one waiting for review.
  insert into public.invoices (organization_id, kind, category, vendor_name, invoice_date, vehicle_id, other_cents, status, paid_on,
                               needs_review, notes, submitted_by, created_by)
  values (org, 'receipt', 'fuel', 'Sample Fuel Stop #12 (demo)', today - 20, veh[1], 41830, 'paid', today - 20, true, 'Demo receipt', u_driver, u_driver),
         (org, 'receipt', 'other', 'Demo Truck Wash', today - 2, veh[1], 6500, 'paid', today - 2, true, 'Demo receipt', u_driver, u_driver);
  update public.invoices set needs_review = false where organization_id = org and vendor_name = 'Sample Fuel Stop #12 (demo)';
end
$demo$;
