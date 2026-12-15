import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { InviteForm } from "@/components/team/invite-form";
import { MemberControls } from "@/components/team/member-row";
import { revokeInvite } from "./actions";

export const metadata: Metadata = { title: "Team" };

const fmt = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** Request-time check; pages here are dynamic so this runs per request. */
function isPast(iso: string) {
  return new Date(iso).getTime() < Date.now();
}

export default async function TeamPage() {
  const { user, membership } = await requireCapability("members.manage");
  const supabase = await createClient();
  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase
      .from("organization_memberships")
      .select("id, role, created_at, user_id, profiles!organization_memberships_user_id_fkey(full_name, email)")
      .eq("organization_id", membership.organizationId)
      .is("revoked_at", null)
      .order("created_at"),
    supabase
      .from("organization_invitations")
      .select("id, email, role, expires_at, created_at")
      .eq("organization_id", membership.organizationId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="mx-auto grid max-w-4xl gap-8">
      <div>
        <Link href="/settings" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Settings
        </Link>
        <h1 className="text-3xl font-extrabold">Team</h1>
        <p className="mt-1 text-muted-foreground">Invite managers, drivers and accountants to {membership.organizationName}.</p>
      </div>

      <section className="rounded-2xl border bg-card p-6" aria-labelledby="invite">
        <h2 id="invite" className="mb-4 text-xl font-bold">
          Invite someone
        </h2>
        <InviteForm />
        <p className="mt-4 text-sm text-muted-foreground">
          Invitations are shared as a link for now. Sending them by email needs an email provider, which is still to be chosen.
        </p>
      </section>

      <section className="rounded-2xl border bg-card" aria-labelledby="members">
        <h2 id="members" className="border-b px-6 py-4 text-xl font-bold">
          Members ({members?.length ?? 0})
        </h2>
        <ul className="divide-y">
          {members?.map((m) => (
            <li key={m.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {m.profiles?.full_name ?? m.profiles?.email} {m.user_id === user.id ? <span className="font-normal text-muted-foreground">(you)</span> : null}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {m.profiles?.email} · joined {fmt(m.created_at)}
                </p>
              </div>
              <MemberControls membershipId={m.id} role={m.role} isSelf={m.user_id === user.id} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border bg-card" aria-labelledby="pending">
        <h2 id="pending" className="border-b px-6 py-4 text-xl font-bold">
          Pending invitations
        </h2>
        {invites?.length ? (
          <ul className="divide-y">
            {invites.map((i) => {
              const expired = isPast(i.expires_at);
              return (
                <li key={i.id} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{i.email}</p>
                    <p className="text-sm text-muted-foreground">
                      {ROLE_LABELS[i.role]} · {expired ? "expired" : `expires ${fmt(i.expires_at)}`}
                    </p>
                  </div>
                  <form action={revokeInvite.bind(null, i.id)}>
                    <button className="min-h-10 rounded-lg px-3 text-sm font-medium text-destructive hover:bg-destructive/10">Revoke</button>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-6 py-8 text-center text-muted-foreground">No pending invitations.</p>
        )}
      </section>
    </div>
  );
}
