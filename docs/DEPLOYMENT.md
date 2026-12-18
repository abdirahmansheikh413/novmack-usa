# Deployment (Vercel + hosted Supabase)

Code: https://github.com/abdirahmansheikh413/abdirahman-usa (public). Vercel builds `main`.

## 1. Hosted Supabase project
Project `abdirahman-usa`, ref `jvvugughqxdojtvqbwgj`, region `us-east-1`, URL `https://jvvugughqxdojtvqbwgj.supabase.co`.

1. ✅ Created 2026-12-14; migrations `foundation` and `fleet` applied (`repairs_maintenance` applied 2026-12-15) (via the Supabase connector, so the hosted
   migration history uses its own timestamps, not the local filenames; apply future migrations the same way or
   repair the history before using `supabase db push`). Security advisor findings reviewed: all intentional
   (server-only tables without policies; invitation/onboarding RPCs that check the caller themselves).
2. **Authentication → URL configuration**
   - Site URL: your Vercel production URL, e.g. `https://abdirahman-usa.vercel.app`
   - Redirect URLs: `https://abdirahman-usa.vercel.app/**` and `https://*-abdirahmansheikh413s-projects.vercel.app/**` (preview deployments, adjust to your Vercel team slug)
3. **Authentication → Providers → Email**: confirm email ON; secure password change ON.
4. **Authentication → Policies (password)**: minimum length 10, require letters and digits.
5. **Authentication → Email templates**: replace the *Confirm signup* and *Reset password* bodies with
   `supabase/templates/confirmation.html` and `recovery.html` (they use token-hash links to `/auth/confirm`, which work across devices).
6. **Email sending**: Supabase's built-in sender is for testing only (a few emails per hour, may land in spam).
   Configure custom SMTP (Resend, Postmark, SES…) before real users. This is the open "email sender" question in REQUIREMENTS.md.

## 2. Vercel environment variables (Production and Preview)
| Name | Value | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL | public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publishable key (`sb_publishable_…`) | public, protected by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | secret key (`sb_secret_…`) from Supabase → Project Settings → API Keys | **server only. Paste it into Vercel yourself; never commit or share it** |
| `NEXT_PUBLIC_SITE_URL` | `https://abdirahman-usa.vercel.app` | used in email links and metadata |

`NEXT_PUBLIC_*` values are baked in at build time: redeploy after changing them.

## 3. Vercel project
1. vercel.com/new → Import `abdirahmansheikh413/abdirahman-usa`. Framework: Next.js (auto). Root directory: `/`.
2. Add the variables above, then Deploy.
3. After the first deploy, put the final URL into Supabase Site URL / Redirect URLs (step 1.2) and `NEXT_PUBLIC_SITE_URL`, then redeploy.

## 4. Smoke test after deploy
Register → verify email → create organization → add a vehicle → upload a PDF → open it.

## Milestone 4 migration
`20261215000002_invoices_expenses.sql` was applied to the hosted project on 2026-12-15 (as `invoices_expenses`), before the M4 code was deployed. Security advisor: the only new findings are `submit_receipt` and `my_receipts` being callable by signed-in users, which is intended (driver RPCs that check role and vehicle assignment).

## Live demo for clients (on / reset / off)

The demo is a fictional company ("Demo Fleet (fictional)") that visitors open from **Try the demo**
(`/try`), choosing owner, manager, accountant or driver. No passwords: the server signs them in.
Needs `SUPABASE_SERVICE_ROLE_KEY` set in Vercel.

**Turn on**
1. Supabase dashboard → SQL Editor → paste and run `supabase/demo/demo_company.sql`.
   It only adds the demo company and skips itself if it's already there.
2. Vercel → Settings → Environment Variables → add `DEMO_MODE` = `on` (Production) → redeploy.

**Reset** (after visitors have changed things): run `supabase/demo/remove_demo.sql`, then
`supabase/demo/demo_company.sql`. No redeploy needed.

**Turn off**
1. Vercel: delete `DEMO_MODE` (or set it to `off`) → redeploy. The Try the demo link disappears,
   new demo sign-ins are refused, and anyone still signed in to the demo is sent to "Your demo
   session has ended" on their next page.
2. Supabase SQL Editor: run `supabase/demo/remove_demo.sql` to delete the demo company and its
   logins. Until then the demo rows stay in the database, unused.

Requires migration `20261217000001_audit_deleted_org.sql` on the live database (removing a company
failed before it).

## Not done yet
- Custom domain, custom SMTP, Supabase backups/PITR plan (free tier: daily backups only, projects pause after a week of inactivity).
- `supabase/seed.sql` (the local demo password) is local-only and is never applied to the hosted project. The live demo uses `supabase/demo/` instead (see above).

## Web address

Production is `https://abdirahman-usa.vercel.app` (Vercel project `abdirahman-usa`). The original address, `novmack-usa.vercel.app`, is kept in Vercel → Domains as a 307 redirect to it, so older links keep working.
