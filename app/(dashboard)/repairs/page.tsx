import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Plus, Store, Wrench } from "lucide-react";
import { requireCapability } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { OPEN_STATUSES, PRIORITY_LABELS, PRIORITY_TONE, repairNumber, type RepairStatus } from "@/lib/repairs";
import { formatCents } from "@/lib/money";
import { RepairStatusBadge } from "@/components/repairs/repair-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Repairs" };

const VIEWS = {
  open: { label: "Open", statuses: OPEN_STATUSES },
  new: { label: "New", statuses: ["reported"] as RepairStatus[] },
  approval: { label: "Awaiting approval", statuses: ["awaiting_approval"] as RepairStatus[] },
  in_progress: { label: "In progress", statuses: ["approved", "in_progress"] as RepairStatus[] },
  completed: { label: "Completed", statuses: ["completed"] as RepairStatus[] },
  cancelled: { label: "Cancelled", statuses: ["cancelled"] as RepairStatus[] },
} as const;
type View = keyof typeof VIEWS;

const date = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export default async function RepairsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { membership } = await requireCapability("repairs.manage");
  const requested = (await searchParams).view;
  const view: View = requested && requested in VIEWS ? (requested as View) : "open";
  const supabase = await createClient();
  const [{ data: repairs, error }, { data: counts }] = await Promise.all([
    supabase
      .from("repair_requests")
      .select("id, number, title, status, priority, created_at, estimated_cost_cents, actual_cost_cents, vehicle_id, vehicles(unit_number), vendors(name), profiles!repair_requests_reported_by_user_fkey(full_name)")
      .eq("organization_id", membership.organizationId)
      .in("status", VIEWS[view].statuses)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("repair_requests").select("status").eq("organization_id", membership.organizationId).in("status", OPEN_STATUSES),
  ]);
  if (error) throw new Error("Couldn't load repairs");
  const count = (v: View) => (counts ?? []).filter((r) => (VIEWS[v].statuses as RepairStatus[]).includes(r.status)).length;
  // Urgent first, then newest.
  const rank = { critical: 0, high: 1, normal: 2, low: 3 } as const;
  const sorted = [...repairs].sort((a, b) => (view === "open" ? rank[a.priority] - rank[b.priority] : 0) || b.created_at.localeCompare(a.created_at));

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Repairs</h1>
          <p className="mt-1 text-muted-foreground">Problems reported by drivers and managers, from report to completed repair.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/repairs/shops" className={buttonVariants({ size: "lg", variant: "outline", className: "h-11" })}>
            <Store aria-hidden /> Repair shops
          </Link>
          <Link href="/repairs/new" className={buttonVariants({ size: "lg", className: "h-11" })}>
            <Plus aria-hidden /> Report a problem
          </Link>
        </div>
      </div>

      <nav aria-label="Repair views" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-1 border-b">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <li key={v}>
              <Link
                href={v === "open" ? "/repairs" : `/repairs?view=${v}`}
                aria-current={view === v ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium",
                  view === v ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {VIEWS[v].label}
                {["open", "new", "approval", "in_progress"].includes(v) && count(v) ? <span className="rounded-full bg-muted px-2 text-xs tabular-nums">{count(v)}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {sorted.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
            <Wrench className="size-7" aria-hidden />
          </div>
          <h2 className="mt-5 text-xl font-bold">{view === "open" ? "No open repairs" : `No ${VIEWS[view].label.toLowerCase()} repairs`}</h2>
          <p className="mt-2 max-w-md text-muted-foreground">When a driver reports a problem from their phone, it shows up here.</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {sorted.map((r) => (
            <li key={r.id}>
              <Link
                href={`/repairs/${r.id}`}
                className={cn(
                  "grid gap-2 rounded-2xl border bg-card p-4 hover:border-primary/50 sm:grid-cols-[1fr_auto] sm:items-center sm:px-6",
                  r.priority === "critical" && !["completed", "cancelled"].includes(r.status) && "border-destructive/60",
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">
                    {repairNumber(r.number)} · Unit {r.vehicles?.unit_number} · {date(r.created_at)}
                    {r.profiles?.full_name ? ` · ${r.profiles.full_name}` : ""}
                  </p>
                  <p className="truncate text-lg font-bold">
                    {r.priority === "critical" ? <AlertTriangle className="mr-1 inline size-4 text-destructive" aria-label="Critical" /> : null}
                    {r.title}
                  </p>
                  <p className="text-sm">
                    <span className={PRIORITY_TONE[r.priority]}>{PRIORITY_LABELS[r.priority]} priority</span>
                    <span className="text-muted-foreground">
                      {r.vendors?.name ? ` · ${r.vendors.name}` : ""}
                      {r.actual_cost_cents !== null ? ` · ${formatCents(r.actual_cost_cents)}` : r.estimated_cost_cents !== null ? ` · est. ${formatCents(r.estimated_cost_cents)}` : ""}
                    </span>
                  </p>
                </div>
                <RepairStatusBadge status={r.status} className="sm:justify-self-end" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
