import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_TONE, type VehicleCategory, type VehicleStatus } from "@/lib/fleet";
import { describe } from "@/lib/activity";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

const STATUS_ORDER: VehicleStatus[] = ["active", "under_repair", "maintenance_due", "out_of_service"];
const BAR: Record<VehicleStatus, string> = {
  active: "bg-success",
  under_repair: "bg-primary",
  maintenance_due: "bg-warning",
  out_of_service: "bg-destructive",
  archived: "bg-muted-foreground",
};

const timeAgo = (iso: string, now: number) => {
  const m = Math.round((now - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

function requestTime() {
  return Date.now();
}

export default async function OverviewPage() {
  const { user, membership } = await requireMembership();
  if (membership.role === "driver") redirect("/driver");
  const org = membership.organizationId;
  const supabase = await createClient();
  const seeTeam = can(membership.role, "drivers.manage");

  const [{ data: vehicles }, { data: drivers }, { count: members }, { data: activity }] = await Promise.all([
    supabase.from("vehicles").select("id, unit_number, status, category, driver_assignments(ends_at)").eq("organization_id", org).is("archived_at", null),
    seeTeam ? supabase.from("drivers").select("id, full_name, user_id").eq("organization_id", org).is("archived_at", null) : Promise.resolve({ data: [] as { id: string; full_name: string; user_id: string | null }[] }),
    supabase.from("organization_memberships").select("id", { count: "exact", head: true }).eq("organization_id", org).is("revoked_at", null),
    seeTeam
      ? supabase.from("audit_logs").select("id, action, entity, changes, at, actor_id").eq("organization_id", org).order("at", { ascending: false }).limit(12)
      : Promise.resolve({ data: [] as { id: number; action: string; entity: string; changes: unknown; at: string; actor_id: string | null }[] }),
  ]);

  const v = vehicles ?? [];
  const byStatus = Object.fromEntries(STATUS_ORDER.map((s) => [s, v.filter((x) => x.status === s).length])) as Record<VehicleStatus, number>;
  const byCategory = Object.entries(
    v.reduce<Record<string, number>>((acc, x) => ((acc[x.category] = (acc[x.category] ?? 0) + 1), acc), {}),
  ).sort((a, b) => b[1] - a[1]) as [VehicleCategory, number][];
  const unassigned = v.filter((x) => !x.driver_assignments.some((a) => !a.ends_at)).length;
  const needsAttention = byStatus.under_repair + byStatus.maintenance_due + byStatus.out_of_service;
  const max = Math.max(1, ...Object.values(byStatus));

  const unitById = new Map(v.map((x) => [x.id, x.unit_number]));
  const driverById = new Map((drivers ?? []).map((d) => [d.id, d.full_name]));
  const actorIds = [...new Set((activity ?? []).map((a) => a.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name").in("id", actorIds) : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, a.full_name ?? "Someone"]));
  const now = requestTime();
  const feed = (activity ?? [])
    .map((a) => ({ ...a, text: describe(a, unitById, driverById) }))
    .filter((a) => a.text)
    .slice(0, 8);

  const steps = [
    { done: true, title: "Create your organization", body: `${membership.organizationName} is set up.` },
    { done: v.length > 0, title: "Add your vehicles", body: v.length ? `${v.length} added.` : "Add trucks, trailers and vans.", href: "/fleet/new" },
    { done: (drivers ?? []).length > 0, title: "Add your drivers", body: drivers?.length ? `${drivers.length} added.` : "Add drivers and assign them vehicles.", href: "/drivers/new" },
    { done: (members ?? 0) > 1, title: "Invite your team", body: (members ?? 0) > 1 ? `${members} people have access.` : "Invite managers, drivers and accountants.", href: "/settings/team" },
    { done: false, title: "Track your first repair", body: "The repair workflow arrives in Milestone 3." },
  ];
  const setupDone = steps.slice(0, 4).every((s) => s.done);

  const tiles = [
    { label: "Vehicles", value: v.length, href: "/fleet" },
    { label: "Active", value: byStatus.active, href: "/fleet?status=active" },
    { label: "Need attention", value: needsAttention, hint: "Under repair, maintenance due or out of service" },
    seeTeam ? { label: "Without a driver", value: unassigned } : { label: "Team members", value: members ?? 0 },
  ];

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div>
        <p className="text-sm font-medium text-muted-foreground">
          {membership.organizationName} · {ROLE_LABELS[membership.role]}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold">Welcome{user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}</h1>
      </div>

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border bg-card p-5">
            <dt className="text-sm text-muted-foreground" title={t.hint}>
              {t.label}
            </dt>
            <dd className="mt-1 font-heading text-3xl font-extrabold [font-stretch:112%]">
              {t.href ? (
                <Link href={t.href} className="hover:text-primary">
                  {t.value}
                </Link>
              ) : (
                t.value
              )}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="by-status" className="rounded-2xl border bg-card p-6">
          <h2 id="by-status" className="text-lg font-bold">
            Fleet by status
          </h2>
          {v.length ? (
            <ul className="mt-4 grid gap-3">
              {STATUS_ORDER.map((s) => (
                <li key={s}>
                  <Link href={`/fleet?status=${s}`} className="group grid grid-cols-[9rem_1fr_2.5rem] items-center gap-3 rounded-md">
                    <span className="text-sm group-hover:underline">{STATUS_LABELS[s]}</span>
                    <span className="h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <span className={cn("block h-full rounded-full", BAR[s])} style={{ width: `${(byStatus[s] / max) * 100}%` }} />
                    </span>
                    <span className={cn("rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums", STATUS_TONE[s])}>{byStatus[s]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-muted-foreground">No vehicles yet.</p>
          )}
          {byCategory.length ? (
            <p className="mt-5 text-sm text-muted-foreground">{byCategory.map(([c, n]) => `${n} ${CATEGORY_LABELS[c].toLowerCase()}${n === 1 ? "" : "s"}`).join(" · ")}</p>
          ) : null}
        </section>

        {seeTeam ? (
          <section aria-labelledby="activity" className="rounded-2xl border bg-card p-6">
            <h2 id="activity" className="text-lg font-bold">
              Recent activity
            </h2>
            {feed.length ? (
              <ol className="mt-4 grid gap-3">
                {feed.map((a) => (
                  <li key={a.id} className="flex items-baseline justify-between gap-3 text-sm">
                    <span>
                      <span className="font-medium">{a.actor_id ? actorName.get(a.actor_id) ?? "Someone" : "System"}</span> {a.text!.charAt(0).toLowerCase() + a.text!.slice(1)}
                    </span>
                    <time dateTime={a.at} className="shrink-0 text-muted-foreground">
                      {timeAgo(a.at, now)}
                    </time>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-muted-foreground">Changes to vehicles, drivers and files will show here.</p>
            )}
          </section>
        ) : null}
      </div>

      {!setupDone ? (
        <section className="rounded-2xl border bg-card p-6" aria-labelledby="setup">
          <h2 id="setup" className="text-lg font-bold">
            Getting started
          </h2>
          <ol className="mt-2 divide-y">
            {steps.map((s) => (
              <li key={s.title} className="flex gap-4 py-4">
                {s.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-label="Done" /> : <Circle className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-label="To do" />}
                <div>
                  {s.href && !s.done && can(membership.role, s.href === "/settings/team" ? "members.manage" : "drivers.manage") ? (
                    <Link href={s.href} className="font-semibold text-primary hover:underline">
                      {s.title}
                    </Link>
                  ) : (
                    <p className="font-semibold">{s.title}</p>
                  )}
                  <p className="text-sm text-muted-foreground">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <p className="text-sm text-muted-foreground">Repair, maintenance and spending figures join this dashboard in Milestones 3 and 4.</p>
    </div>
  );
}
