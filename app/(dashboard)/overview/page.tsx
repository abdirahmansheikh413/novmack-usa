import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { requireMembership } from "@/lib/auth/guards";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_TONE, type VehicleCategory, type VehicleStatus } from "@/lib/fleet";
import { describe } from "@/lib/activity";
import { OPEN_STATUSES, type RepairStatus } from "@/lib/repairs";
import { describeDue, DUE_LABELS, DUE_TONE, dueState, scheduleName, todayISO } from "@/lib/maintenance";
import { RepairStatusBadge } from "@/components/repairs/repair-status-badge";
import { MonthlyChart } from "@/components/expenses/monthly-chart";
import { RangeFilter } from "@/components/expenses/range-filter";
import { loadRollup } from "@/lib/services/invoices";
import { byMonth, monthsBetween, percent, resolveRange, summarize } from "@/lib/expenses";
import { formatCents } from "@/lib/money";
import { shortDate } from "@/lib/invoices";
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

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string; vehicle?: string }> }) {
  const { user, membership } = await requireMembership();
  if (membership.role === "driver") redirect("/driver");
  const org = membership.organizationId;
  const supabase = await createClient();
  const seeTeam = can(membership.role, "drivers.manage");

  const seeRepairs = can(membership.role, "repairs.manage");
  const seeSpend = can(membership.role, "expenses.read");
  const sp = await searchParams;
  const range = resolveRange(sp, todayISO(), "6m");
  const spendVehicle = /^[0-9a-f-]{36}$/.test(sp.vehicle ?? "") ? sp.vehicle : undefined;
  const spendRows = seeSpend ? await loadRollup(supabase, org, range.from, range.to, spendVehicle) : [];
  const [{ data: vehicles }, { data: drivers }, { count: members }, { data: activity }, { data: openRepairs }, { data: schedules }] = await Promise.all([
    supabase.from("vehicles").select("id, unit_number, status, category, odometer_miles, driver_assignments(ends_at)").eq("organization_id", org).is("archived_at", null),
    seeTeam ? supabase.from("drivers").select("id, full_name, user_id").eq("organization_id", org).is("archived_at", null) : Promise.resolve({ data: [] as { id: string; full_name: string; user_id: string | null }[] }),
    supabase.from("organization_memberships").select("id", { count: "exact", head: true }).eq("organization_id", org).is("revoked_at", null),
    seeTeam
      ? supabase.from("audit_logs").select("id, action, entity, changes, at, actor_id").eq("organization_id", org).order("at", { ascending: false }).limit(12)
      : Promise.resolve({ data: [] as { id: number; action: string; entity: string; changes: unknown; at: string; actor_id: string | null }[] }),
    seeRepairs
      ? supabase.from("repair_requests").select("id, number, title, status, priority, created_at, vehicle_id").eq("organization_id", org).in("status", OPEN_STATUSES).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; number: number; title: string; status: RepairStatus; priority: "low" | "normal" | "high" | "critical"; created_at: string; vehicle_id: string }[] }),
    supabase.from("maintenance_schedules").select("id, vehicle_id, category, custom_label, next_due_miles, next_due_on").eq("organization_id", org).is("archived_at", null),
  ]);

  const v = vehicles ?? [];
  const byStatus = Object.fromEntries(STATUS_ORDER.map((s) => [s, v.filter((x) => x.status === s).length])) as Record<VehicleStatus, number>;
  const byCategory = Object.entries(
    v.reduce<Record<string, number>>((acc, x) => ((acc[x.category] = (acc[x.category] ?? 0) + 1), acc), {}),
  ).sort((a, b) => b[1] - a[1]) as [VehicleCategory, number][];
  const needsAttention = byStatus.under_repair + byStatus.maintenance_due + byStatus.out_of_service;
  const max = Math.max(1, ...Object.values(byStatus));

  const unitById = new Map(v.map((x) => [x.id, x.unit_number]));
  const today = todayISO();
  const odometerById = new Map(v.map((x) => [x.id, x.odometer_miles]));
  const due = (schedules ?? [])
    .filter((s) => odometerById.has(s.vehicle_id))
    .map((s) => ({ s, due: dueState(s, odometerById.get(s.vehicle_id)!, today) }))
    .filter((x) => x.due.state !== "ok")
    .sort((a, b) => (a.due.state === b.due.state ? 0 : a.due.state === "overdue" ? -1 : 1));
  const overdue = due.filter((x) => x.due.state === "overdue").length;
  const rank = { critical: 0, high: 1, normal: 2, low: 3 } as const;
  const repairsList = [...(openRepairs ?? [])].sort((a, b) => rank[a.priority] - rank[b.priority]);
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
    { done: (schedules ?? []).length > 0, title: "Set up maintenance schedules", body: schedules?.length ? `${schedules.length} schedules.` : "Add oil changes and inspections from each vehicle's Maintenance tab.", href: "/maintenance" },
  ];
  const setupDone = steps.every((s) => s.done);

  const spend = summarize(spendRows);
  const repairSpend = summarize(spendRows.filter((r) => r.category === "repair")).total;
  const maintenanceSpend = summarize(spendRows.filter((r) => r.category === "maintenance" || r.category === "tires")).total;
  const spendMonths = monthsBetween(range.from, range.to);
  const trend = byMonth(spendRows, spendMonths);
  const trendCategories = (["repair", "maintenance", "tires"] as const).filter((c) => trend.some((m) => m[c] > 0));
  // This chart shows only repair-related categories, so its tooltip total must add up just those.
  const trendShown = trend.map((m) => ({ ...m, total: trendCategories.reduce((sum, c) => sum + m[c], 0) }));
  const spendQuery = new URLSearchParams({ range: range.key, from: range.from, to: range.to, ...(spendVehicle ? { vehicle: spendVehicle } : {}) }).toString();

  const tiles: { label: string; value: number | string; href?: string; hint?: string; note?: string }[] = [
    { label: "Vehicles", value: v.length, href: "/fleet" },
    { label: "Active", value: byStatus.active, href: "/fleet?status=active", note: v.length ? `${percent(byStatus.active, v.length)}% fleet availability` : undefined },
    seeRepairs ? { label: "Open repairs", value: openRepairs?.length ?? 0, href: "/repairs" } : { label: "Need attention", value: needsAttention, hint: "Under repair, maintenance due or out of service" },
    { label: "Maintenance overdue", value: overdue, href: "/maintenance" },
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
            {t.note ? <dd className="text-sm text-muted-foreground">{t.note}</dd> : null}
          </div>
        ))}
      </dl>

      {seeSpend ? (
        <section aria-labelledby="spend-h" className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="spend-h" className="text-xl font-bold">
              Spending
            </h2>
            <p className="text-sm text-muted-foreground">
              {shortDate(range.from)} to {shortDate(range.to)}
              {spendVehicle ? ` · Unit ${unitById.get(spendVehicle) ?? ""}` : " · all vehicles"} · from Invoice Cloud
            </p>
          </div>
          <RangeFilter action="/overview" range={range} vehicle={spendVehicle} vehicles={v.map((x) => ({ id: x.id, unit_number: x.unit_number })).sort((a, b) => a.unit_number.localeCompare(b.unit_number))} resetHref="/overview" />
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Total spend", value: spend.total, href: `/expenses?${spendQuery}` },
              { label: "Repairs", value: repairSpend, href: `/invoices?category=repair&from=${range.from}&to=${range.to}${spendVehicle ? `&vehicle=${spendVehicle}` : ""}` },
              { label: "Maintenance & tires", value: maintenanceSpend, href: `/expenses?${spendQuery}` },
              { label: "Outstanding invoices", value: spend.outstanding, href: `/invoices?status=unpaid&from=${range.from}&to=${range.to}${spendVehicle ? `&vehicle=${spendVehicle}` : ""}` },
            ].map((t) => (
              <div key={t.label} className="rounded-xl border bg-card p-5">
                <dt className="text-sm text-muted-foreground">{t.label}</dt>
                <dd className="mt-1 font-heading text-2xl font-extrabold tabular-nums [font-stretch:112%]">
                  <Link href={t.href} className="hover:text-primary">
                    {formatCents(t.value)}
                  </Link>
                </dd>
              </div>
            ))}
          </dl>
          <div className="rounded-2xl border bg-card p-6">
            <h3 className="text-lg font-bold">Repair and maintenance spend by month</h3>
            {trendCategories.length ? (
              <>
                <p className="mb-4 text-sm text-muted-foreground">
                  Hover or tap a month for exact amounts. Full breakdown and a table view on{" "}
                  <Link href={`/expenses?${spendQuery}`} className="text-primary underline underline-offset-4">
                    Expenses
                  </Link>
                  .
                </p>
                <MonthlyChart data={trendShown} categories={[...trendCategories]} label={`Repair and maintenance spending by month, ${range.label.toLowerCase()}. Exact figures are on the Expenses page.`} />
              </>
            ) : (
              <p className="mt-2 text-muted-foreground">No repair or maintenance invoices in this period yet.</p>
            )}
          </div>
        </section>
      ) : null}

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
                      {a.actor_id ? (
                        <>
                          <span className="font-medium">{actorName.get(a.actor_id) ?? "Someone"}</span> {a.text!.charAt(0).toLowerCase() + a.text!.slice(1)}
                        </>
                      ) : (
                        a.text
                      )}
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

      <div className="grid gap-6 lg:grid-cols-2">
        {seeRepairs ? (
          <section aria-labelledby="open-repairs" className="rounded-2xl border bg-card p-6">
            <h2 id="open-repairs" className="text-lg font-bold">
              <Link href="/repairs" className="hover:text-primary">
                Open repairs
              </Link>
            </h2>
            {repairsList.length ? (
              <ul className="mt-4 grid gap-3">
                {repairsList.slice(0, 6).map((r) => (
                  <li key={r.id}>
                    <Link href={`/repairs/${r.id}`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                      <span className="min-w-0 truncate">
                        <span className="font-medium">Unit {unitById.get(r.vehicle_id) ?? "?"}</span> · {r.title}
                        {r.priority === "critical" ? <span className="ml-1 font-semibold text-destructive">(unsafe)</span> : null}
                      </span>
                      <RepairStatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-muted-foreground">No open repairs.</p>
            )}
          </section>
        ) : null}
        <section aria-labelledby="maint-due" className="rounded-2xl border bg-card p-6">
          <h2 id="maint-due" className="text-lg font-bold">
            <Link href="/maintenance" className="hover:text-primary">
              Maintenance due
            </Link>
          </h2>
          {due.length ? (
            <ul className="mt-4 grid gap-3">
              {due.slice(0, 6).map(({ s, due: d }) => (
                <li key={s.id}>
                  <Link href={`/fleet/${s.vehicle_id}?tab=maintenance`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">Unit {unitById.get(s.vehicle_id)}</span> · {scheduleName(s)} · {describeDue(d)}
                    </span>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", DUE_TONE[d.state])}>{DUE_LABELS[d.state]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-muted-foreground">{schedules?.length ? "Nothing overdue or due in the next 1,000 miles or 14 days." : "No maintenance schedules yet."}</p>
          )}
        </section>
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
                  {s.href && !s.done && can(membership.role, s.href === "/settings/team" ? "members.manage" : s.href === "/maintenance" ? "maintenance.write" : "drivers.manage") ? (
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

    </div>
  );
}
