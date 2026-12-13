import type { Metadata } from "next";
import Link from "next/link";
import { requireMembership } from "@/lib/auth/guards";
import { ROLE_LABELS } from "@/lib/auth/permissions";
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
          <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {[
              ["Company", org.name],
              ["Fleet size", String(org.fleet_size)],
              ["Contact", `${org.contact_name} · ${org.contact_email}`],
              ["Phone", org.contact_phone ?? "—"],
              ["Address", [org.address_line1, org.address_line2, `${org.city}, ${org.state} ${org.postal_code}`].filter(Boolean).join(", ")],
              ["Language", org.preferred_language === "es" ? "Español" : "English"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd className="font-medium break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-sm text-muted-foreground">Editing organization details and managing members arrive in Milestone 2.</p>
        </section>
      ) : null}
    </div>
  );
}
