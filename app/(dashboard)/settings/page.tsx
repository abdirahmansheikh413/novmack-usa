import type { Metadata } from "next";
import Link from "next/link";
import { requireMembership } from "@/lib/auth/guards";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { OnboardingForm } from "@/app/onboarding/onboarding-form";
import { updateOrganization } from "./actions";
import { ChevronRight, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, membership } = await requireMembership();
  const supabase = await createClient();
  const [{ data: profile }, { data: org }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, preferred_language").eq("id", user.id).single(),
    supabase.from("organizations").select("*").eq("id", membership.organizationId).single(),
  ]);

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <h1 className="text-3xl font-extrabold">Settings</h1>

      {can(membership.role, "members.manage") ? (
        <Link href="/settings/team" className="flex min-h-16 items-center gap-4 rounded-2xl border bg-card p-5 hover:border-primary/50">
          <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
            <Users className="size-5" aria-hidden />
          </span>
          <span className="flex-1">
            <span className="block font-bold">Team</span>
            <span className="block text-sm text-muted-foreground">Invite people, change roles, remove access</span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}

      <section className="rounded-2xl border bg-card p-6" aria-labelledby="profile">
        <h2 id="profile" className="text-xl font-bold">
          Your profile
        </h2>
        <p className="mt-1 mb-5 text-sm text-muted-foreground">
          Signed in as {user.email} · {ROLE_LABELS[membership.role]}
        </p>
        <ProfileForm defaults={{ fullName: profile?.full_name ?? "", phone: profile?.phone ?? "", language: profile?.preferred_language ?? "en" }} />
      </section>

      <section className="rounded-2xl border bg-card p-6" aria-labelledby="security">
        <h2 id="security" className="text-xl font-bold">
          Password
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">We&apos;ll email you a secure link to choose a new password.</p>
        <Link href="/forgot-password" className="mt-4 inline-flex min-h-11 items-center font-medium text-primary hover:underline">
          Send a password reset link
        </Link>
      </section>

      {org ? (
        <section className="rounded-2xl border bg-card p-6" aria-labelledby="org">
          <h2 id="org" className="text-xl font-bold">
            Organization
          </h2>
          {can(membership.role, "org.manage") ? (
            <div className="mt-5">
              <OnboardingForm
                action={updateOrganization}
                submitLabel="Save organization"
                pendingLabel="Saving…"
                defaults={{
                  companyName: org.name,
                  fleetSize: String(org.fleet_size),
                  language: org.preferred_language,
                  contactName: org.contact_name,
                  contactEmail: org.contact_email,
                  contactPhone: org.contact_phone ?? "",
                  addressLine1: org.address_line1,
                  addressLine2: org.address_line2 ?? "",
                  city: org.city,
                  state: org.state,
                  postalCode: org.postal_code,
                }}
              />
            </div>
          ) : (
            <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {[
                ["Company", org.name],
                ["Contact", `${org.contact_name} · ${org.contact_email}`],
                ["Address", [org.address_line1, org.address_line2, `${org.city}, ${org.state} ${org.postal_code}`].filter(Boolean).join(", ")],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-sm text-muted-foreground">{k}</dt>
                  <dd className="font-medium break-words">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ) : null}
    </div>
  );
}
