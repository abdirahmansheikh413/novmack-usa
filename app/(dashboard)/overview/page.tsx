import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Circle, Truck, Users, Wrench } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const { user, membership } = await requireMembership();
  const supabase = await createClient();
  const [{ data: org }, { count: members }] = await Promise.all([
    supabase.from("organizations").select("fleet_size, city, state, created_at").eq("id", membership.organizationId).single(),
    supabase.from("organization_memberships").select("id", { count: "exact", head: true }).eq("organization_id", membership.organizationId).is("revoked_at", null),
  ]);

  const steps = [
    { done: true, title: "Create your organization", body: `${membership.organizationName} is set up.` },
    { done: false, title: "Add your vehicles", body: "Vehicle management arrives in Milestone 2.", icon: Truck },
    { done: false, title: "Invite your team", body: "Employee invitations arrive in Milestone 2.", icon: Users },
    { done: false, title: "Track your first repair", body: "The repair workflow arrives in Milestone 3.", icon: Wrench },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-sm font-medium text-muted-foreground">{ROLE_LABELS[membership.role]}</p>
      <h1 className="mt-1 text-3xl font-extrabold">Welcome{user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}</h1>

      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-5">
          <dt className="text-sm text-muted-foreground">Organization</dt>
          <dd className="mt-1 truncate text-lg font-bold">{membership.organizationName}</dd>
          <dd className="text-sm text-muted-foreground">
            {org?.city}, {org?.state}
          </dd>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <dt className="text-sm text-muted-foreground">Fleet size (from onboarding)</dt>
          <dd className="mt-1 font-heading text-3xl font-extrabold [font-stretch:112%]">{org?.fleet_size ?? "—"}</dd>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <dt className="text-sm text-muted-foreground">Team members</dt>
          <dd className="mt-1 font-heading text-3xl font-extrabold [font-stretch:112%]">{members ?? 0}</dd>
        </div>
      </dl>

      <section className="mt-8 rounded-2xl border bg-card p-6" aria-labelledby="setup">
        <h2 id="setup" className="text-xl font-bold">
          Getting started
        </h2>
        <ol className="mt-4 divide-y">
          {steps.map((s) => (
            <li key={s.title} className="flex gap-4 py-4">
              {s.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-label="Done" /> : <Circle className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-label="Not yet available" />}
              <div>
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-muted-foreground">
          Fleet metrics, charts and filters will appear here once vehicles, repairs and invoices exist. Update your details in{" "}
          <Link href="/settings" className="font-medium text-primary hover:underline">
            Settings
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
